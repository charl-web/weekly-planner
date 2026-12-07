// Edit Everhour time: list a day's entries and correct each task's total (Everhour keeps one total per task per day).
(() => {
  const hm = sec => { const m = Math.round(sec / 60); return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"); };
  const parse = v => { v = String(v).trim(); let m = /^(\d{1,2}):(\d{2})$/.exec(v); if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60; m = /^(\d+(?:[.,]\d+)?)\s*h?$/.exec(v); if (m) return Math.round(parseFloat(m[1].replace(",", ".")) * 3600); return null; };
  async function open(day) {
    day = day || nowKey();
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px";
    const d = document.createElement("input"); d.type = "date"; d.value = day; d.onchange = () => { close(); open(d.value); };
    box.append(d);
    const list = document.createElement("div"); list.style.cssText = "display:grid;gap:6px"; list.textContent = "Loading…"; box.append(list);
    const note = document.createElement("p"); note.className = "muted small"; note.textContent = "Type a new total as h:mm (1:30) or hours (1.5). At least 1 minute. To remove time completely, delete it in Everhour.";
    box.append(note);
    const inputs = [];
    const close = WP.modal("Edit Everhour time", box, [{ label: "Close", onClick: c => c() }, { label: "Save changes", primary: true, onClick: async c => {
      const changes = inputs.filter(x => x.inp.value.trim() !== hm(x.sec));
      for (const x of changes) {
        const s = parse(x.inp.value);
        if (s == null || s < 60 || s > 86400) { toast("Check the time for " + x.name + " (use h:mm, at least 1 minute)."); return; }
        x.newSec = s;
      }
      c();
      let ok = 0;
      for (const x of changes) { try { await mcp.callTool(S_EV, "everhour_set_time", { task: x.task, date: day, seconds: x.newSec }); ok++; } catch (e) { toast("Couldn't change " + x.name + ": " + (e.message || e)); } }
      if (ok) { toast("Updated " + ok + " time entr" + (ok === 1 ? "y" : "ies") + " in Everhour."); if (mcp) mcp.invalidate(S_EV); }
    } }]);
    try {
      const r = await mcp.callTool(S_EV, "everhour_get_task", { entries_from: day, entries_to: day });
      const per = new Map();
      for (const e of (r.payload && r.payload.entries) || []) if (e.task && e.time) { const x = per.get(e.task.id) || { task: e.task.id, name: e.task.name || e.task.id, sec: 0 }; x.sec += Number(e.time) || 0; per.set(e.task.id, x); }
      list.replaceChildren();
      if (!per.size) { list.textContent = "No time tracked on this day."; return; }
      for (const x of per.values()) {
        const row = document.createElement("label"); row.className = "inline"; row.style.cssText = "display:flex;gap:8px;align-items:center";
        const n = document.createElement("span"); n.style.flex = "1"; n.textContent = x.name;
        const inp = document.createElement("input"); inp.type = "text"; inp.value = hm(x.sec); inp.style.width = "70px"; inp.setAttribute("aria-label", "Time for " + x.name);
        row.append(n, inp); list.append(row); inputs.push(Object.assign(x, { inp }));
      }
    } catch (e) { list.textContent = "Couldn't load Everhour time: " + (e.message || e); }
  }
  window.WPEditTime = open;
  WP.addNavButton({ label: "Edit time", title: "Correct time tracked in Everhour", onClick: () => open() });
})();
