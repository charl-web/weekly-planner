// Gmail module: read-only (gmail.readonly), using the app's shared Google sign-in. Never sends or changes mail.
"use strict";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
module.exports = function (ctx) {
  async function api(p) {
    const res = await ctx.fetch(API + p, { headers: { Authorization: "Bearer " + await ctx.googleToken(), Accept: "application/json" } });
    const t = await res.text(); let j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) {}
    if (res.status === 401) throw ctx.error("Google sign-in needs refreshing: Settings → Google account → Sign in with Google.", "needs_reauth");
    if (!res.ok) throw ctx.error((j.error && j.error.message) || ("HTTP " + res.status));
    return j;
  }
  const header = (msg, name) => { const h = ((msg.payload && msg.payload.headers) || []).find(x => String(x.name).toLowerCase() === name.toLowerCase()); return h ? String(h.value) : ""; };
  const parseFrom = v => { const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(v); return m ? { name: m[1].trim(), email: m[2].trim() } : { name: "", email: v.trim() }; };
  return {
    tools: {
      async search_threads(args) {
        const q = String(ctx.getSetting("query") || "").trim() || "is:unread in:inbox -category:promotions -category:social";
        const list = await api("/threads?" + new URLSearchParams({ q, maxResults: String(Math.min(50, Number(args.pageSize) || 40)) }).toString());
        const ids = (list.threads || []).map(t => t.id).filter(id => /^[A-Za-z0-9]+$/.test(id));
        const out = [];
        for (let i = 0; i < ids.length; i += 5) {
          const part = await Promise.all(ids.slice(i, i + 5).map(id => api(`/threads/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`).catch(() => null)));
          for (const th of part) {
            if (!th || !th.messages || !th.messages.length) continue;
            const msg = th.messages[th.messages.length - 1], from = parseFrom(header(msg, "From"));
            out.push({ id: th.id, viewUrl: "https://mail.google.com/mail/u/0/#inbox/" + th.id,
              messages: [{ id: msg.id, subject: header(msg, "Subject"), sender: from.email, addressDisplayNames: [{ emailAddress: from.email, displayName: from.name || from.email }],
                snippet: msg.snippet || "", date: msg.internalDate ? new Date(Number(msg.internalDate)).toISOString() : header(msg, "Date") }] });
          }
        }
        return { threads: out };
      }
    },
    async status() {
      const g = ctx.googleStatus();
      if (!g.signedIn) return { ok: false, text: "Sign in with Google (Settings → Google account)." };
      if (g.missing.length) return { ok: false, text: "Sign in with Google again to allow Gmail." };
      return { ok: true, text: "Using Google sign-in" + (g.who ? " (" + g.who + ")" : "") };
    }
  };
};
