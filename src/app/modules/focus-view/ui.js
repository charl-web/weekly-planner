// Today focus view: the window shrinks to a small panel that stays on top, showing now / next and the timer.
(() => {
  let panel = null, tick = null;
  const nowMin = () => toMin(new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }));
  function todayItems() {
    const today = nowKey(), byKey = new Map(allItems().map(i => [i.key, i])), out = [];
    for (const e of data.cal.items.concat(WP.extraEvents())) if (e.day === today && !e.allDay && e.start && e.rsvp !== "declined") {
      const lk = typeof linkKeyOf === "function" ? linkKeyOf(e) : null;
      out.push({ name: e.name, s: toMin(e.start), e: toMin(e.start) + Math.round(e.hours * 60), meet: e.meet, task: lk ? byKey.get(lk) : null, kind: e.block ? "Block" : "Meeting" });
    }
    for (const [key, p] of Object.entries(state.plan)) if (p.day === today && p.time) {
      const it = byKey.get(key); if (!it) continue;
      const t = it.type === "asana" ? it : (typeof emailTaskOf === "function" ? emailTaskOf(it) : null);
      out.push({ name: it.name, s: toMin(p.time), e: toMin(p.time) + durOf(it), task: t, kind: "Task" });
    }
    return out.sort((a, b) => a.s - b.s);
  }
  function card(label, x) {
    const d = document.createElement("div"); d.className = "wp-f-card";
    const l = document.createElement("div"); l.className = "wp-f-l"; l.textContent = label;
    d.append(l);
    if (!x) { const n = document.createElement("div"); n.className = "muted"; n.textContent = "Nothing planned"; d.append(n); return d; }
    const n = document.createElement("div"); n.className = "wp-f-n"; n.textContent = x.name;
    const m = document.createElement("div"); m.className = "muted"; m.textContent = x.kind + " · " + fromMin(x.s) + "–" + fromMin(x.e);
    d.append(n, m);
    const row = document.createElement("div"); row.className = "mt-row";
    if (x.meet) { const a = document.createElement("button"); a.className = "btn small"; a.textContent = "Join call"; a.onclick = () => window.open(x.meet, "_blank"); row.append(a); }
    if (x.task && x.task.gid && timerTaskGid() !== x.task.gid) { const b = document.createElement("button"); b.className = "btn small primary"; b.textContent = "▶ Start timer"; b.onclick = () => startTimer(x.task.gid, x.task.name); row.append(b); }
    d.append(row); return d;
  }
  function draw() {
    if (!panel) return;
    const m = nowMin(), items = todayItems();
    const now = items.find(x => x.s <= m && m < x.e), next = items.find(x => x.s > m);
    const t = document.createElement("div"); t.className = "wp-f-card";
    const tl = document.createElement("div"); tl.className = "wp-f-l"; tl.textContent = "Timer";
    t.append(tl);
    const g = timerTaskGid();
    if (g) {
      const n = document.createElement("div"); n.className = "wp-f-n"; n.textContent = (data.ev.timer && data.ev.timer.task && data.ev.timer.task.name) || "Running";
      const c = document.createElement("div"); c.className = "wp-f-clock"; c.textContent = fmtClock(timerElapsed());
      const s = document.createElement("button"); s.className = "btn small"; s.textContent = "■ Stop"; s.onclick = () => stopTimer();
      t.append(n, c, s);
    } else { const n = document.createElement("div"); n.className = "muted"; n.textContent = "Not tracking"; t.append(n); }
    const head = document.createElement("div"); head.className = "wp-f-head";
    const h = document.createElement("strong"); h.textContent = dayLabel(nowKey()) + " · " + fromMin(m);
    const x = document.createElement("button"); x.className = "btn small"; x.textContent = "Full planner"; x.onclick = exit;
    head.append(h, x);
    panel.replaceChildren(head, t, card("Now", now), card("Next", next));
  }
  function enter() {
    if (panel) return;
    panel = document.createElement("div"); panel.className = "wp-focus"; document.body.append(panel);
    document.body.classList.add("wp-focus-on"); WP.bridge.invoke("win:compact", true);
    draw(); tick = setInterval(draw, 1000);
  }
  function exit() { clearInterval(tick); if (panel) panel.remove(); panel = null; document.body.classList.remove("wp-focus-on"); WP.bridge.invoke("win:compact", false); }
  window.WPFocus = () => (panel ? exit() : enter());
  const st = document.createElement("style");
  st.textContent = `.wp-focus{position:fixed;inset:0;z-index:5000;background:var(--bg);padding:14px;display:grid;gap:10px;align-content:start;overflow:auto}
  body.wp-focus-on{overflow:hidden} .wp-f-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .wp-f-card{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:4px}
  .wp-f-l{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)} .wp-f-n{font-weight:600;font-size:15px}
  .wp-f-clock{font:600 22px var(--font-mono);color:var(--good)}`;
  document.head.append(st);
  WP.addNavButton({ label: "Focus", title: "Small always-on-top Today view (F)", onClick: () => window.WPFocus() });
})();
