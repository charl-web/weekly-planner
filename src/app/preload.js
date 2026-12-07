// Gives the planner and Settings windows a small, fixed set of things they may ask the app to do.
"use strict";
const { contextBridge, ipcRenderer } = require("electron");
const ALLOWED = new Set(["tool", "db:get", "db:set", "win:show", "win:compact", "file:save", "settings:open", "dock:badge", "tray:set",
  "modules:active", "modules:list", "modules:toggle", "modules:setting", "modules:saved", "modules:action", "modules:install-zip", "modules:install-folder",
  "modules:remove", "modules:where", "modules:open-folder", "modules:move", "general:status", "general:login", "backup:now", "backup:folder", "backup:restore",
  "plan:export", "plan:import", "google:status", "google:set", "google:import", "google:signin", "google:signout", "settings:done"]);
contextBridge.exposeInMainWorld("plannerBridge", {
  invoke: (ch, ...args) => ALLOWED.has(ch) ? ipcRenderer.invoke(ch, ...args) : Promise.reject(new Error("not allowed")),
  onTrayClick: cb => { ipcRenderer.on("tray:click", (e, id) => cb(String(id))); },
  onModuleChanged: cb => { ipcRenderer.on("module:changed", (e, id) => cb(String(id))); }
});
