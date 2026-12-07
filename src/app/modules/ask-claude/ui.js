// Ask Claude: builds a prompt from your plan, lets you edit it, then opens it in Claude. Nothing happens until you click.
(() => {
  const call = (t, i) => WP.rawRun ? WP.rawRun("ask-claude", t, i || {})
    : WP.bridge.invoke("tool", "ask-claude", t, i || {}).then(r => { if (!r || !r.ok) throw new Error((r && r.error && r.error.message) || "failed"); return r.payload; });
  const hm = m => Math.floor(m / 60) + ":" + String(Math.round(m % 60)).padStart(2, "0");
  const byKey = () => new Map(allItems().map(i => [i.key, i]));
  function dayLines(k) {
    const items = byKey(), out = [];
    for (const e of data.cal.items.concat(WP.extraEvents())) {
      if (e.day !== k || e.rsvp === "declined") continue;
      const lk = linkKeyOf(e), t = lk && items.get(lk);
      out.push({ s: e.allDay ? -1 : toMin(e.start), text: (e.allDay ? "All day" : e.start + "–" + fromMin(toMin(e.start) + Math.round(e.hours * 60))) + "  " + (e.block ? "Block" : "Meeting") + ": " + e.name + (t ? " (time goes on: " + t.name + ")" : "") });
    }
    for (const [key, p] of Object.entries(state.plan)) {
      if (p.day !== k) continue; const it = items.get(key); if (!it) continue;
      out.push({ s: p.time ? toMin(p.time) : 9999, text: (p.time ? p.time + "–" + fromMin(toMin(p.time) + durOf(it)) : "Unscheduled, " + hm(durOf(it))) + "  Task: " + it.name + (it.project ? " [" + it.project + "]" : "") + " · " + catOf(it) + (it.link ? " · " + it.link : "") });
    }
    return out.sort((a, b) => a.s - b.s).map(x => "- " + x.text);
  }
  function openTasks(limit) {
    const today = nowKey();
    return data.asana.items.filter(t => t.due && t.due <= addDays(today, 7)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, limit)
      .map(t => "- " + t.name + (t.project ? " [" + t.project + "]" : "") + " · due " + (t.due < today ? t.due + " (overdue)" : t.due) + " · " + t.link);
  }
  const PROMPTS = {
    day: { label: "Plan my day", build: () => { const k = nowKey(); return [
      "Help me plan my day (" + dayLabel(k) + "). It's now " + new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) + ".",
      "", "What's on my planner today:", ...(dayLines(k).length ? dayLines(k) : ["- Nothing planned yet"]),
      "", "Asana tasks due this week or overdue:", ...(openTasks(25).length ? openTasks(25) : ["- None"]),
      "", "Suggest a realistic order for the day with times, flag anything that won't fit, and tell me what to move to another day."].join("\n"); } },
    week: { label: "Plan my week", build: () => { const k = nowKey(), lines = [];
      for (let i = 0; i < 5; i++) { const d = addDays(k, i), l = dayLines(d); lines.push("", dayLabel(d) + ":", ...(l.length ? l : ["- Nothing planned"])); }
      return ["Help me plan my week. Here's what's on my planner:", ...lines, "", "Asana tasks due soon:", ...(openTasks(40).length ? openTasks(40) : ["- None"]),
        "", "Suggest how to spread the work across the week, and point out days that are overbooked."].join("\n"); } },
    task: { label: "Work on a task", needsTask: true, build: t => [
      "I want to work on this Asana task: " + t.name, t.project ? "Board: " + t.project : "", t.due ? "Due: " + t.due : "", "Link: " + t.link, "",
      "Read the task (and its comments) and help me get it done: break it into steps and start on the first one."].filter((l, i, a) => l || a[i - 1]).join("\n") },
    time: { label: "Review my time", build: async () => {
      const k = nowKey(); let tracked = ["- Couldn't load Everhour time"];
      try {
        const r = await mcp.callTool(S_EV, "everhour_get_task", { entries_from: k, entries_to: k });
        const per = new Map(); for (const e of (r.payload && r.payload.entries) || []) if (e.task && e.date === k) per.set(e.task.name || e.task.id, (per.get(e.task.name || e.task.id) || 0) + (Number(e.time) || 0) / 60);
        tracked = per.size ? [...per].sort((a, b) => b[1] - a[1]).map(([n, m]) => "- " + n + ": " + hm(m)) : ["- Nothing tracked yet"];
      } catch (e) {}
      return ["Help me review how my time went today (" + dayLabel(k) + ").", "", "My plan:", ...(dayLines(k).length ? dayLines(k) : ["- Nothing planned"]),
        "", "What I tracked in Everhour today:", ...tracked, "", "Where did the day go compared to the plan, and what should I change tomorrow?"].join("\n"); } },
    own: { label: "My own question", build: () => "" }
  };
  function open(presetTask) {
    const box = document.createElement("div"); box.style.cssText = "display:grid;gap:10px;width:min(92vw,620px)";
    const sel = document.createElement("select"); for (const [k, p] of Object.entries(PROMPTS)) sel.append(new Option(p.label, k));
    const task = document.createElement("select"); task.hidden = true;
    for (const t of data.asana.items.slice().sort((a, b) => a.name.localeCompare(b.name))) task.append(new Option(t.name + (t.project ? " · " + t.project : ""), t.gid));
    const extra = document.createElement("input"); extra.type = "text"; extra.placeholder = "Anything to add? (optional)";
    const text = document.createElement("textarea"); text.rows = 14; text.style.cssText = "width:100%;font:12px/1.45 var(--font-mono, ui-monospace, monospace);resize:vertical";
    const note = document.createElement("p"); note.className = "muted small"; note.textContent = "This is exactly what Claude will see. Nothing is sent until you press send in Claude.";
    let seq = 0;
    const build = async () => {
      const p = PROMPTS[sel.value], my = ++seq; task.hidden = !p.needsTask;
      const t = data.asana.items.find(x => x.gid === task.value);
      let s = await Promise.resolve(p.needsTask ? (t ? p.build(t) : "") : p.build());
      if (my !== seq) return;
      if (extra.value.trim()) s += (s ? "\n\n" : "") + extra.value.trim();
      text.value = s;
    };
    sel.onchange = build; task.onchange = build; extra.oninput = build;
    if (presetTask) { sel.value = "task"; task.value = presetTask; }
    box.append(sel, task, extra, text, note); build();
    WP.modal("Ask Claude", box, [{ label: "Cancel", onClick: c => c() }, { label: "Open in Claude", primary: true, onClick: async c => {
      const v = text.value.trim(); if (!v) { toast("Type a question first."); return; }
      if (v.length > 14000) toast("That's long; Claude takes about the first 14,000 characters.", 6000);
      c(); try { const r = await call("open", { text: v }); toast(r.opened === "app" ? "Opened in the Claude app. Check it and press send." : "Opened claude.ai in your browser. Check it and press send.", 6000); }
      catch (e) { toast("Couldn't open Claude: " + (e.message || e), 8000); }
    } }]);
  }
  window.WPAskClaude = open;
  WP.addNavButton({ label: "Ask Claude", title: "Open Claude with a prompt about your plan (only when you click)", onClick: () => open() });
})();
