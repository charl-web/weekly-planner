// Offline queue. When Everhour or Asana can't be reached, timer starts/stops and completions are saved (also across
// restarts) and the planner carries on as if they worked. When the connection is back they're sent in order:
// time that ran while offline is added to the right task and day, and a timer that kept running on Everhour's side
// after you stopped or switched is trimmed back.
(() => {
  const store = WP.store("offline-queue");
  let q = [], local = null, trimDone = false, offline = false, replaying = false, probe = null;
  const save = () => store.set({ q, local, trimDone });
  const isNet = e => !!e && (e.code === "server_unavailable" || /couldn't be reached|no connection|timed out/i.test(e.message || ""));
  const timerOps = () => q.filter(x => x.op !== "complete");
  const queueable = (s, t, i) => (s === S_EV && ((t === "everhour_start_timer" && i.add_seconds == null) || t === "everhour_stop_timer"))
    || (s === S_ASANA && t === "update_tasks" && Array.isArray(i.tasks) && i.tasks.length > 0 && i.tasks.every(x => x && x.completed === true && Object.keys(x).length === 2));
  function snapshot() {   // what was running when the connection dropped
    const t = data.ev.timer;
    return t && t.task ? { status: "active", task: { id: t.task.id, name: t.task.name }, startedAt: Date.now() - timerElapsed() * 1000 } : { status: "stopped" };
  }
  const timerPayload = () => !local || local.status !== "active" ? { status: "stopped" }
    : { status: "active", duration: Math.max(0, Math.round((Date.now() - local.startedAt) / 1000)), task: local.task };
  function enqueue(s, t, i) {
    if (!local) local = snapshot();
    const at = Date.now();
    if (t === "everhour_start_timer") {
      const name = (data.ev.timer && data.ev.timer.task && data.ev.timer.task.id === i.task && data.ev.timer.task.name) || (allItems().find(x => "as:" + x.gid === i.task) || {}).name || "Task";
      q.push({ op: "start", task: i.task, name, at, date: nowKey() });
      local = { status: "active", task: { id: i.task, name }, startedAt: at };
      save(); paint(); return { status: "active", duration: 0, task: local.task };
    }
    if (t === "everhour_stop_timer") { q.push({ op: "stop", at }); local = { status: "stopped" }; save(); paint(); return { status: "stopped" }; }
    q.push({ op: "complete", tasks: i.tasks.map(x => x.task), at }); save(); paint();
    return { tasks: i.tasks.map(x => ({ gid: x.task, completed: true })), failed: [] };
  }
  function goOffline() {
    if (!offline) { offline = true; if (!local) local = snapshot(); toast("You're offline. Timer and completions are saved and sent when you're back online.", 6000); }
    paint();
    if (!probe) probe = setInterval(check, 20000);
  }
  async function check() {
    if (replaying) return;
    try { await WP.rawRun(S_EV, "everhour_get_current_timer", {}); } catch (e) { if (isNet(e)) return; }
    await replay();
  }
  async function trim(task, excessSec) {   // take back time the Everhour timer counted after you'd stopped it
    if (!(excessSec >= 60)) return;
    const day = nowKey();
    const r = await WP.rawRun(S_EV, "everhour_get_task", { entries_from: day, entries_to: day });
    const total = ((r && r.entries) || []).filter(e => e.task && e.task.id === task).reduce((a, e) => a + (Number(e.time) || 0), 0);
    if (total > 60) await WP.rawRun(S_EV, "everhour_set_time", { task, date: day, seconds: Math.max(60, Math.round(total - excessSec)) });
  }
  async function replay() {
    if (replaying) return; replaying = true;
    const n = q.length, sent = [];
    try {
      if (!trimDone && timerOps().length) {
        const cur = await WP.rawRun(S_EV, "everhour_get_current_timer", {});
        const first = timerOps()[0];
        if (cur && cur.status === "active" && cur.task && cur.task.id) {
          await WP.rawRun(S_EV, "everhour_stop_timer", {});
          await trim(cur.task.id, (Date.now() - first.at) / 1000);
        }
        trimDone = true; save();
      }
      while (q.length) {
        const op = q[0];
        if (op.op === "start") {
          const nextT = q.slice(1).find(x => x.op !== "complete");
          if (nextT) { const secs = Math.round((nextT.at - op.at) / 1000); if (secs >= 60) await WP.rawRun(S_EV, "everhour_start_timer", { task: op.task, date: op.date, add_seconds: Math.min(secs, 86400) }); }
          else {
            await WP.rawRun(S_EV, "everhour_start_timer", { task: op.task });
            const secs = Math.round((Date.now() - op.at) / 1000);
            if (secs >= 60) await WP.rawRun(S_EV, "everhour_start_timer", { task: op.task, date: op.date, add_seconds: Math.min(secs, 86400) });
          }
        } else if (op.op === "complete") {
          await WP.rawRun(S_ASANA, "update_tasks", { tasks: op.tasks.map(t => ({ task: t, completed: true })) });
          sent.push(...op.tasks.map(t => "as:" + t));
        }
        q.shift(); save();
      }
      offline = false; local = null; trimDone = false; save();
      clearInterval(probe); probe = null;
      if (n) toast("Back online. Sent " + n + " saved change" + (n === 1 ? "" : "s") + " to Everhour and Asana.", 6000);
      if (mcp) { await mcp.invalidate(S_EV).catch(() => {}); await mcp.invalidate(S_ASANA).catch(() => {}); }
      setTimeout(() => { for (const k of sent) pendingDone.delete(k); renderAll(); }, 4000);
    } catch (e) {
      if (isNet(e)) goOffline();
      else { toast("Couldn't send a saved change: " + (e.message || e) + ". It's kept; I'll try again shortly.", 8000); if (!probe) probe = setInterval(check, 60000); }
    } finally { replaying = false; paint(); }
  }
  WP.wrapRun(async (next, s, t, i) => {
    i = i || {};
    if (s === S_EV && t === "everhour_get_current_timer" && (offline || timerOps().length) && local) {
      if (!offline && !replaying) setTimeout(replay, 0);
      return timerPayload();
    }
    const canQueue = queueable(s, t, i);
    if (canQueue && (offline || q.length)) return enqueue(s, t, i);   // keep the order once something is waiting
    try { return await next(s, t, i); }
    catch (e) { if (isNet(e) && (s === S_EV || s === S_ASANA)) { goOffline(); if (canQueue) return enqueue(s, t, i); } throw e; }
  });
  let pill = null;
  function paint() {
    if (!pill) { pill = document.createElement("div"); pill.className = "wp-offline"; pill.setAttribute("role", "status"); pill.onclick = () => check(); pill.title = "Click to try sending now"; document.body.append(pill); }
    pill.hidden = !(offline || q.length);
    pill.textContent = (offline ? "Offline" : "Sending…") + (q.length ? " · " + q.length + " change" + (q.length === 1 ? "" : "s") + " saved" : "");
  }
  // Tasks completed while offline stay hidden from the list until Asana has them (the list can't refresh while offline).
  const hiddenKeys = () => q.filter(x => x.op === "complete").flatMap(x => x.tasks.map(t => "as:" + t));
  WP.onRender(() => {
    let added = false;
    for (const k of hiddenKeys()) if (!pendingDone.has(k)) { pendingDone.add(k); added = true; }
    if (added) setTimeout(renderAll, 0);
  });
  window.addEventListener("online", () => setTimeout(check, 1500));
  const st = document.createElement("style");
  st.textContent = `.wp-offline{position:fixed;left:12px;bottom:12px;z-index:4000;background:#d49a00;color:#1b1400;font:600 12px var(--font-sans,system-ui);padding:6px 11px;border-radius:999px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2)}.wp-offline[hidden]{display:none}`;
  document.head.append(st);
  window.WPOffline = { get q() { return q; }, get offline() { return offline; }, check, replay };
  store.get().then(v => { if (v && Array.isArray(v.q) && v.q.length) { q = v.q; local = v.local || null; trimDone = !!v.trimDone; offline = true; paint(); probe = setInterval(check, 20000); setTimeout(check, 3000); } });
})();
