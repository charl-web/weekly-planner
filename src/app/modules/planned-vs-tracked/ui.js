// Planned vs tracked: planned = tasks on the plan + meetings and blocks you haven't declined; tracked = your Everhour time.
// Both are grouped by category (a meeting counts under its linked task's category, otherwise "Meetings").
(() => {
  const hm = m => { m = Math.round(m); const s = m < 0 ? "−" : ""; m = Math.abs(m); return s + Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"); };
  const iso = d => d.toISOString().slice(0, 10);
  function weekOf(offset) {
    const t = new Date(nowKey() + "T12:00:00"); t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + offset * 7);
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(t); d.setDate(t.getDate() + i); return iso(d); });
  }
  function itemMap() {
    const m = new Map(allItems().map(i => [i.key, i]));
    for (const d of state.done || []) if (!m.has(d.key)) m.set(d.key, { key: d.key, type: d.type, gid: d.gid, name: d.name, project: d.sub, threadId: d.threadId });
    return m;
  }
  function planned(days) {
    const byKey = itemMap(), out = {};   // out[day][cat] = minutes
    const add = (day, cat, min) => { if (!(min > 0)) return; const d = out[day] = out[day] || {}; d[cat] = (d[cat] || 0) + min; };
    for (const [key, p] of Object.entries(state.plan)) {
      if (!days.includes(p.day)) continue;
      const it = byKey.get(key); if (!it) continue;
      add(p.day, catOf(it), durOf(it));
    }
    for (const e of data.cal.items.concat(WP.extraEvents())) {
      if (!days.includes(e.day) || e.allDay || e.rsvp === "declined" || !(e.hours > 0)) continue;
      const k = linkKeyOf(e), t = k && byKey.get(k);
      add(e.day, t ? catOf(t) : (e.block ? "Blocks" : "Meetings"), e.hours * 60);
    }
    return out;
  }
  async function tracked(days) {
    const r = await mcp.callTool(S_EV, "everhour_get_task", { entries_from: days[0], entries_to: days[days.length - 1] }, { cache: { staleTime: 120000 } });
    const byGid = new Map([...itemMap().values()].filter(i => i.gid).map(i => [String(i.gid), i])), pn = projectNames(), out = {};
    for (const e of (r.payload && r.payload.entries) || []) {
      if (!e.task || !days.includes(e.date)) continue;
      const it = byGid.get(String(e.task.id).replace(/^as:/, ""));
      const proj = ((e.task.projects || []).map(p => pn.get(String(p.id || p).replace(/^as:/, ""))).find(Boolean)) || "";
      const cat = it ? catOf(it) : guessCat(proj);
      const d = out[e.date] = out[e.date] || {}; d[cat] = (d[cat] || 0) + (Number(e.time) || 0) / 60;
    }
    return out;
  }
  const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  async function open(which) {
    which = which || "this";
    const days = which === "view" ? DAYS.slice() : weekOf(which === "last" ? -1 : 0);
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:10px;max-width:min(92vw,980px)";
    const sel = document.createElement("select");
    for (const [v, l] of [["this", "This week"], ["last", "Last week"], ["view", "Days on screen"]]) sel.append(new Option(l, v, false, v === which));
    sel.onchange = () => { close(); open(sel.value); };
    const msg = document.createElement("div"); msg.className = "muted"; msg.textContent = "Loading tracked time…";
    box.append(sel, msg);
    const close = WP.modal("Planned vs tracked", box, [{ label: "Close", onClick: c => c() }]);
    const P = planned(days); let T = {};
    try { T = await tracked(days); msg.textContent = "Planned (P) is what's on your plan and calendar; tracked (T) is your Everhour time."; }
    catch (e) { msg.textContent = "Couldn't load Everhour time (" + (e.message || e) + "). Showing planned only."; }
    const show = days.filter((d, i) => i < 5 || sum(P[d]) || sum(T[d]));   // weekends only when there's something
    const cats = [...new Set(show.flatMap(d => Object.keys(P[d] || {}).concat(Object.keys(T[d] || {}))))].sort((a, b) => {
      const tot = c => show.reduce((x, d) => x + ((P[d] || {})[c] || 0) + ((T[d] || {})[c] || 0), 0); return tot(b) - tot(a); });
    const tbl = document.createElement("table"); tbl.className = "wp-pvt";
    const head = tbl.insertRow(); head.insertCell().textContent = "Category";
    for (const d of show) { const c = head.insertCell(); c.colSpan = 2; c.textContent = dayLabel(d); }
    const wk = head.insertCell(); wk.colSpan = 3; wk.textContent = which === "view" ? "Total" : "Week";
    const sub = tbl.insertRow(); sub.insertCell();
    for (const _ of show) { sub.insertCell().textContent = "P"; sub.insertCell().textContent = "T"; }
    for (const l of ["P", "T", "Diff"]) sub.insertCell().textContent = l;
    const row = (label, get, cls) => {
      const r = tbl.insertRow(); if (cls) r.className = cls; r.insertCell().textContent = label;
      let p = 0, t = 0;
      for (const d of show) { const [a, b] = get(d); p += a; t += b; r.insertCell().textContent = a ? hm(a) : "–"; r.insertCell().textContent = b ? hm(b) : "–"; }
      r.insertCell().textContent = hm(p); r.insertCell().textContent = hm(t);
      const df = r.insertCell(); df.textContent = (t - p > 0 ? "+" : "") + hm(t - p); df.className = Math.abs(t - p) < 15 ? "" : t > p ? "over" : "under";
    };
    if (!cats.length) { msg.textContent += " Nothing planned or tracked in these days."; }
    for (const c of cats) row(c, d => [(P[d] || {})[c] || 0, (T[d] || {})[c] || 0]);
    row("Total", d => [sum(P[d]), sum(T[d])], "tot");
    const scroll = document.createElement("div"); scroll.style.overflowX = "auto"; scroll.append(tbl);
    box.append(scroll);
    const n = document.createElement("p"); n.className = "muted small"; n.textContent = "Diff is tracked minus planned: + means more time went there than planned.";
    box.append(n);
  }
  window.WPPlannedTracked = { open, planned, tracked, weekOf };
  const st = document.createElement("style");
  st.textContent = `.wp-pvt{border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
  .wp-pvt td{padding:4px 7px;border-bottom:1px solid var(--line);text-align:right} .wp-pvt td:first-child{text-align:left;font-weight:500}
  .wp-pvt tr:first-child td{font-weight:600;text-align:center} .wp-pvt tr:nth-child(2) td{color:var(--muted);font-size:11px}
  .wp-pvt tr.tot td{font-weight:700;border-top:2px solid var(--line)} .wp-pvt td.over{color:var(--warn,#c77700)} .wp-pvt td.under{color:var(--accent)}`;
  document.head.append(st);
  WP.addNavButton({ label: "Review", title: "Planned vs tracked, by category", onClick: () => open() });
})();
