// The planner's link to this app. It answers the planner's requests locally:
// Asana and Everhour go to the app (which calls them directly); your plan is saved in a file on this Mac.
// Google Calendar, Gmail and Slack aren't connected in this version, so they return nothing.
(() => {
  "use strict";
  const B = window.plannerBridge;
  // Hooks for feature modules (their ui.js runs inside the planner and can use the planner's functions too).
  const WP = window.WP = {
    settings: {}, hooks: { render: [], events: [] }, navButtons: [],
    onRender(f) { this.hooks.render.push(f); },
    addEvents(f) { this.hooks.events.push(f); },
    addNavButton(b) { this.navButtons.push(b); },
    runRender() { for (const f of this.hooks.render) { try { f(); } catch (e) { console.error(e); } } },
    extraEvents() { const out = []; for (const f of this.hooks.events) { try { out.push(...(f() || [])); } catch (e) {} } return out; },
    bridge: B,
    // Events from a module's main-process part (sent on the tray channel as "evt:<name>").
    listeners: {}, on(name, f) { (this.listeners[name] = this.listeners[name] || []).push(f); },
    // Wrap every Asana/Everhour/... call: f(next, server, tool, input) returns the payload. Used by the offline queue.
    wrapRun(f) { const prev = runner; runner = (s, t, i) => f(prev, s, t, i); },
    rawRun: (s, t, i) => run(s, t, i),
    store(id) {
      const path = "data/users/local/module-" + id;
      return { get: () => B.invoke("db:get", path), set: v => B.invoke("db:set", path, JSON.parse(JSON.stringify(v))) };
    },
    modal(title, content, buttons) {
      const ov = document.createElement("div"); ov.className = "overlay wp-modal-ov";
      const box = document.createElement("div"); box.className = "modal meet wp-modal"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
      const head = document.createElement("div"); head.className = "mt-head";
      const h2 = document.createElement("h2"); h2.textContent = title;
      const x = document.createElement("button"); x.className = "x"; x.type = "button"; x.textContent = "\u00d7"; x.setAttribute("aria-label", "Close");
      const close = () => ov.remove(); x.onclick = close;
      head.append(h2, x);
      const foot = document.createElement("div"); foot.className = "mt-foot"; const sp = document.createElement("span"); sp.style.flex = "1"; foot.append(sp);
      for (const b of buttons || []) { const bt = document.createElement("button"); bt.type = "button"; bt.className = "btn" + (b.primary ? " primary" : ""); bt.textContent = b.label; bt.onclick = () => b.onClick(close); foot.append(bt); }
      box.append(head, content, foot); ov.append(box); document.body.append(ov);
      ov.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
      ov.addEventListener("click", e => { if (e.target === ov) close(); });
      setTimeout(() => { const f = box.querySelector("input,select,textarea,button.primary"); if (f) f.focus(); }, 0);
      return close;
    }
  };
  const LOCAL = new Set(["Asana", "host:Everhour__API_key_"]);   // plus whatever switched-on modules provide
  const EMPTY = { "Gmail": { threads: [] }, "Google Calendar": { events: [] }, "Slack": { results: "" } };
  const cache = new Map();
  const watchers = new Set();
  const keyOf = (s, t, i) => s + "|" + t + "|" + JSON.stringify(i || {});
  async function run(s, t, i) {
    const r = await B.invoke("tool", s, t, i || {});
    if (!r || !r.ok) throw Object.assign(new Error((r && r.error && r.error.message) || "failed"), { code: (r && r.error && r.error.code) || "tool_error" });
    return r.payload;
  }
  let runner = run;
  const mcp = {
    watchTool(s, t, i, h, opts) {
      opts = opts || {};
      const k = keyOf(s, t, i);
      let stopped = false, timer = null, busy = false;
      const deliver = (payload, at) => { if (!stopped) h({ type: "data", result: { payload, cache: { storedAt: at } } }); };
      const fetchNow = async force => {
        if (!LOCAL.has(s)) { deliver(EMPTY[s] || {}, Date.now()); return; }
        const c = cache.get(k), stale = (opts.cache && opts.cache.staleTime) || 0;
        if (!force && c && Date.now() - c.at < stale) { deliver(c.payload, c.at); return; }
        if (busy) return; busy = true;
        try { const p = await runner(s, t, i); const at = Date.now(); cache.set(k, { payload: p, at }); deliver(p, at); }
        catch (e) { if (!stopped) h({ type: "error", error: { code: e.code || "tool_error", message: e.message } }); }
        finally { busy = false; }
      };
      const w = { s, t, fire: fetchNow };
      watchers.add(w);
      setTimeout(() => fetchNow(false), 0);
      if (opts.refetchInterval && LOCAL.has(s)) timer = setInterval(() => fetchNow(true), Math.max(5000, opts.refetchInterval));
      return () => { stopped = true; clearInterval(timer); watchers.delete(w); };
    },
    async callTool(s, t, i, opts) {
      if (!LOCAL.has(s)) throw Object.assign(new Error((s === "Google Calendar" ? "Calendar" : s) + " isn't connected in this app yet."), { code: "tool_error" });
      const k = keyOf(s, t, i), c = cache.get(k), ch = opts && opts.cache;
      if (c && ch && ch.staleTime && !ch.refresh && Date.now() - c.at < ch.staleTime) return { payload: c.payload };
      const p = await runner(s, t, i);
      cache.set(k, { payload: p, at: Date.now() });
      return { payload: p };
    },
    async invalidate(s, t) {
      for (const k of [...cache.keys()]) if ((!s || k.startsWith(s + "|")) && (!t || k.startsWith(s + "|" + t + "|"))) cache.delete(k);
      for (const w of watchers) if ((!s || w.s === s) && (!t || w.t === t)) w.fire(true);
    }
  };
  const db = {
    collection(p) {
      return {
        doc(id) {
          const path = p + "/" + id;
          return {
            async set(d) { await B.invoke("db:set", path, JSON.parse(JSON.stringify(d))); },
            onSnapshot(next, err) {
              let live = true;
              B.invoke("db:get", path).then(v => { if (live) next({ exists: v != null, data: () => v, metadata: { fromCache: false, hasPendingWrites: false } }); })
                .catch(e => { if (err) err(e); });
              return () => { live = false; };
            }
          };
        }
      };
    }
  };
  const trayCbs = new Map();
  const desktop = {
    window: { show: () => B.invoke("win:show") },
    permissions: {
      state: async n => (n === "menu-bar" ? "granted" : "unavailable"),
      request: async list => Object.fromEntries((list || []).map(n => [n, n === "menu-bar" ? "granted" : "unavailable"])),
      manage: () => B.invoke("settings:open")
    },
    app: { dock: { setIcon: async () => {}, setBadge: b => B.invoke("dock:badge", String(b || "")) } },
    tray: {
      set: async ({ icon, title, toolTip, menu }) => {
        trayCbs.clear();
        const items = (menu || []).map((m, i) => { if (m.click) trayCbs.set(String(i), m.click); return { label: m.label, enabled: m.enabled !== false, type: m.type, id: String(i) }; });
        return B.invoke("tray:set", { icon, title, toolTip, items });
      }
    },
    install: { state: async () => "installed" }
  };
  B.onTrayClick(id => {
    if (id.startsWith("evt:")) { for (const f of WP.listeners[id.slice(4)] || []) { try { f(); } catch (e) { console.error(e); } } return; }
    const f = trayCbs.get(id); if (f) f();
  });
  // Ask the app which modules are on; their connectors, themes and scripts are added here.
  window.NO_CALENDAR = true; window.NO_EMAIL = true; window.NO_SLACK = true;
  const ready = B.invoke("modules:active").then(act => {
    for (const s of act.servers || []) LOCAL.add(s);
    window.NO_CALENDAR = !LOCAL.has("Google Calendar"); window.NO_EMAIL = !LOCAL.has("Gmail"); window.NO_SLACK = !LOCAL.has("Slack");
    window.plannerModules = { active: (act.servers || []).slice() };
    for (const st of act.styles || []) { const el = document.createElement("style"); el.dataset.module = st.id; el.textContent = st.css; document.head.append(el); }
    for (const u of act.ui || []) { try { WP.settings[u.id] = u.settings || {}; const el = document.createElement("script"); el.dataset.module = u.id; el.textContent = u.code; document.head.append(el); } catch (e) {} }
  }).catch(() => {});
  if (B.onModuleChanged) B.onModuleChanged(() => mcp.invalidate());
  window.plannerHost = { use: async n => { await ready; return ({ mcp, db, user: { id: async () => "local" }, desktop })[n] || null; } };
})();
