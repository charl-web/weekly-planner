// Block-of-hours watch. A block = an Everhour project + hours bought + start date (or the project's Everhour time budget).
(() => {
  const store = WP.store("boh-watch");
  const warnAt = Number((WP.settings["boh-watch"] || {}).warnAt || 80);
  let blocks = [], results = {}, projects = null, lastCheck = 0, warned = {};
  const today = () => nowKey();
  const hrs = s => (s / 3600).toFixed(1).replace(/\.0$/, "") + "h";
  async function loadProjects(force) {
    if (projects && !force) return projects;
    const r = await mcp.callTool(S_EV, "everhour_list_projects", {}, { cache: { staleTime: 600000 } });
    projects = (r.payload && r.payload.projects) || []; return projects;
  }
  async function measure(b) {
    if (b.useBudget) {
      const p = (await loadProjects()).find(x => x.id === b.project);
      if (!p || !p.budget) throw new Error("this project has no time budget in Everhour");
      return { size: p.budget.seconds, used: p.budget.used, period: p.budget.period };
    }
    const r = await mcp.callTool(S_EV, "everhour_project_time", { project: b.project, from: b.from, to: today() }, { cache: { staleTime: 600000 } });
    return { size: b.hours * 3600, used: r.payload.seconds };
  }
  async function refresh(force) {
    if (!blocks.length) { results = {}; paint(); return false; }
    if (!force && Date.now() - lastCheck < 30 * 60000) return false;
    lastCheck = Date.now();
    if (force && mcp) await mcp.invalidate(S_EV, "everhour_project_time").catch(() => {});
    for (const b of blocks) {
      try { results[b.id] = await measure(b); }
      catch (e) { results[b.id] = { error: /HTTP 40[13]/.test(e.message || "") ? "Everhour didn't allow reading the team's time on this project. Ask an Everhour admin, or use the project's Everhour budget." : (e.message || String(e)) }; }
    }
    paint(); warn(); return true;
  }
  const pct = r => r && r.size ? Math.round(r.used / r.size * 100) : 0;
  const low = () => blocks.filter(b => results[b.id] && !results[b.id].error && pct(results[b.id]) >= warnAt);
  function warn() {
    const day = today();
    for (const b of low()) {
      const r = results[b.id], k = b.id + ":" + (pct(r) >= 100 ? "100" : "warn");
      if (warned[k] === day) continue; warned[k] = day;
      const left = r.size - r.used;
      const text = b.name + ": " + pct(r) + "% used, " + (left > 0 ? hrs(left) + " left" : hrs(-left) + " over");
      toast("Block of hours: " + text, 8000);
      try { new Notification("Block of hours running low", { body: text, silent: true }); } catch (e) {}
    }
    store.set({ blocks, warned });
  }
  function paint() {   // a ⚠ on the Hours button when a block is low
    const btn = [...document.querySelectorAll("#daynav .nav-new button")].find(x => x.dataset.wp === "boh");
    if (btn) btn.textContent = low().length ? "Hours ⚠" : "Hours";
  }
  WP.onRender(() => { const b = [...document.querySelectorAll("#daynav .nav-new button")].find(x => x.textContent === "Hours" || x.textContent === "Hours ⚠"); if (b) { b.dataset.wp = "boh"; paint(); } });
  function bar(r) {
    const w = document.createElement("div"); w.className = "wp-boh-bar";
    const i = document.createElement("i"); const p = pct(r); i.style.width = Math.min(100, p) + "%"; if (p >= 100) i.className = "over"; else if (p >= warnAt) i.className = "warn";
    w.append(i); return w;
  }
  async function editor(b) {
    const isNew = !b; b = b || { id: Date.now().toString(36), name: "", project: "", hours: 10, from: today().slice(0, 8) + "01", useBudget: false };
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px;min-width:min(90vw,440px)";
    const find = document.createElement("input"); find.type = "search"; find.placeholder = "Find the client's project…";
    const sel = document.createElement("select"); sel.size = 6;
    const name = document.createElement("input"); name.type = "text"; name.placeholder = "Name shown (e.g. Client X block)"; name.value = b.name;
    const useB = document.createElement("label"); useB.className = "mt-check"; const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = b.useBudget; useB.append(cb, " Use the project's Everhour budget");
    const h = document.createElement("input"); h.type = "number"; h.min = "1"; h.step = "0.5"; h.value = b.hours; h.style.width = "90px";
    const f = document.createElement("input"); f.type = "date"; f.value = b.from;
    const manual = document.createElement("div"); manual.className = "mt-row"; manual.append("Hours bought", h, "since", f);
    const info = document.createElement("div"); info.className = "muted small";
    box.append(find, sel, name, useB, manual, info);
    let list = [];
    const fill = () => {
      const t = find.value.trim().toLowerCase();
      sel.replaceChildren(...list.filter(p => !t || p.name.toLowerCase().includes(t)).slice(0, 200).map(p => new Option(p.name + (p.budget ? " · budget " + hrs(p.budget.seconds) : ""), p.id, false, p.id === b.project)));
    };
    const sync = () => {
      const p = list.find(x => x.id === sel.value);
      if (p && !name.value) name.value = p.name;
      cb.disabled = !(p && p.budget); if (cb.disabled) cb.checked = false;
      manual.hidden = cb.checked;
      info.textContent = p && p.budget ? "Everhour budget: " + hrs(p.budget.seconds) + (p.budget.period !== "general" ? " (" + p.budget.period + ")" : "") + ", " + hrs(p.budget.used) + " used." : "";
    };
    find.oninput = fill; sel.onchange = sync; cb.onchange = sync;
    WP.modal(isNew ? "Watch a block of hours" : "Edit block", box, [
      ...(isNew ? [] : [{ label: "Stop watching", onClick: c => { blocks = blocks.filter(x => x.id !== b.id); delete results[b.id]; store.set({ blocks, warned }); c(); paint(); open(); } }]),
      { label: "Cancel", onClick: c => { c(); open(); } },
      { label: "Save", primary: true, onClick: c => {
        const nb = { id: b.id, name: name.value.trim(), project: sel.value, hours: Number(h.value), from: f.value, useBudget: cb.checked };
        if (!nb.project) { toast("Choose the project."); return; }
        if (!nb.useBudget && !(nb.hours > 0 && /^\d{4}-\d{2}-\d{2}$/.test(nb.from))) { toast("Enter the hours bought and the start date."); return; }
        nb.name = nb.name || (list.find(x => x.id === nb.project) || {}).name || "Block";
        blocks = blocks.filter(x => x.id !== nb.id).concat(nb); store.set({ blocks, warned }); c();
        delete results[nb.id]; lastCheck = 0; refresh(true).then(open);
      } }]);
    try { list = (await loadProjects(true)).filter(p => p.status !== "archived").sort((a, c) => a.name.localeCompare(c.name)); fill(); sync(); }
    catch (e) { info.textContent = "Couldn't load Everhour projects: " + (e.message || e); }
  }
  function open() {
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:10px;min-width:min(90vw,460px)";
    if (!blocks.length) { const p = document.createElement("p"); p.className = "muted"; p.textContent = "No blocks yet. Add each client's block of hours once."; box.append(p); }
    for (const b of blocks) {
      const r = results[b.id], card = document.createElement("button"); card.type = "button"; card.className = "wp-boh";
      const t = document.createElement("div"); t.className = "wp-boh-t";
      const n = document.createElement("strong"); n.textContent = b.name;
      const v = document.createElement("span");
      if (!r) v.textContent = "Checking…";
      else if (r.error) v.textContent = "Couldn't check";
      else { const left = r.size - r.used; v.textContent = hrs(r.used) + " of " + hrs(r.size) + " · " + (left >= 0 ? hrs(left) + " left" : hrs(-left) + " over"); }
      t.append(n, v); card.append(t);
      if (r && !r.error) card.append(bar(r));
      const s = document.createElement("div"); s.className = "muted small";
      s.textContent = r && r.error ? r.error : b.useBudget ? "From the Everhour budget" + (r && r.period && r.period !== "general" ? " (" + r.period + ")" : "") : "Since " + b.from + " · everyone's time";
      card.append(s);
      card.onclick = () => { close(); editor(b); };
      box.append(card);
    }
    const close = WP.modal("Blocks of hours", box, [
      { label: "Refresh", onClick: c => { c(); refresh(true).then(open); } },
      { label: "Close", onClick: c => c() },
      { label: "+ Add block", primary: true, onClick: c => { c(); editor(null); } }]);
  }
  window.WPBoh = { open, refresh, get blocks() { return blocks; }, get results() { return results; } };
  const st = document.createElement("style");
  st.textContent = `.wp-boh{display:grid;gap:5px;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px;color:inherit;font:inherit;cursor:pointer}
  .wp-boh-t{display:flex;justify-content:space-between;gap:10px;align-items:baseline} .wp-boh-t span{font-variant-numeric:tabular-nums;font-size:12px}
  .wp-boh-bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden} .wp-boh-bar i{display:block;height:100%;background:var(--good,#2e9e5b)}
  .wp-boh-bar i.warn{background:#d49a00} .wp-boh-bar i.over{background:#d1453b}`;
  document.head.append(st);
  WP.addNavButton({ label: "Hours", title: "Blocks of hours: used and left", onClick: () => {
    open();
    refresh(false).then(did => { if (!did) return; const ov = document.querySelectorAll(".wp-modal-ov"); if (ov.length) ov[ov.length - 1].remove(); open(); });
  } });
  store.get().then(v => { blocks = Array.isArray(v && v.blocks) ? v.blocks : []; warned = (v && v.warned) || {}; setTimeout(() => refresh(false), 8000); setInterval(() => refresh(false), 30 * 60000); });
})();
