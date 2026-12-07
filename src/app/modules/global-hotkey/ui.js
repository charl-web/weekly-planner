// Global hotkeys (planner side): decides what to start, and fills the task switcher.
(() => {
  const nowMin = () => toMin(new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }));
  const note = (title, body) => { try { new Notification(title, { body: body || "", silent: true }); } catch (e) {} };
  function plannedNow() {
    const today = nowKey(), m = nowMin(), byKey = new Map(allItems().map(i => [i.key, i]));
    const asTask = it => it && (it.type === "asana" ? it : (typeof emailTaskOf === "function" ? emailTaskOf(it) : null));
    for (const e of data.cal.items.concat(WP.extraEvents())) {
      if (e.day !== today || e.allDay || !e.start || e.rsvp === "declined") continue;
      const s = toMin(e.start); if (!(s <= m && m < s + Math.round(e.hours * 60))) continue;
      const k = linkKeyOf(e), t = k && byKey.get(k); if (t && t.gid) return t;
    }
    for (const [key, p] of Object.entries(state.plan)) {
      if (p.day !== today || !p.time) continue;
      const it = byKey.get(key), s = toMin(p.time); if (!it || !(s <= m && m < s + durOf(it))) continue;
      const t = asTask(it); if (t && t.gid) return t;
    }
    return null;
  }
  async function toggle() {
    const g = timerTaskGid();
    if (g) { const n = (data.ev.timer && data.ev.timer.task && data.ev.timer.task.name) || ""; await stopTimer(); note("Timer stopped", n); return; }
    const t = plannedNow();
    if (t) { await startTimer(t.gid, t.name); note("Timer started", t.name); } else pick();
  }
  async function pick() {
    const today = nowKey(), running = timerTaskGid(), items = [], seen = new Set();
    if (running) items.push({ id: "__stop", label: "■ Stop the timer", note: (data.ev.timer.task && data.ev.timer.task.name) || "" });
    const add = (t, n) => { if (!t || !t.gid || seen.has(t.gid) || t.gid === running) return; seen.add(t.gid); items.push({ id: t.gid, label: t.name, note: n || t.project || "" }); };
    const byKey = new Map(allItems().map(i => [i.key, i]));
    Object.entries(state.plan).filter(([, p]) => p.day === today).sort((a, b) => (toMin(a[1].time) ?? 9999) - (toMin(b[1].time) ?? 9999))
      .forEach(([k, p]) => { const it = byKey.get(k); const t = it && (it.type === "asana" ? it : emailTaskOf(it)); add(t, "Today" + (p.time ? " " + p.time : "")); });
    data.asana.items.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(t => add(t));
    let r; try { r = await WP.rawRun("hotkey", "show_palette", { items }); } catch (e) { toast("Couldn't open the task switcher: " + (e.message || e)); return; }
    if (!r || !r.id) return;
    if (r.id === "__stop") { await stopTimer(); note("Timer stopped", ""); return; }
    const t = data.asana.items.find(x => x.gid === r.id) || { gid: r.id, name: (items.find(x => x.id === r.id) || {}).label };
    await startTimer(t.gid, t.name); note("Timer started", t.name);
  }
  window.WPHotkey = { toggle, pick, plannedNow };
  WP.on("hotkey:toggle", toggle); WP.on("hotkey:switch", pick);
})();
