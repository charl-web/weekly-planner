// Reminders: checks every 20 seconds for meetings and planned tasks starting soon, and shows a system notification.
(() => {
  const S = WP.settings.reminders || {};
  const lead = Math.max(1, Number(S.minutes) || 5), what = S.what || "both";
  const sent = new Set();
  const nowMin = () => toMin(new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }));
  function notify(title, body, onClick) {
    try {
      const n = new Notification(title, { body, silent: false });
      n.onclick = () => { WP.bridge.invoke("win:show"); onClick && onClick(); };
    } catch (e) { toast(title + " · " + body); }
  }
  function check() {
    const today = nowKey(), m = nowMin(); if (m == null) return;
    if (what !== "tasks") {
      for (const e of data.cal.items.concat(WP.extraEvents())) {
        if (e.day !== today || e.allDay || e.rsvp === "declined" || !e.start) continue;
        const s = toMin(e.start), id = "e:" + e.id + ":" + e.start;
        if (s - m > 0 && s - m <= lead && !sent.has(id)) {
          sent.add(id);
          const lk = typeof linkKeyOf === "function" ? linkKeyOf(e) : null, it = lk && allItems().find(i => i.key === lk);
          notify(e.name, "Starts at " + e.start + (e.meet ? " · click to join the call" : it ? " · click to start the timer on " + it.name : ""),
            () => { if (e.meet) window.open(e.meet, "_blank"); else if (it && it.gid) startTimer(it.gid, it.name); });
        }
      }
    }
    if (what !== "meetings") {
      const byKey = new Map(allItems().map(i => [i.key, i]));
      for (const [key, p] of Object.entries(state.plan)) {
        if (p.day !== today || !p.time) continue;
        const it = byKey.get(key); if (!it) continue;
        const s = toMin(p.time), id = "t:" + key + ":" + p.time;
        if (s - m > 0 && s - m <= lead && !sent.has(id)) {
          sent.add(id);
          const gid = it.type === "asana" ? it.gid : (typeof emailTaskOf === "function" && emailTaskOf(it) || {}).gid;
          notify(it.name, "Planned for " + p.time + (gid ? " · click to start the timer" : ""), () => { if (gid) startTimer(gid, it.name); });
        }
      }
    }
  }
  try { if (Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
  setInterval(check, 20000); setTimeout(check, 4000);
})();
