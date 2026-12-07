// Global hotkeys: registered with the computer, so they work from any app. The task switcher is a small
// window of its own, so the planner stays where it is.
"use strict";
const { globalShortcut, BrowserWindow, app, screen } = require("electron");
module.exports = function (ctx) {
  const planner = () => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /planner\.html/.test(w.webContents.getURL()));
  let cameFromOtherApp = false;
  const fire = name => { cameFromOtherApp = !BrowserWindow.getFocusedWindow(); const w = planner(); if (w) w.webContents.send("tray:click", "evt:hotkey:" + name); };
  const reg = {}, keys = { toggle: String(ctx.getSetting("toggleKey") || "").trim(), switch: String(ctx.getSetting("switchKey") || "").trim() };
  for (const [name, acc] of Object.entries(keys)) {
    if (!acc) { reg[name] = "off"; continue; }
    try { reg[name] = globalShortcut.register(acc, () => fire(name)) ? "ok" : "taken"; } catch (e) { reg[name] = "invalid"; }
  }
  const pretty = acc => process.platform === "darwin" ? acc.replace(/Control\+/g, "⌃").replace(/Alt\+|Option\+/g, "⌥").replace(/Shift\+/g, "⇧").replace(/(Command|Cmd|CommandOrControl|CmdOrCtrl)\+/g, "⌘") : acc.replace(/Control/g, "Ctrl");
  let palette = null;
  const PAGE = `<!doctype html><meta charset="utf-8"><title>Switch task</title><style>
  :root{color-scheme:light dark;--bg:#fff;--fg:#1c1c1e;--mut:#6b6b70;--sel:#e8f0fe;--line:#ddd}
  @media(prefers-color-scheme:dark){:root{--bg:#232326;--fg:#f2f2f5;--mut:#9a9aa2;--sel:#33415c;--line:#3a3a3e}}
  html,body{margin:0;height:100%;background:var(--bg);color:var(--fg);font:14px -apple-system,system-ui,"Segoe UI",sans-serif;overflow:hidden}
  body{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:10px;box-sizing:border-box}
  input{margin:10px;padding:9px 11px;font:inherit;border:1px solid var(--line);border-radius:7px;background:transparent;color:inherit;outline:none}
  ul{list-style:none;margin:0;padding:0 6px 8px;overflow:auto;flex:1} li{padding:7px 10px;border-radius:6px;cursor:default;display:flex;gap:8px}
  li.on{background:var(--sel)} li span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} li small{color:var(--mut);white-space:nowrap}
  .hint{color:var(--mut);font-size:11px;padding:0 14px 8px}</style>
  <input id=q placeholder="Start the timer on…" autofocus><ul id=l></ul><div class=hint>↑↓ choose · Enter start · Esc close</div>
  <script>let all=[],shown=[],sel=0;const q=document.getElementById("q"),l=document.getElementById("l");
  function draw(){const t=q.value.trim().toLowerCase();shown=all.filter(x=>!t||(x.label+" "+(x.note||"")).toLowerCase().includes(t)).slice(0,60);sel=Math.min(sel,Math.max(0,shown.length-1));
  l.replaceChildren(...shown.map((x,i)=>{const li=document.createElement("li");if(i===sel)li.className="on";const s=document.createElement("span");s.textContent=x.label;const n=document.createElement("small");n.textContent=x.note||"";li.append(s,n);li.onmousemove=()=>{if(sel!==i){sel=i;draw();}};li.onclick=()=>pick(x.id);return li;}));
  const on=l.children[sel];if(on)on.scrollIntoView({block:"nearest"});}
  function pick(id){document.title="pick:"+(id||"");}
  q.oninput=()=>{sel=0;draw();};
  addEventListener("keydown",e=>{if(e.key==="ArrowDown"){sel=Math.min(sel+1,shown.length-1);draw();e.preventDefault();}else if(e.key==="ArrowUp"){sel=Math.max(sel-1,0);draw();e.preventDefault();}
  else if(e.key==="Enter"){if(shown[sel])pick(shown[sel].id);}else if(e.key==="Escape")pick("");});
  window.init=items=>{all=items;draw();q.focus();};</script>`;
  function showPalette(items) {
    if (palette && !palette.isDestroyed()) palette.destroy();
    return new Promise(resolve => {
      const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
      const opts = { width: 480, height: 400, x: Math.round(d.x + (d.width - 480) / 2), y: Math.round(d.y + d.height * 0.18), frame: false, resizable: false, show: false,
        alwaysOnTop: true, skipTaskbar: true, fullscreenable: false, minimizable: false, maximizable: false, transparent: false,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false } };
      if (process.platform === "darwin") opts.type = "panel";
      const w = palette = new BrowserWindow(opts);
      let done = false;
      const finish = id => {
        if (done) return; done = true; resolve({ id: id || null });
        if (!w.isDestroyed()) w.destroy();
        if (process.platform === "darwin" && cameFromOtherApp) app.hide();   // back to the app you were in
      };
      w.webContents.on("page-title-updated", (e, t) => { if (t.startsWith("pick:")) finish(t.slice(5)); });
      w.webContents.on("will-navigate", e => e.preventDefault());
      w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      w.on("blur", () => finish(null)); w.on("closed", () => finish(null));
      w.webContents.once("did-finish-load", async () => {
        try { await w.webContents.executeJavaScript("init(" + JSON.stringify(items) + ")"); } catch (e) {}
        w.setAlwaysOnTop(true, "screen-saver"); w.show(); w.focus();
      });
      w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(PAGE));
    });
  }
  return {
    tools: {
      async show_palette(args) {
        const items = (Array.isArray(args.items) ? args.items : []).slice(0, 500).map(x => ({ id: String(x.id || "").slice(0, 60), label: String(x.label || "").slice(0, 160), note: String(x.note || "").slice(0, 60) }));
        return showPalette(items);
      },
      async keys() { return { toggle: keys.toggle, switch: keys.switch, reg }; }
    },
    async status() {
      const bad = Object.entries(reg).filter(([, v]) => v === "taken" || v === "invalid");
      if (bad.length) return { ok: false, text: bad.map(([n, v]) => (n === "toggle" ? "Start/stop" : "Switch task") + " key " + (v === "taken" ? "is already used by another app" : "isn't valid") + ": " + keys[n]).join(" · ") + ". Choose another and Save." };
      return { ok: true, text: [reg.toggle === "ok" ? pretty(keys.toggle) + " start/stop" : "", reg.switch === "ok" ? pretty(keys.switch) + " switch task" : ""].filter(Boolean).join(" · ") || "No keys set." };
    },
    stop() { for (const acc of Object.values(keys)) { try { if (acc && globalShortcut.isRegistered(acc)) globalShortcut.unregister(acc); } catch (e) {} } if (palette && !palette.isDestroyed()) palette.destroy(); }
  };
};
