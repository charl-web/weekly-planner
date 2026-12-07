// Slack module: finds messages you reacted to with your chosen emoji, using your own Slack app token (search:read).
// Talks only to slack.com. Read-only: it never posts, reacts or changes anything in Slack.
"use strict";
module.exports = function (ctx) {
  const API = "https://slack.com/api/";
  const emoji = () => {
    const c = String(ctx.getSetting("customEmoji") || "").trim().replace(/^:|:$/g, "");
    const e = /^[a-z0-9_+'-]{1,60}$/i.test(c) ? c : String(ctx.getSetting("emoji") || "pushpin");
    return /^[a-z0-9_+'-]{1,60}$/i.test(e) ? e : "pushpin";
  };
  async function slack(method, params) {
    const tok = ctx.getSecret("token");
    if (!/^xox[pe]-/.test(tok || "")) throw ctx.error("needs your User OAuth Token (xoxp-…) in Settings → Modules → Slack.");
    const res = await ctx.fetch(API + method + "?" + new URLSearchParams(params).toString(), { headers: { Authorization: "Bearer " + tok } });
    const t = await res.text(); let j; try { j = JSON.parse(t); } catch (e) { j = { ok: false, error: "bad_response" }; }
    if (!j.ok) {
      const why = { invalid_auth: "the token was rejected", not_authed: "no token", token_revoked: "the token was revoked", missing_scope: "the Slack app needs the search:read user scope", ratelimited: "Slack asked to slow down; it'll retry" }[j.error] || j.error;
      throw ctx.error(why, j.error === "invalid_auth" || j.error === "token_revoked" ? "needs_reauth" : "tool_error");
    }
    return j;
  }
  // The planner reads Slack results in the same text layout Slack's search gives, so produce that.
  function asText(matches) {
    const esc = s => String(s == null ? "" : s);
    const blocks = matches.map((m, i) => {
      const ch = m.channel || {};
      const where = ch.is_im ? "DM" : ch.is_mpim ? "Group DM" : "#" + esc(ch.name || "channel");
      const text = esc(m.text).split("\n").map(l => "> " + l).join("\n");
      return `### Result ${i + 1} of ${matches.length}\nChannel: ${where} (ID: ${esc(ch.id || "C0")})\nFrom: ${esc(m.username || "Slack")} (ID: ${esc(m.user || "U0")})\nMessage_ts: ${esc(m.ts)}\nPermalink: [link](${esc(m.permalink)})\nText: \n${text}\n\n---\n`;
    });
    return "# Search Results\n\n## Messages (" + matches.length + " results)\n" + blocks.join("\n");
  }
  return {
    tools: {
      async slack_search_public_and_private() {
        const j = await slack("search.messages", { query: "hasmy::" + emoji() + ":", count: "50", sort: "timestamp", sort_dir: "desc" });
        const matches = ((j.messages && j.messages.matches) || []).filter(m => m && m.ts && m.channel);
        return { results: asText(matches) };
      }
    },
    actions: {
      async test() {
        const a = await slack("auth.test", {});
        const j = await slack("search.messages", { query: "hasmy::" + emoji() + ":", count: "1" });
        return { text: "Connected to " + (a.team || "Slack") + " as " + (a.user || "you") + ". Messages with :" + emoji() + ": found: " + ((j.messages && j.messages.total) || 0) + "." };
      }
    },
    async status() {
      if (!ctx.getSecret("token")) return { ok: false, text: "No token yet." };
      return { ok: true, text: "Token saved · emoji :" + emoji() + ":" };
    }
  };
};
