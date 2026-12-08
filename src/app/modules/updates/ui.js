// Updates (planner side): a banner with Update now when GitHub has something newer.
(() => {
  let bar = null;
  // Works with every planner version (older ones have no WP.rawRun).
  const call = (tool, input) => WP.rawRun ? WP.rawRun("updates", tool, input || {})
    : WP.bridge.invoke("tool", "updates", tool, input || {}).then(r => { if (!r || !r.ok) throw new Error((r && r.error && r.error.message) || "failed"); return r.payload; });
  function show(r) {
    if (bar) bar.remove();
    if (!r || (!r.app && !(r.modules && r.modules.length))) return;
    bar = document.createElement("div"); bar.className = "wp-update"; bar.setAttribute("role", "status");
    const t = document.createElement("span");
    t.textContent = r.app ? "Week Planner " + r.app.version + " is available (you have " + r.current + ")."
      : (r.modules.length === 1 ? "An update for " + r.modules[0].id + " is available." : r.modules.length + " module updates are available.");
    if (r.notes) t.title = r.notes;
    const go = document.createElement("button"); go.className = "btn small primary"; go.textContent = "Update now";
    const later = document.createElement("button"); later.className = "btn small"; later.textContent = "Later";
    const more = document.createElement("button"); more.className = "btn small"; more.textContent = "What's new";
    more.onclick = () => call("open_page", { kind: r.app ? "app" : "modules" });
    later.onclick = () => { bar.remove(); bar = null; };
    go.onclick = async () => {
      go.disabled = later.disabled = true; go.textContent = "Downloading…";
      t.textContent = r.app ? "Downloading the new version. Week Planner restarts by itself when it's ready; your keys and plan stay." : "Updating modules. Week Planner restarts by itself.";
      try { const x = await call("apply"); if (x && x.upToDate) { bar.remove(); bar = null; toast("Already up to date."); } }
      catch (e) { go.disabled = later.disabled = false; go.textContent = "Try again"; t.textContent = "The update didn't finish: " + (e.message || e) + " Nothing was changed."; }
    };
    bar.append(t, more, later, go); document.body.append(bar);
  }
  async function check(quiet) {
    try { const r = await call("check"); show(r); return r; }
    catch (e) { if (!quiet) toast("Couldn't check for updates: " + (e.message || e)); return null; }
  }
  window.WPUpdates = { check, show };
  const st = document.createElement("style");
  st.textContent = `.wp-update{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:4500;display:flex;gap:8px;align-items:center;max-width:min(92vw,760px);
  background:var(--surface);color:var(--text,inherit);border:1px solid var(--accent);border-radius:12px;padding:8px 10px 8px 14px;box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:13px}
  .wp-update span{flex:1}`;
  document.head.append(st);
  call("auto").then(a => { if (a.when !== "off") { setTimeout(() => check(true), 4000); setInterval(() => check(true), 24 * 3600000); } }).catch(() => {});
})();
