// Meeting tasks: one Asana task per meeting, linked so the meeting's ▶ tracks on it.
// Moved meeting → the task's date and details follow. Cancelled or declined → the task is marked [Cancelled] and you choose
// Delete or Keep. Cancelled and then recreated (same title within a week) → the same task is reused.
(() => {
  const ID = "meeting-tasks", S = WP.settings[ID] || {}, store = WP.store(ID);
  const AUTO = S.mode === "auto", DAYS_AHEAD = Number(S.days || 14);
  const call = (s, t, i) => WP.rawRun ? WP.rawRun(s, t, i || {})
    : WP.bridge.invoke("tool", s, t, i || {}).then(r => { if (!r || !r.ok) throw new Error((r && r.error && r.error.message) || "failed"); return r.payload; });
  let st = { map: {}, dismissed: {}, board: null }, pending = [], busy = false, lastError = "", told = {};
  const save = () => store.set(st);
  const CANCEL = "[Cancelled] ";
  const nowHM = () => new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  const dayDiff = (a, b) => Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400000);
  function info(e) {
    if (!e || !e.start || !e.start.dateTime) return { status: (e && e.status) || "cancelled", allDay: !!(e && e.start && e.start.date) };
    const s = new Date(e.start.dateTime), en = new Date((e.end && e.end.dateTime) || e.start.dateTime);
    const t = d => d.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
    const me = (e.attendees || []).find(a => a.self);
    return { id: e.id, title: String(e.summary || "(no title)").replace(/\s+/g, " ").trim(), day: keyOfDate(s), start: t(s), end: t(en), meet: e.conferenceUrl || "", link: e.htmlLink || "",
      guests: (e.attendees || []).filter(a => !a.self && !a.resource && a.email && !/calendar\.google\.com$/.test(a.email)).map(a => a.displayName || a.email).slice(0, 25),
      rsvp: me ? me.responseStatus : null, status: e.status || "confirmed" };
  }
  const usable = x => x.status !== "cancelled" && x.rsvp !== "declined" && !x.allDay && !!x.day;
  const taskName = x => x.title + " — " + dayLabel(x.day);
  const notes = (x, b) => [
    ["Meeting: " + x.title, "When: " + dayLabel(x.day) + ", " + x.start + "–" + x.end, x.guests.length ? "Guests: " + x.guests.join(", ") : "", x.meet ? "Google Meet: " + x.meet : "", x.link ? "In Google Calendar: " + x.link : ""].filter(Boolean).join("\n"),
    "→ Move this task to the correct board" + (b ? " (it was added to " + b.name + ")." : "."),
    "Created by Week Planner for meeting " + x.id].join("\n\n");
  const linkedAlready = x => !!(state.links.ids[x.id] || state.links.names[normName(x.title)]);
  function link(id, m) { state.links.ids[id] = { n: normName(m.name), p: normName(m.project || ""), label: m.name }; scheduleSave(); }
  async function board() {
    const raw = String(S.board || "").trim();
    if (!raw) throw new Error("Set your Ad Hoc board first: Settings → Modules → Meeting tasks → Options.");
    if (st.board && st.board.link === raw) return st.board;
    const r = await call(S_ASANA, "project_info", { link: raw });
    st.board = { link: raw, gid: r.gid, name: r.name }; save(); return st.board;
  }
  async function updateTask(m, x, name) {
    await call(S_ASANA, "update_tasks", { tasks: [{ task: m.task, name, notes: notes(x, st.board), due_on: x.day }] });
  }
  async function create(list) {
    const b = await board(); let n = 0;
    for (const x of list) {
      if (st.map[x.id]) continue;
      const r = await call(S_ASANA, "create_tasks", { tasks: [{ name: taskName(x), notes: notes(x, b), due_on: x.day, project_id: b.gid }] });
      const t = r && r.succeeded && r.succeeded[0];
      if (!t) throw new Error((r && r.failed && r.failed[0] && r.failed[0].error) || "Asana didn't create the task");
      st.map[x.id] = { task: t.gid, name: t.name, project: t.project || b.name, url: t.url, title: x.title, day: x.day, start: x.start, end: x.end, status: "active", at: Date.now() };
      link(x.id, st.map[x.id]); n++;
    }
    pending = pending.filter(x => !st.map[x.id]); save();
    if (n) { await mcp.invalidate(S_ASANA, "search_tasks").catch(() => {}); renderAll(); }
    return n;
  }
  async function scan() {
    if (busy || !S.board || typeof NO_CALENDAR !== "undefined" && NO_CALENDAR) { paint(); return; }
    busy = true; lastError = "";
    try {
      const from = nowKey(), to = addDays(from, DAYS_AHEAD);
      const r = await call(S_CAL, "list_events", { startTime: from + "T00:00:00", endTime: to + "T23:59:59", pageSize: 250 });
      const evs = ((r && r.events) || []).map(info).filter(x => x.id);
      const byId = new Map(evs.map(x => [x.id, x]));
      // Meetings that already have a task: follow moves, notice cancellations and declines.
      for (const [id, m] of Object.entries(st.map)) {
        if (m.status !== "active" || m.day < from) continue;
        let x = byId.get(id);
        if (!x) {
          try { x = info(await call(S_CAL, "get_event", { id })); x.id = x.id || id; }
          catch (e) { if (/404|410|not found|deleted/i.test(e.message || "")) x = { id, status: "cancelled" }; else continue; }
        }
        if (!usable(x)) {
          m.status = "cancelled"; m.cancelledAt = Date.now();
          try { await call(S_ASANA, "update_tasks", { tasks: [{ task: m.task, name: CANCEL + m.name }] }); } catch (e) {}
          delete state.links.ids[id]; scheduleSave();
          continue;
        }
        if (x.day !== m.day || x.start !== m.start || x.end !== m.end || x.title !== m.title) {
          const name = taskName(x);
          await updateTask(m, x, name);
          Object.assign(m, { name, title: x.title, day: x.day, start: x.start, end: x.end }); link(id, m);
        }
      }
      // New meetings.
      let fresh = evs.filter(x => usable(x) && !st.map[x.id] && !st.dismissed[x.id] && !linkedAlready(x));
      // Cancelled and recreated: reuse the task instead of making a second one.
      for (const x of fresh.slice()) {
        const old = Object.entries(st.map).find(([, m]) => m.status === "cancelled" && !m.removed && normName(m.title) === normName(x.title) && Math.abs(dayDiff(m.day, x.day)) <= 7);
        if (!old) continue;
        const [oldId, m] = old, name = taskName(x);
        try { await updateTask(m, x, name); } catch (e) { continue; }
        delete st.map[oldId];
        st.map[x.id] = Object.assign(m, { name, title: x.title, day: x.day, start: x.start, end: x.end, status: "active", cancelledAt: null });
        link(x.id, m); fresh = fresh.filter(y => y !== x);
      }
      pending = fresh;
      if (AUTO && fresh.length) { const n = await create(fresh); if (n) toast("Created " + n + " Asana task" + (n === 1 ? "" : "s") + " for new meetings on " + st.board.name + ".", 6000); }
      else if (!AUTO) {
        const newOnes = fresh.filter(x => !told[x.id]); newOnes.forEach(x => told[x.id] = 1);
        if (newOnes.length) toast(newOnes.length + " new meeting" + (newOnes.length === 1 ? "" : "s") + " could get an Asana task: click Meetings.", 6000);
      }
      for (const [id, m] of Object.entries(st.map)) if (dayDiff(from, m.day) > 45) delete st.map[id];
      for (const id of Object.keys(st.dismissed)) if (!byId.has(id) && Math.random() < 0.05) delete st.dismissed[id];
      save();
    } catch (e) { lastError = e.message || String(e); }
    finally { busy = false; paint(); }
  }
  const cancelledList = () => Object.entries(st.map).filter(([, m]) => m.status === "cancelled" && !m.removed);
  const onBoard = () => st.board ? Object.entries(st.map).filter(([, m]) => m.status === "active" && m.day >= addDays(nowKey(), -14)).filter(([, m]) => {
    const it = data.asana.items.find(i => i.gid === m.task); return it && (it.projects || []).some(p => p.gid === st.board.gid); }) : [];
  let btn = null;
  function paint() {
    if (!btn) btn = [...document.querySelectorAll("#daynav .nav-new button")].find(b => b.dataset.wp === ID);
    if (!btn) return;
    const n = pending.length + cancelledList().length;
    btn.textContent = "Meetings" + (n ? " (" + n + ")" : "");
  }
  WP.onRender(() => { const b = [...document.querySelectorAll("#daynav .nav-new button")].find(x => /^Meetings/.test(x.textContent)); if (b) { b.dataset.wp = ID; btn = b; paint(); } });
  const el = (t, txt, cls) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  function open() {
    const box = el("div"); box.style.cssText = "display:grid;gap:14px;min-width:min(92vw,560px)";
    const reopen = () => { close(); open(); };
    if (!S.board) box.append(el("p", "Set your Ad Hoc board first: Settings → Modules → Meeting tasks → Options, paste the board's Asana link, Save.", "muted"));
    if (lastError) box.append(el("p", "Last check: " + lastError, "muted small"));
    // New meetings
    const h1 = el("strong", AUTO ? "New meetings" : "New meetings without a task"); box.append(h1);
    if (!pending.length) box.append(el("p", AUTO ? "Tasks are created automatically." : "None right now.", "muted small"));
    const checks = [];
    for (const x of pending) {
      const l = el("label"); l.className = "mt-check"; l.style.cssText = "display:flex;gap:8px;align-items:flex-start";
      const c = el("input"); c.type = "checkbox"; c.checked = true; checks.push([c, x]);
      l.append(c, el("span", x.title + " · " + dayLabel(x.day) + " " + x.start + "–" + x.end)); box.append(l);
    }
    if (pending.length) {
      const row = el("div", null, "mt-row");
      const mk = el("button", "Create tasks", "btn primary small"), skip = el("button", "Skip selected", "btn small");
      mk.onclick = async () => { mk.disabled = skip.disabled = true; mk.textContent = "Creating…";
        try { const n = await create(checks.filter(([c]) => c.checked).map(([, x]) => x)); toast("Created " + n + " task" + (n === 1 ? "" : "s") + " on " + st.board.name + "."); } catch (e) { toast("Couldn't create: " + (e.message || e), 8000); }
        reopen(); };
      skip.onclick = () => { for (const [c, x] of checks) if (c.checked) st.dismissed[x.id] = 1; pending = pending.filter(x => !st.dismissed[x.id]); save(); paint(); reopen(); };
      row.append(mk, skip); box.append(row);
    }
    // Cancelled
    const can = cancelledList();
    if (can.length) {
      box.append(el("strong", "Cancelled or declined meetings"));
      box.append(el("p", "Their tasks were marked [Cancelled]. Delete moves the task to Asana's trash (you can restore it there for 30 days).", "muted small"));
      for (const [id, m] of can) {
        const row = el("div"); row.style.cssText = "display:flex;gap:8px;align-items:center";
        const t = el("span", m.title + " · " + dayLabel(m.day)); t.style.flex = "1";
        const del = el("button", "Delete task", "btn small"), keep = el("button", "Keep task", "btn small");
        del.onclick = async () => { del.disabled = keep.disabled = true; try { await call(S_ASANA, "delete_task", { task: m.task }); m.removed = true; save(); await mcp.invalidate(S_ASANA, "search_tasks").catch(() => {}); } catch (e) { toast("Couldn't delete: " + (e.message || e)); } paint(); reopen(); };
        keep.onclick = () => { m.removed = true; save(); paint(); reopen(); };
        row.append(t, del, keep); box.append(row);
      }
    }
    // Still to move
    const ob = onBoard();
    if (ob.length) {
      box.append(el("strong", "Still on " + st.board.name + " (move them to the right board)"));
      for (const [, m] of ob) {
        const row = el("div"); row.style.cssText = "display:flex;gap:8px;align-items:center";
        const a = el("a", m.name); a.href = m.url || ("https://app.asana.com/0/0/" + m.task + "/f"); a.target = "_blank"; a.style.flex = "1";
        const mv = el("button", "Move…", "btn small"); mv.title = "Choose the board and column";
        mv.onclick = () => { close(); openModal("as:" + m.task); };
        row.append(a, mv); box.append(row);
      }
    }
    const close = WP.modal("Meeting tasks", box, [{ label: "Check now", onClick: c => { c(); scan().then(open); } }, { label: "Close", onClick: c => c() }]);
  }
  window.WPMeetingTasks = { scan, open, create, get pending() { return pending; }, get map() { return st.map; } };
  WP.addNavButton({ label: "Meetings", title: "Asana tasks for your meetings", onClick: open });
  store.get().then(v => {
    if (v && typeof v === "object") st = Object.assign({ map: {}, dismissed: {}, board: null }, v);
    setTimeout(scan, 15000); setInterval(scan, 10 * 60000);
  });
})();
