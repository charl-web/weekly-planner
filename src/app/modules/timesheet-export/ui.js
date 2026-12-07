// Timesheet export: Everhour time for a chosen period -> CSV (opens in Excel): one row per day and task, then totals.
(() => {
  const iso = d => d.toISOString().slice(0, 10);
  function ranges() {
    const t = new Date(nowKey() + "T12:00:00"), dow = (t.getDay() + 6) % 7;
    const monday = new Date(t); monday.setDate(t.getDate() - dow);
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
    const lastMon = new Date(monday); lastMon.setDate(monday.getDate() - 7); const lastSun = new Date(monday); lastSun.setDate(monday.getDate() - 1);
    const m1 = new Date(t.getFullYear(), t.getMonth(), 1, 12), m2 = new Date(t.getFullYear(), t.getMonth() + 1, 0, 12);
    const p1 = new Date(t.getFullYear(), t.getMonth() - 1, 1, 12), p2 = new Date(t.getFullYear(), t.getMonth(), 0, 12);
    return { "This week": [iso(monday), iso(sunday)], "Last week": [iso(lastMon), iso(lastSun)], "This month": [iso(m1), iso(m2)], "Last month": [iso(p1), iso(p2)] };
  }
  const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"' : s; };
  const hm = sec => { const m = Math.round(sec / 60); return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"); };
  const hrs = sec => (sec / 3600).toFixed(2);
  async function exportRange(from, to) {
    const r = await mcp.callTool(S_EV, "everhour_get_task", { entries_from: from, entries_to: to });
    const entries = (r.payload && r.payload.entries) || [];
    const byKey = new Map(allItems().map(i => [i.key, i]));
    const rows = [], perTask = new Map(), perCat = new Map(), perProj = new Map();
    let total = 0;
    for (const e of entries) {
      const sec = Number(e.time) || 0; if (!sec || !e.task) continue;
      const it = byKey.get(e.task.id);
      const project = (it && it.project) || (e.task.projects && e.task.projects[0] && (e.task.projects[0].name || e.task.projects[0])) || "";
      const cat = it ? catOf(it) : guessCat(project);
      rows.push([e.date, e.task.name || e.task.id, project, cat, hrs(sec), hm(sec)]);
      const k = e.task.name || e.task.id;
      perTask.set(k, (perTask.get(k) || 0) + sec); perCat.set(cat, (perCat.get(cat) || 0) + sec); perProj.set(project || "(no project)", (perProj.get(project || "(no project)") || 0) + sec);
      total += sec;
    }
    rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    const out = [["Timesheet " + from + " to " + to], [], ["Date", "Task", "Project", "Category", "Hours", "h:mm"], ...rows, [], ["Total", "", "", "", hrs(total), hm(total)], [],
      ["By category", "", "", "", "Hours", "h:mm"], ...[...perCat].sort((a, b) => b[1] - a[1]).map(([c, s]) => [c, "", "", "", hrs(s), hm(s)]), [],
      ["By project", "", "", "", "Hours", "h:mm"], ...[...perProj].sort((a, b) => b[1] - a[1]).map(([c, s]) => [c, "", "", "", hrs(s), hm(s)]), [],
      ["By task", "", "", "", "Hours", "h:mm"], ...[...perTask].sort((a, b) => b[1] - a[1]).map(([c, s]) => [c, "", "", "", hrs(s), hm(s)])];
    const csv = "﻿" + out.map(r => r.map(csvCell).join(",")).join("\r\n");
    const res = await WP.bridge.invoke("file:save", "Timesheet " + from + " to " + to + ".csv", csv, "csv");
    if (res.ok) toast("Timesheet saved: " + res.file + " (" + hm(total) + " tracked)");
    return { rows: rows.length, total };
  }
  window.WPTimesheet = exportRange;
  function open() {
    const R = ranges(), box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px";
    const sel = document.createElement("select"); for (const k of Object.keys(R).concat("Choose dates")) sel.append(new Option(k, k));
    const f = document.createElement("input"); f.type = "date"; const t = document.createElement("input"); t.type = "date";
    const custom = document.createElement("div"); custom.className = "mt-row"; custom.append(f, document.createTextNode("to"), t); custom.hidden = true;
    sel.onchange = () => { custom.hidden = sel.value !== "Choose dates"; if (!custom.hidden && !f.value) { [f.value, t.value] = R["This month"]; } };
    const note = document.createElement("p"); note.className = "muted small"; note.textContent = "From your Everhour time entries. The file opens in Excel or Numbers.";
    box.append(sel, custom, note);
    WP.modal("Export timesheet", box, [{ label: "Cancel", onClick: c => c() }, { label: "Export", primary: true, onClick: async c => {
      const [a, b] = sel.value === "Choose dates" ? [f.value, t.value] : R[sel.value];
      if (!a || !b || a > b) { toast("Pick a start and end date."); return; }
      c(); try { await exportRange(a, b); } catch (e) { toast("Couldn't export: " + (e.message || e)); } } }]);
  }
  WP.addNavButton({ label: "Timesheet", title: "Export tracked time as a CSV for Excel", onClick: open });
})();
