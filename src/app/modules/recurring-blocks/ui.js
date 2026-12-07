// Recurring blocks: repeat on chosen weekdays and show on the timeline like meetings. Link one to a task and its
// ▶ tracks onto that task (repeating Asana tasks follow each new copy, the same as linked meetings).
(() => {
  const store = WP.store("recurring-blocks");
  let blocks = [];
  store.get().then(v => { blocks = Array.isArray(v && v.blocks) ? v.blocks : []; if (blocks.length) bgRender(); });
  const save = () => store.set({ blocks });
  const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  WP.addEvents(() => {
    const out = [];
    for (const k of DAYS) {
      const d = (new Date(k + "T12:00:00").getDay() + 6) % 7;
      for (const b of blocks) {
        if (!b.days.includes(d)) continue;
        const s = toMin(b.start), e = toMin(b.end); if (s == null || e == null || e <= s) continue;
        out.push({ id: "blk-" + b.id + "-" + k, name: b.name, day: k, allDay: false, start: b.start, hours: (e - s) / 60, link: null, meet: null, rsvp: null, block: true });
      }
    }
    return out;
  });
  function editor(b) {
    const isNew = !b; b = b || { id: Date.now().toString(36), name: "", days: [0, 1, 2, 3, 4], start: "07:30", end: "08:00" };
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px";
    const name = document.createElement("input"); name.type = "text"; name.placeholder = "Block name (e.g. Daily Planning & Admin)"; name.value = b.name;
    const days = document.createElement("div"); days.className = "mt-row";
    const checks = DOW.map((l, i) => { const lab = document.createElement("label"); lab.className = "mt-check"; const c = document.createElement("input"); c.type = "checkbox"; c.checked = b.days.includes(i); lab.append(c, l); days.append(lab); return c; });
    const st = document.createElement("input"); st.type = "time"; st.step = "900"; st.value = b.start; const en = document.createElement("input"); en.type = "time"; en.step = "900"; en.value = b.end;
    const times = document.createElement("div"); times.className = "mt-row"; times.append(st, document.createTextNode("–"), en);
    const task = document.createElement("select"); task.append(new Option("Track time on… (optional)", ""));
    const choices = taskChoices(); for (const c of choices) task.append(new Option(c.text, c.sr.n + "|" + c.sr.p));
    const cur = state.links.names[normName(b.name)]; if (cur && cur.n) task.value = cur.n + "|" + (cur.p || "");
    box.append(name, days, times, task);
    WP.modal(isNew ? "New recurring block" : "Edit recurring block", box, [
      ...(isNew ? [] : [{ label: "Delete", onClick: c => { blocks = blocks.filter(x => x.id !== b.id); save(); c(); renderAll(); manager(); } }]),
      { label: "Cancel", onClick: c => { c(); manager(); } },
      { label: "Save", primary: true, onClick: c => {
        const nb = { id: b.id, name: name.value.trim(), days: checks.map((c2, i) => c2.checked ? i : -1).filter(i => i >= 0), start: st.value, end: en.value };
        if (!nb.name || !nb.days.length || !(toMin(nb.end) > toMin(nb.start))) { toast("Give it a name, at least one day, and an end after the start."); return; }
        if (b.name && normName(b.name) !== normName(nb.name)) delete state.links.names[normName(b.name)];
        const ch = choices.find(x => x.sr.n + "|" + x.sr.p === task.value);
        if (ch) state.links.names[normName(nb.name)] = { n: ch.sr.n, p: ch.sr.p, label: ch.sr.label || ch.name }; else delete state.links.names[normName(nb.name)];
        scheduleSave();
        blocks = blocks.filter(x => x.id !== nb.id).concat(nb); save(); c(); renderAll(); manager();
      } }]);
  }
  function manager() {
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:6px";
    if (!blocks.length) { const p = document.createElement("p"); p.className = "muted"; p.textContent = "No recurring blocks yet."; box.append(p); }
    for (const b of blocks) {
      const row = document.createElement("button"); row.type = "button"; row.className = "btn"; row.style.textAlign = "left";
      const lk = state.links.names[normName(b.name)];
      row.textContent = b.name + " · " + b.start + "–" + b.end + " · " + b.days.map(i => DOW[i]).join(" ") + (lk ? " · ▶ " + (lk.label || lk.n) : "");
      row.onclick = () => { close(); editor(b); }; box.append(row);
    }
    const close = WP.modal("Recurring blocks", box, [{ label: "Close", onClick: c => c() }, { label: "+ New block", primary: true, onClick: c => { c(); editor(null); } }]);
  }
  WP.addNavButton({ label: "Blocks", title: "Recurring time blocks", onClick: manager });
})();
