// Keyboard shortcuts (ignored while you're typing in a box).
(() => {
  const nowMin = () => toMin(new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }));
  function plannedNow() {
    const today = nowKey(), m = nowMin(), byKey = new Map(allItems().map(i => [i.key, i]));
    for (const [key, p] of Object.entries(state.plan)) {
      if (p.day !== today || !p.time) continue;
      const s = toMin(p.time), it = byKey.get(key); if (!it) continue;
      if (m >= s && m < s + durOf(it)) return it.type === "asana" ? it : (typeof emailTaskOf === "function" ? emailTaskOf(it) : null);
    }
    return null;
  }
  const HELP = [["N", "New Asana task"], ["M", "New meeting (needs Google Calendar)"], ["T", "Start the timer on what's planned now, or stop it"], ["/", "Search the task list"],
    ["← →", "Previous / next days"], [".", "Back to today"], ["1 2 3 5", "Days to show"], ["R", "Refresh"], ["F", "Today focus view (needs the Focus module)"], ["?", "This list"]];
  function help() {
    const t = document.createElement("table"); t.style.cssText = "border-collapse:collapse;width:100%";
    for (const [k, d] of HELP) { const tr = t.insertRow(); const a = tr.insertCell(), b = tr.insertCell(); a.innerHTML = ""; const kb = document.createElement("kbd"); kb.textContent = k; a.append(kb); a.style.cssText = "padding:4px 10px 4px 0;white-space:nowrap"; b.textContent = d; }
    WP.modal("Keyboard shortcuts", t, [{ label: "Close", primary: true, onClick: c => c() }]);
  }
  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    if (document.querySelector(".wp-modal-ov, #overlay:not([hidden]), #meetOv:not([hidden])") && e.key !== "?") return;
    const k = e.key;
    const done = () => e.preventDefault();
    if (k === "n" || k === "N") { done(); openMeet(quickPre(), "task"); }
    else if ((k === "m" || k === "M") && !window.NO_CALENDAR) { done(); openMeet(quickPre(), "meet"); }
    else if (k === "t" || k === "T") { done(); if (timerTaskGid()) stopTimer(); else { const it = plannedNow(); if (it && it.gid) startTimer(it.gid, it.name); else toast("Nothing planned right now. Start a timer from a task."); } }
    else if (k === "/") { done(); const s = document.querySelector('input[type="search"], #q, .filters input[type="text"]'); if (s) s.focus(); }
    else if (k === "ArrowLeft") { done(); setView(null, viewOff - DAYS.length); }
    else if (k === "ArrowRight") { done(); setView(null, viewOff + DAYS.length); }
    else if (k === ".") { done(); setView(null, 0); }
    else if (["1", "2", "3", "5"].includes(k)) { done(); setView(Number(k), null); }
    else if (k === "r" || k === "R") { done(); refreshEverything("shortcut"); }
    else if ((k === "f" || k === "F") && window.WPFocus) { done(); window.WPFocus(); }
    else if (k === "?") { done(); help(); }
  });
  WP.addNavButton({ label: "⌨", title: "Keyboard shortcuts (?)", onClick: help });
})();
