// Window position: remembers where the planner window was (screen, place, size, full screen) and reopens it there.
// If that screen isn't connected any more (e.g. the iPad isn't attached), the window opens on the main screen instead.
"use strict";
const { app, BrowserWindow, screen } = require("electron");
const fs = require("fs"), path = require("path");
module.exports = function () {
  const file = path.join(app.getPath("userData"), "window.json");
  const load = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return null; } };
  const isPlanner = w => !w.isDestroyed() && !w.getParentWindow() && /^Week Planner$/.test(w.getTitle());
  function onScreen(b) {
    return b && screen.getAllDisplays().some(d => {
      const a = d.workArea, ix = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), iy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      return ix >= 160 && iy >= 120;
    });
  }
  const tracked = new WeakSet();
  function track(w, restore) {
    if (tracked.has(w)) return; tracked.add(w);
    const s = load();
    if (restore && s && onScreen(s.bounds)) {
      w.setBounds(s.bounds);
      if (s.maximized) w.maximize();
      if (s.fullscreen) w.once("ready-to-show", () => w.setFullScreen(true));
    }
    let t = null;
    const save = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (w.isDestroyed() || w.isMinimized() || w.isAlwaysOnTop()) return;   // the small Focus view isn't remembered
        const full = w.isMaximized() || w.isFullScreen();
        const prev = load() || {};
        const st = { bounds: full ? (prev.bounds || w.getNormalBounds()) : w.getBounds(), maximized: w.isMaximized(), fullscreen: w.isFullScreen() };
        try { fs.writeFileSync(file, JSON.stringify(st)); } catch (e) {}
      }, 400);
    };
    for (const ev of ["moved", "resized", "maximize", "unmaximize", "enter-full-screen", "leave-full-screen"]) w.on(ev, save);
    w.on("close", () => { clearTimeout(t); if (!w.isAlwaysOnTop() && !w.isMinimized()) { const full = w.isMaximized() || w.isFullScreen(); const prev = load() || {};
      try { fs.writeFileSync(file, JSON.stringify({ bounds: full ? (prev.bounds || w.getNormalBounds()) : w.getBounds(), maximized: w.isMaximized(), fullscreen: w.isFullScreen() })); } catch (e) {} } });
  }
  const created = (e, w) => setImmediate(() => { if (isPlanner(w)) track(w, true); });
  app.on("browser-window-created", created);
  for (const w of BrowserWindow.getAllWindows()) if (isPlanner(w)) track(w, false);   // already open (module just switched on)
  return { tools: {}, stop() { app.removeListener("browser-window-created", created); } };
};
