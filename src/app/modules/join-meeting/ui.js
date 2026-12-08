// Join meeting: a top-bar button for the call that's on now or starting soon. J joins from the keyboard.
(() => {
  const S = WP.settings["join-meeting"] || {}, LEAD = Number(S.lead || 10), TIMER = (S.timer || "yes") === "yes";
  const LABEL = "📹 Join";
  let cur = null;
  const nowMin = () => toMin(new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }));
  function upcoming() {
    const today = nowKey(), m = nowMin(); let on = null, next = null;
    for (const e of data.cal.items) {
      if (e.day !== today || e.allDay || !e.start || !e.meet || e.rsvp === "declined") continue;
      const s = toMin(e.start), en = s + Math.round(e.hours * 60);
      if (m >= en || s - m > LEAD) continue;
      if (s <= m) { if (!on || s > toMin(on.start)) on = e; }            // on now: the one that started most recently
      else if (!next || s < toMin(next.start)) next = e;                  // starting soon: the earliest
    }
    // A meeting starting in the next few minutes wins over one that's nearly over.
    if (on && next && toMin(next.start) - m <= 5) return next;
    return on || next;
  }
  const short = (t, n) => t.length > n ? t.slice(0, n - 1) + "…" : t;
  function paint() {
    const b = [...document.querySelectorAll("#daynav .nav-new button")].find(x => x.dataset.wp === "join" || x.textContent === LABEL);
    if (!b) return;
    b.dataset.wp = "join"; cur = upcoming();
    b.hidden = !cur; b.classList.add("primary");
    if (!cur) return;
    const mins = toMin(cur.start) - nowMin();
    b.textContent = "📹 Join: " + short(cur.name, 26) + (mins > 0 ? " (in " + mins + " min)" : "");
    b.title = cur.name + " · " + cur.start + (TIMER ? "\nJoins the call and starts the timer on its linked task" : "\nOpens the call") + " (J)";
  }
  async function join() {
    const e = cur || upcoming(); if (!e) { toast("No meeting with a call link right now."); return; }
    window.open(e.meet, "_blank");
    if (!TIMER) return;
    const lk = linkKeyOf(e), it = lk && allItems().find(i => i.key === lk);
    const t = it && (it.type === "asana" ? it : (typeof emailTaskOf === "function" ? emailTaskOf(it) : null));
    if (t && t.gid && timerTaskGid() !== t.gid) { await startTimer(t.gid, t.name); toast("Joined " + e.name + " · timer started on " + t.name + "."); }
  }
  window.WPJoin = { join, upcoming };
  WP.addNavButton({ label: LABEL, title: "Join the meeting that's on now", onClick: join, pin: true });
  WP.onRender(paint);
  setInterval(paint, 20000);
  document.addEventListener("keydown", ev => {
    if (ev.key !== "j" || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const t = ev.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector(".wp-modal-ov, #modal:not([hidden]), .overlay:not([hidden])")) return;
    if (upcoming()) { ev.preventDefault(); join(); }
  });
})();
