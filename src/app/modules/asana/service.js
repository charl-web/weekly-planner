// Asana module: your personal access token, direct to Asana's API. Nothing else.
"use strict";
module.exports = function (ctx) {
  const API = "https://app.asana.com/api/1.0";
  let wsCache = null;
  async function asana(method, p, body) {
    const tok = ctx.getSecret("token");
    if (!tok) throw ctx.error("needs your personal access token: Settings → Modules → Asana.");
    const res = await ctx.fetch(API + p, { method, headers: { Authorization: "Bearer " + tok, Accept: "application/json", "Content-Type": "application/json" }, body: body ? JSON.stringify({ data: body }) : undefined });
    const t = await res.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (res.status === 401) throw ctx.error("rejected the token. Check it in Settings → Modules → Asana.", "needs_reauth");
    if (!res.ok) throw ctx.error((j && j.errors && j.errors[0] && j.errors[0].message) || ("HTTP " + res.status));
    return j;
  }
  async function me() { const r = await asana("GET", "/users/me?opt_fields=name,email,workspaces.name"); return r.data; }
  async function workspace() {
    const w = String(ctx.getSetting("workspace") || "").trim();
    if (/^\d{1,30}$/.test(w)) return w;
    if (wsCache) return wsCache;
    const m = await me(); if (!m.workspaces || !m.workspaces.length) throw ctx.error("your account has no workspace.");
    return (wsCache = m.workspaces[0].gid);
  }
  return {
    tools: {
      async search_tasks(args) {
        const ws = await workspace(), fields = args.opt_fields || "name,due_on,completed,permalink_url,projects.gid,projects.name";
        const out = []; let offset = null;
        for (let page = 0; page < 3; page++) {
          const q = new URLSearchParams({ assignee: "me", workspace: ws, completed_since: "now", limit: "100", opt_fields: fields });
          if (offset) q.set("offset", offset);
          const r = await asana("GET", "/tasks?" + q.toString());
          out.push(...(r.data || [])); offset = r.next_page && r.next_page.offset; if (!offset) break;
        }
        const open = out.filter(t => !t.completed).sort((a, b) => (a.due_on || "9999").localeCompare(b.due_on || "9999"));
        return { data: open.slice(0, Number(args.limit) || 100) };
      },
      async update_tasks(args) {
        const succeeded = [], failed = [];
        for (const t of args.tasks || []) {
          if (!/^\d{1,30}$/.test(String(t.task))) { failed.push({ task: t.task, error: "bad task id" }); continue; }
          const body = {}; if (typeof t.completed === "boolean") body.completed = t.completed;
          if (typeof t.name === "string" && t.name.trim()) body.name = t.name.slice(0, 500);
          if (typeof t.notes === "string") body.notes = t.notes.slice(0, 5000);
          if (t.due_on === null || /^\d{4}-\d{2}-\d{2}$/.test(t.due_on || "")) body.due_on = t.due_on;
          if (!Object.keys(body).length) { failed.push({ task: t.task, error: "nothing to change" }); continue; }
          try { const r = await asana("PUT", "/tasks/" + t.task, body); succeeded.push({ gid: r.data.gid, completed: r.data.completed }); }
          catch (e) { failed.push({ task: t.task, error: e.message }); }
        }
        if (!succeeded.length && failed.length) throw ctx.error(failed[0].error);
        return { succeeded, failed };
      },
      async create_tasks(args) {
        const succeeded = [], failed = [];
        for (const t of args.tasks || []) {
          const body = { name: String(t.name || "").slice(0, 500), assignee: "me" };
          if (t.project_id && /^\d{1,30}$/.test(String(t.project_id))) body.projects = [String(t.project_id)]; else body.workspace = await workspace();
          if (t.notes) body.notes = String(t.notes).slice(0, 5000);
          if (/^\d{4}-\d{2}-\d{2}$/.test(t.due_on || "")) body.due_on = t.due_on;
          try { const r = await asana("POST", "/tasks?opt_fields=name,permalink_url,projects.name", body); succeeded.push({ gid: r.data.gid, name: r.data.name, project: ((r.data.projects || [])[0] || {}).name || "", url: r.data.permalink_url || "" }); }
          catch (e) { failed.push({ name: t.name, error: e.message }); }
        }
        return { succeeded, failed };
      },
      // Moves a task to Asana's trash (it can be restored there for 30 days). Only used when you click Delete.
      async delete_task(args) {
        if (!/^\d{1,30}$/.test(String(args.task))) throw ctx.error("bad task id");
        await asana("DELETE", "/tasks/" + args.task);
        return { deleted: String(args.task) };
      },
      async project_info(args) {
        const m = /(?:project\/|\/0\/)(\d{5,30})/.exec(String(args.link || "")) || /^(\d{5,30})$/.exec(String(args.link || "").trim());
        if (!m) throw ctx.error("That doesn't look like an Asana board link or ID.");
        const r = await asana("GET", "/projects/" + m[1] + "?opt_fields=name,archived");
        return { gid: m[1], name: r.data.name, archived: !!r.data.archived };
      }
    },
    actions: {
      async test() { const m = await me(); return { text: "Connected as " + (m.name || m.email || "you") + ". Workspaces: " + (m.workspaces || []).map(w => w.name + " (" + w.gid + ")").join(", ") }; }
    },
    async status() { return ctx.getSecret("token") ? { ok: true, text: "Token saved" } : { ok: false, text: "Add your personal access token." }; }
  };
};
