// Everhour module: your API key, direct to Everhour's API. Requests are queued (4 at a time) and task totals
// are remembered for 10 minutes so Everhour isn't flooded.
"use strict";
module.exports = function (ctx) {
  const API = "https://api.everhour.com";
  let active = 0; const queue = [];
  const slot = () => new Promise(r => { if (active < 4) { active++; r(); } else queue.push(r); });
  const free = () => { const n = queue.shift(); if (n) n(); else active--; };
  async function once(method, p, body) {
    const key = ctx.getSecret("apiKey");
    if (!key) throw ctx.error("needs your API key: Settings → Modules → Everhour.");
    const res = await ctx.fetch(API + p, { method, headers: { "X-Api-Key": key, "Content-Type": "application/json", Accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const t = await res.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (res.status === 401 || res.status === 403) throw ctx.error("rejected the API key. Check it in Settings → Modules → Everhour.", "needs_reauth");
    if (!res.ok) { const e = ctx.error("HTTP " + res.status + ": " + ((j && typeof j === "object" && (j.message || j.error)) || String(t).slice(0, 200))); e.status = res.status; throw e; }
    return j;
  }
  async function ev(method, p, body, retried) {
    await slot(); let r, err;
    try { r = await once(method, p, body); } catch (e) { err = e; }
    free();
    if (err && err.status === 429 && !retried) { await new Promise(x => setTimeout(x, 2500)); return ev(method, p, body, true); }
    if (err) throw err; return r;
  }
  const validTask = t => typeof t === "string" && /^[a-z]{2}:[A-Za-z0-9_.:-]{1,80}$/.test(t);
  const validDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d + "T00:00:00Z"));
  let me = null;
  async function user() { if (me) return me; const u = await ev("GET", "/users/me"); me = u && u.id; if (!me) throw ctx.error("didn't return your user id."); return me; }
  const slimTimer = t => (!t || typeof t !== "object") ? { status: "stopped" } : { status: t.status || (t.task ? "active" : "stopped"), duration: t.duration, today: t.today, startedAt: t.startedAt, userDate: t.userDate, comment: t.comment, task: t.task ? { id: t.task.id, name: t.task.name, url: t.task.url } : undefined };
  const slimTask = t => (!t || typeof t !== "object") ? t : { id: t.id, name: t.name, url: t.url, status: t.status, completed: t.completed, completedAt: t.completedAt, projects: t.projects, time: t.time ? { total: t.time.total, users: t.time.users } : { total: 0 }, estimate: t.estimate };
  async function myTime(from, to) {
    const id = await user();
    const list = await ev("GET", `/users/${encodeURIComponent(id)}/time?from=${from}&to=${to}&limit=5000`);
    return (Array.isArray(list) ? list : []).map(r => ({ id: r.id, date: r.date, time: r.time, comment: r.comment || undefined, createdAt: r.createdAt || undefined, updatedAt: r.updatedAt || undefined,
      history: Array.isArray(r.history) ? r.history.slice(0, 50).map(x => ({ action: x.action, time: x.time, previousTime: x.previousTime, createdAt: x.createdAt })) : undefined,
      task: r.task ? { id: r.task.id, name: r.task.name, projects: r.task.projects, status: r.task.status, completed: r.task.completed, completedAt: r.task.completedAt } : null }));
  }
  const cache = globalThis.__wpEverhourCache || (globalThis.__wpEverhourCache = new Map()); // survives module reloads (Settings changes)
  async function setDay(task, date, seconds) {
    const id = await user();
    await ev("POST", "/time", { task, date, user: id, time: seconds });
    cache.delete(task);
  }
  return {
    tools: {
      async everhour_get_current_timer() { return slimTimer(await ev("GET", "/timers/current")); },
      async everhour_start_timer(args) {
        if (args.add_seconds != null) {       // add time to a day
          if (!validTask(args.task) || !validDate(args.date)) throw ctx.error("bad task or date");
          const secs = Math.round(Number(args.add_seconds));
          if (!(secs >= 60 && secs <= 86400)) throw ctx.error("time must be between 1 minute and 24 hours");
          const existing = (await myTime(args.date, args.date)).filter(r => r.task && r.task.id === args.task).reduce((a, r) => a + (Number(r.time) || 0), 0);
          await setDay(args.task, args.date, existing + secs);
          return { added: secs, total: existing + secs };
        }
        if (!validTask(args.task)) throw ctx.error("task must look like 'as:<asana task id>'");
        cache.delete(args.task);
        return slimTimer(await ev("POST", "/timers", { task: args.task }));
      },
      async everhour_stop_timer() {
        cache.clear();
        try { return slimTimer(await ev("DELETE", "/timers/current")); } catch (e) { if (e.status === 404) return { status: "stopped" }; throw e; }
      },
      // Correct a day's total for a task (the "Edit time" module uses this).
      async everhour_set_time(args) {
        if (!validTask(args.task) || !validDate(args.date)) throw ctx.error("bad task or date");
        const secs = Math.round(Number(args.seconds));
        if (!(secs >= 60 && secs <= 86400)) throw ctx.error("time must be between 1 minute and 24 hours");
        await setDay(args.task, args.date, secs);
        return { task: args.task, date: args.date, total: secs };
      },
      // Time tracked per column (section) of a board: everyone's time on the tasks in each column.
      async everhour_section_time(args) {
        if (!/^\d{1,30}$/.test(String(args.project || ""))) throw ctx.error("bad board id");
        const key = "sec:" + args.project, hit = cache.get(key);
        if (hit && Date.now() - hit.at < 10 * 60000) return hit.v;
        const pid = encodeURIComponent("as:" + args.project);
        const secs = await ev("GET", `/projects/${pid}/sections`);
        const tasks = [];
        for (let page = 1; page <= 20; page++) {
          const list = await ev("GET", `/projects/${pid}/tasks?page=${page}&limit=250&excludeClosed=false`);
          if (!Array.isArray(list) || !list.length) break;
          tasks.push(...list); if (list.length < 250) break;
        }
        const out = (Array.isArray(secs) ? secs : []).map(x => ({ id: String(x.id), name: x.name || "", seconds: 0, tasks: 0 }));
        const byId = new Map(out.map(x => [x.id, x]));
        let total = 0;
        for (const t of tasks) {
          const sec = Number(t.time && t.time.total) || 0; total += sec;
          const x = byId.get(String(t.section)); if (x) { x.seconds += sec; x.tasks++; }
        }
        const v = { project: String(args.project), total, sections: out };
        cache.set(key, { at: Date.now(), v });
        return v;
      },
      // Projects with their Everhour budget (used by the Block-of-hours watch module).
      async everhour_list_projects() {
        const list = await ev("GET", "/projects?limit=1000");
        return { projects: (Array.isArray(list) ? list : []).map(p => ({ id: p.id, name: p.name, status: p.status,
          budget: p.budget && p.budget.type === "time" ? { seconds: Number(p.budget.budget) || 0, used: Number(p.budget.progress) || 0, period: p.budget.period || "general", from: p.budget.appliedFrom || null } : null })) };
      },
      // Everyone's time on a project between two dates (needs permission to see the team's time in Everhour).
      async everhour_project_time(args) {
        if (typeof args.project !== "string" || !/^[a-z]{2}:[A-Za-z0-9_.:-]{1,80}$/.test(args.project) || !validDate(args.from) || !validDate(args.to)) throw ctx.error("bad project or dates");
        const list = await ev("GET", `/projects/${encodeURIComponent(args.project)}/time?from=${args.from}&to=${args.to}&limit=10000`);
        const rows = Array.isArray(list) ? list : [];
        return { project: args.project, from: args.from, to: args.to, seconds: rows.reduce((a, r) => a + (Number(r.time) || 0), 0), records: rows.length };
      },
      async everhour_get_task(args) {
        if (args.entries_from != null || args.entries_to != null) {
          if (!validDate(args.entries_from) || !validDate(args.entries_to)) throw ctx.error("bad dates");
          return { from: args.entries_from, to: args.entries_to, entries: await myTime(args.entries_from, args.entries_to) };
        }
        if (!validTask(args.task)) throw ctx.error("task must look like 'as:<asana task id>'");
        const hit = cache.get(args.task); if (hit && Date.now() - hit.at < 600000) return hit.v;
        let v; try { v = slimTask(await ev("GET", "/tasks/" + encodeURIComponent(args.task))); } catch (e) { if (e.status === 404) v = { id: args.task, time: { total: 0 } }; else throw e; }
        cache.set(args.task, { at: Date.now(), v }); return v;
      }
    },
    actions: { async test() { const u = await ev("GET", "/users/me"); me = u && u.id; return { text: "Connected as " + (u.name || u.email || "you") + "." }; } },
    async status() { return ctx.getSecret("apiKey") ? { ok: true, text: "API key saved" } : { ok: false, text: "Add your API key." }; }
  };
};
