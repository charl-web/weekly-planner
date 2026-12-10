// My reminders: your own dated reminders. They notify when due, show a 🔔 on their day, and stay listed until ticked off.
(() => {
  const store = WP.store("my-reminders");
  let list = [], loaded = false;
  const save = () => store.set({ list });
  const pad = n => String(n).padStart(2, "0");
  const keyOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const at = r => new Date(r.date + "T" + (r.time || "09:00") + ":00").getTime();       // local time on this computer
  const REPEAT = { none: "Once", daily: "Every day", weekdays: "Every weekday", weekly: "Every week", monthly: "Every month" };
  function nextDate(r) {
    const d = new Date(r.date + "T12:00:00");
    if (r.repeat === "daily") d.setDate(d.getDate() + 1);
    else if (r.repeat === "weekdays") { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
    else if (r.repeat === "weekly") d.setDate(d.getDate() + 7);
    else if (r.repeat === "monthly") d.setMonth(d.getMonth() + 1);
    else return null;
    return keyOf(d);
  }
  const due = () => list.filter(r => !r.done && at(r) <= Date.now());
  const label = r => dayLabel(r.date) + " " + (r.time || "09:00");
  function notify(r) {
    toast("🔔 " + r.text, 10000);
    try {
      const n = new Notification("Reminder", { body: r.text + (r.note ? "\n" + r.note : ""), requireInteraction: true });
      n.onclick = () => { WP.bridge.invoke("win:show"); open(); };
    } catch (e) {}
  }
  function tick() {
    if (!loaded) return;
    let changed = false;
    for (const r of list) {
      if (r.done || r.fired === r.date + " " + r.time || at(r) > Date.now()) continue;
      r.fired = r.date + " " + r.time; changed = true; notify(r);
    }
    if (changed) { save(); renderAll(); }
  }
  // Done: a repeating reminder moves on to its next date; a one-off is ticked off.
  function complete(r) {
    const n = r.repeat && r.repeat !== "none" ? nextDate(r) : null;
    if (n) { let d = n; while (new Date(d + "T" + r.time).getTime() < Date.now()) { const x = Object.assign({}, r, { date: d }); d = nextDate(x); } r.date = d; r.fired = null; }
    else { r.done = true; r.doneAt = Date.now(); }
    list = list.filter(x => !(x.done && Date.now() - (x.doneAt || 0) > 30 * 86400000));   // forget finished ones after 30 days
    save(); renderAll();
  }
  function editor(r) {
    const isNew = !r;
    r = r || { id: Date.now().toString(36), text: "", note: "", date: nowKey(), time: "09:00", repeat: "none" };
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px;min-width:min(90vw,420px)";
    const text = document.createElement("input"); text.type = "text"; text.placeholder = "Remind me to…"; text.value = r.text;
    const note = document.createElement("textarea"); note.rows = 3; note.placeholder = "Notes (optional)"; note.value = r.note || "";
    const date = document.createElement("input"); date.type = "date"; date.value = r.date;
    const time = document.createElement("input"); time.type = "time"; time.value = r.time;
    const rep = document.createElement("select"); for (const [v, l] of Object.entries(REPEAT)) rep.append(new Option(l, v)); rep.value = r.repeat || "none";
    const row = document.createElement("div"); row.className = "mt-row"; row.append(date, time, rep);
    box.append(text, row, note);
    WP.modal(isNew ? "New reminder" : "Edit reminder", box, [
      ...(isNew ? [] : [{ label: "Delete", onClick: c => { list = list.filter(x => x.id !== r.id); save(); c(); renderAll(); open(); } }]),
      { label: "Cancel", onClick: c => { c(); open(); } },
      { label: "Save", primary: true, onClick: c => {
        if (!text.value.trim()) { toast("Type what to remind you about."); return; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date.value) || !/^\d{2}:\d{2}$/.test(time.value)) { toast("Pick a date and time."); return; }
        const nr = Object.assign(r, { text: text.value.trim(), note: note.value.trim(), date: date.value, time: time.value, repeat: rep.value, done: false });
        if (at(nr) > Date.now()) nr.fired = null;
        list = list.filter(x => x.id !== nr.id).concat(nr); save(); c(); renderAll(); open();
      } }]);
    setTimeout(() => text.focus(), 50);
  }
  function open() {
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px;min-width:min(92vw,480px)";
    const active = list.filter(r => !r.done).sort((a, b) => at(a) - at(b));
    if (!active.length) { const p = document.createElement("p"); p.className = "muted"; p.textContent = "No reminders yet."; box.append(p); }
    for (const r of active) {
      const row = document.createElement("div"); row.style.cssText = "display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid var(--line);border-radius:8px";
      if (at(r) <= Date.now()) row.style.borderColor = "var(--accent)";
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.title = r.repeat && r.repeat !== "none" ? "Done: move to the next time" : "Done"; cb.style.marginTop = "3px";
      cb.onchange = () => { complete(r); close(); open(); };
      const t = document.createElement("div"); t.style.cssText = "flex:1;cursor:pointer";
      const a = document.createElement("div"); a.textContent = r.text; a.style.fontWeight = "600";
      const b = document.createElement("div"); b.className = "muted small";
      b.textContent = (at(r) <= Date.now() ? "Due · " : "") + label(r) + (r.repeat && r.repeat !== "none" ? " · " + REPEAT[r.repeat] : "");
      t.append(a, b);
      if (r.note) { const n = document.createElement("div"); n.className = "muted small"; n.textContent = r.note; n.style.whiteSpace = "pre-wrap"; t.append(n); }
      t.onclick = () => { close(); editor(r); };
      row.append(cb, t); box.append(row);
    }
    const close = WP.modal("Reminders", box, [{ label: "Close", onClick: c => c() }, { label: "+ New reminder", primary: true, onClick: c => { c(); editor(null); } }]);
  }
  // 🔔 on the day in the planner, and a count on the button when something is due.
  WP.onRender(() => {
    const heads = [...document.querySelectorAll("#days .day-head")];
    DAYS.forEach((k, i) => {
      const hd = heads[i]; if (!hd) return;
      const rs = list.filter(r => !r.done && r.date === k); if (!rs.length) return;
      const h3 = hd.querySelector("h3"); if (!h3 || hd.querySelector(".wp-rem")) return;
      const s = document.createElement("span"); s.className = "wp-rem"; s.textContent = "🔔" + (rs.length > 1 ? rs.length : "");
      s.title = rs.map(r => (r.time || "") + " " + r.text).join("\n"); s.onclick = e => { e.stopPropagation(); open(); };
      h3.after(s);
    });
    const btn = [...document.querySelectorAll("#daynav .nav-new button")].find(b => b.dataset.wp === "rem" || /^🔔 Reminders/.test(b.textContent));
    if (btn) { btn.dataset.wp = "rem"; const n = due().length; btn.textContent = "🔔 Reminders" + (n ? " (" + n + ")" : ""); btn.classList.toggle("primary", n > 0); }
  });
  const st = document.createElement("style");
  st.textContent = ".wp-rem{cursor:pointer;font-size:12px;margin:0 4px;flex:none}";
  document.head.append(st);
  window.WPReminders = { open, add: editor, get list() { return list; } };
  WP.addNavButton({ label: "🔔 Reminders", title: "Your reminders", onClick: open, pin: true });
  store.get().then(v => { list = Array.isArray(v && v.list) ? v.list : []; loaded = true; renderAll(); tick(); setInterval(tick, 30000); });
})();
