// Week Planner: the app shell. Install once; everything else (the planner screen, Asana, Everhour, Google, Slack,
// features and themes) is a module in one Modules folder that you can add, update, switch on/off or remove.
// Fully independent: no connection to Claude or any service except the ones your switched-on modules list.
"use strict";
const { app, BrowserWindow, ipcMain, safeStorage, Tray, Menu, nativeImage, shell, session, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const http = require("http");

let win = null, settingsWin = null, tray = null, normalBounds = null;
const fetchImpl = (!app.isPackaged && process.env.WP_TEST_FETCH) ? require(process.env.WP_TEST_FETCH) : fetch;   // test switch: unpackaged copy only
const TESTING = !app.isPackaged && !!process.env.WP_TEST_FETCH;

/* ---------- files ---------- */
const userDir = () => app.getPath("userData");
const dataFile = () => path.join(userDir(), "planner-data.json");
const keyFile = () => path.join(userDir(), "keys.json");
const settingsFile = () => path.join(userDir(), "settings.json");
const backupDir = () => path.join(userDir(), "Backups");
function readJSON(f, d) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } }
function writeJSON(f, o) { const tmp = f + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(o), { mode: 0o600 }); fs.renameSync(tmp, f); }
const settings = () => readJSON(settingsFile(), {});
function saveSettings(patch) { writeJSON(settingsFile(), Object.assign(settings(), patch)); }
let store = null;
const getStore = () => store || (store = readJSON(dataFile(), {}));

/* ---------- keys: encrypted with the computer's secure storage (Keychain on a Mac) ---------- */
function getKey(name) {
  const k = readJSON(keyFile(), {});
  if (!k[name]) return "";
  try { return safeStorage.decryptString(Buffer.from(k[name], "base64")); } catch (e) { return ""; }
}
function setKey(name, val) {
  const k = readJSON(keyFile(), {});
  val = String(val || "").trim();
  if (val) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error("Secure storage (the Keychain on a Mac) isn't available, so the key can't be saved.");
    k[name] = safeStorage.encryptString(val).toString("base64");
  } else delete k[name];
  writeJSON(keyFile(), k);
}

/* ---------- backups: a copy of your plan each day, last 14 kept ---------- */
function backupNow(tag) {
  if (!fs.existsSync(dataFile())) return null;
  fs.mkdirSync(backupDir(), { recursive: true });
  const name = "plan-" + new Date().toISOString().slice(0, 10) + (tag ? "-" + tag : "") + ".json";
  fs.copyFileSync(dataFile(), path.join(backupDir(), name));
  const all = fs.readdirSync(backupDir()).filter(f => /^plan-\d{4}-\d{2}-\d{2}.*\.json$/.test(f)).sort();
  for (const f of all.slice(0, Math.max(0, all.length - 14))) { try { fs.unlinkSync(path.join(backupDir(), f)); } catch (e) {} }
  return name;
}
function dailyBackup() {
  const today = new Date().toISOString().slice(0, 10);
  if (settings().lastBackup !== today && backupNow()) saveSettings({ lastBackup: today });
}

/* ---------- network ---------- */
function toolErr(message, code) { const e = new Error(message); e.code = code || "tool_error"; return e; }
async function call(url, init, allow) {
  if (!(allow || []).some(p => url.startsWith(p))) throw toolErr("Blocked: this address isn't allowed.");
  let res;
  try { res = await fetchImpl(url, Object.assign({ signal: AbortSignal.timeout(30000) }, init)); }
  catch (e) { throw toolErr("couldn't be reached (" + (e.name === "TimeoutError" ? "timed out" : "no connection") + ").", "server_unavailable"); }
  const text = await res.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  return { res, data, text };
}
function openAllowed(url) {
  let u; try { u = new URL(url); } catch (e) { return false; }
  if (u.protocol !== "https:") return false;
  const hosts = [].concat(...[...modules.values()].filter(m => m.enabled).map(m => m.manifest.openHosts || []));
  return hosts.some(h => u.hostname === h || u.hostname.endsWith("." + h));
}
function openExternal(url) { if (TESTING) { fs.appendFileSync("/tmp/wp-open.log", url + "\n"); return; } shell.openExternal(url); }

/* ---------- modules ---------- */
const modules = new Map();
const defaultModulesDir = () => path.join(userDir(), "Modules");
const modulesDir = () => settings().modulesDir || defaultModulesDir();
const bundledDir = () => path.join(__dirname, "modules");
const ID_OK = /^[a-z0-9][a-z0-9-]{1,40}$/;
const verNum = v => String(v || "0").split(".").slice(0, 3).map(n => parseInt(n, 10) || 0).reduce((a, n) => a * 1000 + n, 0);
function readManifest(dir) {
  const m = readJSON(path.join(dir, "manifest.json"), null);
  if (!m || !ID_OK.test(m.id || "") || !m.name) return null;
  for (const k of ["main", "ui", "style", "page"]) if (m[k] && (typeof m[k] !== "string" || m[k].includes("..") || path.isAbsolute(m[k]))) return null;
  m.hosts = (Array.isArray(m.hosts) ? m.hosts : []).filter(h => typeof h === "string" && /^https:\/\/[a-z0-9.-]+\//i.test(h));
  m.openHosts = (Array.isArray(m.openHosts) ? m.openHosts : []).filter(h => typeof h === "string" && /^[a-z0-9.-]+$/i.test(h));
  m.provides = (Array.isArray(m.provides) ? m.provides : []).filter(x => typeof x === "string");
  m.settings = Array.isArray(m.settings) ? m.settings.filter(x => x && /^[a-zA-Z0-9_]{1,40}$/.test(x.key || "")) : [];
  m.actions = Array.isArray(m.actions) ? m.actions.filter(x => x && /^[a-zA-Z0-9_-]{1,40}$/.test(x.id || "")) : [];
  m.googleScopes = (Array.isArray(m.googleScopes) ? m.googleScopes : []).filter(s => typeof s === "string" && /^https:\/\/www\.googleapis\.com\/auth\/[a-z.]+$/.test(s));
  return m;
}
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const a = path.join(src, e.name), b = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(a, b); else if (e.isFile()) fs.writeFileSync(b, fs.readFileSync(a));
  }
}
function syncBundled() {
  fs.mkdirSync(modulesDir(), { recursive: true });
  const removed = settings().removedModules || {};
  let names = []; try { names = fs.readdirSync(bundledDir()); } catch (e) {}
  for (const n of names) {
    const src = path.join(bundledDir(), n), m = readManifest(src); if (!m || (removed[m.id] && !m.required)) continue;
    const dst = path.join(modulesDir(), m.id), have = readManifest(dst);
    if (!have || verNum(m.version) > verNum(have.version)) { fs.rmSync(dst, { recursive: true, force: true }); copyDir(src, dst); }
  }
}
const modSettings = id => (settings().moduleSettings || {})[id] || {};
const isOn = mf => mf.required ? true : ((settings().modules || {})[mf.id] != null ? !!settings().modules[mf.id] : !!mf.defaultOn);
function makeCtx(m) {
  const sk = k => "mod:" + m.id + ":" + k;
  return {
    id: m.id,
    getSetting: k => { const v = modSettings(m.id)[k]; if (v != null) return v; const d = m.settings.find(s => s.key === k); return d && d.default != null ? d.default : undefined; },
    getSecret: k => getKey(sk(k)),
    setSecret: (k, v) => setKey(sk(k), v),
    fetch: async (url, init) => {
      if (!m.hosts.some(p => String(url).startsWith(p))) throw toolErr("Blocked: " + m.name + " may only reach " + m.hosts.join(", "));
      try { return await fetchImpl(url, Object.assign({ signal: AbortSignal.timeout(30000) }, init)); }
      catch (e) { throw toolErr("couldn't be reached (" + (e.name === "TimeoutError" ? "timed out" : "no connection") + ").", "server_unavailable"); }
    },
    openExternal: url => { if (openAllowed(url)) return openExternal(url); throw toolErr("Blocked link"); },
    error: (msg, code) => toolErr(msg, code),
    googleToken: () => googleToken(m.googleScopes),
    googleStatus: () => { const have = googleHave(), s = settings().google || {}; return { signedIn: !!getKey("google:refresh"), who: s.who || "", missing: m.googleScopes.filter(x => !have.includes(x)) }; },
    notifyChanged: () => { if (win) win.webContents.send("module:changed", m.id); }
  };
}
function loadModules() {
  for (const m of modules.values()) { try { m.impl && m.impl.stop && m.impl.stop(); } catch (e) {} }
  modules.clear();
  let names = []; try { names = fs.readdirSync(modulesDir()); } catch (e) {}
  for (const n of names) {
    const dir = path.join(modulesDir(), n), manifest = readManifest(dir);
    if (!manifest || manifest.id !== n) continue;
    const entry = { dir, manifest, enabled: isOn(manifest), impl: null, error: null };
    if (entry.enabled && manifest.main) {
      try { const file = path.join(dir, manifest.main); delete require.cache[require.resolve(file)]; const f = require(file); entry.impl = typeof f === "function" ? f(makeCtx(manifest)) : null; }
      catch (e) { entry.error = String(e.message || e); }
    }
    modules.set(manifest.id, entry);
  }
}
function migrateOldKeys() {   // version 1 kept the Asana and Everhour keys outside modules
  if (getKey("asana") && !getKey("mod:asana:token")) { setKey("mod:asana:token", getKey("asana")); setKey("asana", ""); }
  if (getKey("everhour") && !getKey("mod:everhour:apiKey")) { setKey("mod:everhour:apiKey", getKey("everhour")); setKey("everhour", ""); }
  const s = settings();
  if (s.asanaWorkspace) { const all = s.moduleSettings || {}; all.asana = Object.assign({ workspace: s.asanaWorkspace }, all.asana); saveSettings({ moduleSettings: all, asanaWorkspace: "" }); }
}
function moduleFor(server) { for (const m of modules.values()) if (m.enabled && m.impl && m.manifest.provides.includes(server)) return m; return null; }
async function moduleStatus(m) { try { return m.impl && m.impl.status ? await m.impl.status() : null; } catch (e) { return { ok: false, text: e.message }; } }
function plannerPage() {
  for (const m of modules.values()) if (m.enabled && m.manifest.page) { const f = path.join(m.dir, m.manifest.page); if (fs.existsSync(f)) return f; }
  return path.join(bundledDir(), "planner-ui", "planner.html");
}
// Install module packs: a .zip holding one or more module folders (each with manifest.json).
function installZip(file) {
  const AdmZip = require("adm-zip");
  const zip = new AdmZip(file);
  const entries = zip.getEntries();
  if (entries.length > 2000) throw new Error("That pack is too big.");
  const roots = entries.filter(e => !e.isDirectory && /(^|\/)manifest\.json$/.test(e.entryName) && e.entryName.split("/").length <= 3)
    .map(e => e.entryName.replace(/manifest\.json$/, ""));
  if (!roots.length) throw new Error("That .zip doesn't contain a Week Planner module (no manifest.json).");
  const done = [];
  for (const root of roots) {
    let m; try { m = JSON.parse(zip.readAsText(root + "manifest.json")); } catch (e) { continue; }
    if (!m || !ID_OK.test(m.id || "")) continue;
    const tmp = path.join(userDir(), ".install-" + m.id);
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    let total = 0;
    for (const e of entries) {
      if (e.isDirectory || !e.entryName.startsWith(root)) continue;
      const rel = e.entryName.slice(root.length);
      if (!rel || rel.includes("..") || path.isAbsolute(rel) || /[\\:]/.test(rel)) continue;
      const data = e.getData(); total += data.length; if (total > 50 * 1024 * 1024) throw new Error("That pack is too big.");
      const out = path.join(tmp, rel);
      if (!out.startsWith(tmp + path.sep)) continue;
      fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, data);
    }
    if (!readManifest(tmp)) { fs.rmSync(tmp, { recursive: true, force: true }); continue; }
    const dst = path.join(modulesDir(), m.id);
    fs.rmSync(dst, { recursive: true, force: true }); fs.renameSync(tmp, dst);
    const rm = settings().removedModules || {}; delete rm[m.id]; saveSettings({ removedModules: rm });
    done.push(m.name + (m.version ? " " + m.version : ""));
  }
  if (!done.length) throw new Error("No valid modules in that .zip.");
  return done;
}

/* ---------- Google sign-in, shared by the Google modules ---------- */
const G_AUTH = "https://accounts.google.com/o/oauth2/v2/auth", G_TOKEN = "https://oauth2.googleapis.com/token", G_ALLOW = ["https://oauth2.googleapis.com/"];
const b64url = buf => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let gAccess = null, gExp = 0, gPending = null;
function googleClient() { const s = settings().google || {}, secret = getKey("google:clientSecret"); return /\.apps\.googleusercontent\.com$/.test(s.clientId || "") && secret ? { id: s.clientId, secret } : null; }
const googleWanted = () => [...new Set(["openid", "email"].concat(...[...modules.values()].filter(x => x.enabled).map(x => x.manifest.googleScopes || [])))];
const googleHave = () => (settings().google || {}).scopes || [];
const gPost = params => call(G_TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString() }, G_ALLOW);
async function googleToken(need) {
  const c = googleClient();
  if (!c) throw toolErr("needs Google set up first: Settings → Google account.");
  if (!getKey("google:refresh")) throw toolErr("isn't signed in: Settings → Google account → Sign in with Google.", "needs_reauth");
  if ((need || []).some(s => !googleHave().includes(s))) throw toolErr("needs permission you haven't given yet: Settings → Google account → Sign in with Google again.", "needs_reauth");
  if (gAccess && Date.now() < gExp - 60000) return gAccess;
  const { res, data } = await gPost({ client_id: c.id, client_secret: c.secret, refresh_token: getKey("google:refresh"), grant_type: "refresh_token" });
  const d = data || {};
  if (!res.ok) { if (d.error === "invalid_grant") { setKey("google:refresh", ""); throw toolErr("sign-in expired. Settings → Google account → Sign in with Google.", "needs_reauth"); } throw toolErr("Google sign-in failed: " + (d.error_description || d.error || res.status)); }
  gAccess = d.access_token; gExp = Date.now() + (Number(d.expires_in) || 3000) * 1000;
  return gAccess;
}
async function googleSignIn() {
  const c = googleClient(); if (!c) throw new Error("Import your Google client file (or paste the Client ID and secret) first.");
  if (gPending) { try { gPending.close(); } catch (e) {} gPending = null; }
  const verifier = b64url(crypto.randomBytes(48)), challenge = b64url(crypto.createHash("sha256").update(verifier).digest()), state = b64url(crypto.randomBytes(16));
  const scopes = googleWanted();
  const got = await new Promise((resolve, reject) => {
    let port = 0;
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, "http://127.0.0.1");
      if (u.pathname !== "/") { res.writeHead(404); res.end(); return; }
      const ok = u.searchParams.get("state") === state && u.searchParams.get("code");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><meta charset="utf-8"><title>Week Planner</title><body style="font:16px -apple-system,Segoe UI,sans-serif;padding:40px">${ok ? "You're signed in to Week Planner with Google. You can close this tab." : "Sign-in didn't finish. Close this tab and try again from Week Planner."}</body>`);
      srv.close(); gPending = null;
      if (ok) resolve({ code: u.searchParams.get("code"), redirect: `http://127.0.0.1:${port}` });
      else reject(new Error(u.searchParams.get("error") ? "Google said: " + u.searchParams.get("error") : "Sign-in didn't finish."));
    });
    srv.listen(0, "127.0.0.1", () => {
      port = srv.address().port;
      openExternal(G_AUTH + "?" + new URLSearchParams({ client_id: c.id, redirect_uri: `http://127.0.0.1:${port}`, response_type: "code", scope: scopes.join(" "),
        access_type: "offline", prompt: "consent", include_granted_scopes: "true", code_challenge: challenge, code_challenge_method: "S256", state }).toString());
    });
    gPending = srv;
    setTimeout(() => { if (srv.listening) { srv.close(); gPending = null; reject(new Error("Sign-in timed out after 5 minutes.")); } }, 300000);
  });
  const { res, data } = await gPost({ client_id: c.id, client_secret: c.secret, code: got.code, code_verifier: verifier, redirect_uri: got.redirect, grant_type: "authorization_code" });
  const d = data || {};
  if (!res.ok || !d.refresh_token) throw new Error("Google didn't finish the sign-in: " + (d.error_description || d.error || "no refresh token"));
  setKey("google:refresh", d.refresh_token); gAccess = d.access_token; gExp = Date.now() + (Number(d.expires_in) || 3000) * 1000;
  let who = ""; try { who = JSON.parse(Buffer.from(String(d.id_token || "").split(".")[1] || "", "base64").toString("utf8")).email || ""; } catch (e) {}
  saveSettings({ google: Object.assign({}, settings().google, { scopes: String(d.scope || scopes.join(" ")).split(/\s+/).filter(Boolean), who }) });
  if (win) win.reload();
  return { who };
}

// File/folder picker. (Test copy only: the path comes from a test file, because native pickers can't be clicked in tests.)
async function pick(opts) {
  if (TESTING) { const p = (readJSON("/tmp/wp-pick.json", {}) || {}).path; return p ? [p] : null; }
  const r = await dialog.showOpenDialog(settingsWin || win, opts);
  return r.canceled || !r.filePaths[0] ? null : r.filePaths;
}

/* ---------- IPC: planner window ---------- */
ipcMain.handle("tool", async (e, server, name, args) => {
  try {
    const m = moduleFor(server);
    if (m && m.impl.tools && typeof m.impl.tools[name] === "function") return { ok: true, payload: await m.impl.tools[name](args || {}) };
    throw toolErr(server + " isn't switched on. Turn its module on in Settings → Modules.");
  } catch (err) { return { ok: false, error: { code: err.code || "tool_error", message: String(err.message || err) } }; }
});
ipcMain.handle("db:get", (e, p) => { const v = getStore()[String(p)]; return v === undefined ? null : v; });
ipcMain.handle("db:set", (e, p, v) => { getStore()[String(p)] = v; writeJSON(dataFile(), store); return true; });
ipcMain.handle("win:show", () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } return true; });
ipcMain.handle("win:compact", (e, on) => {   // the Today focus view: a small window that stays on top
  if (!win) return false;
  if (on) { if (!normalBounds) normalBounds = win.getBounds(); win.setMinimumSize(300, 360); win.setBounds({ width: 380, height: 560 }); win.setAlwaysOnTop(true, "floating"); }
  else { win.setAlwaysOnTop(false); win.setMinimumSize(700, 500); if (normalBounds) win.setBounds(normalBounds); normalBounds = null; }
  return true;
});
ipcMain.handle("file:save", async (e, name, content, kind) => {
  const r = await dialog.showSaveDialog(win, { title: "Save", defaultPath: String(name || "export.csv").replace(/[\\/:*?"<>|]/g, "-"), filters: kind === "csv" ? [{ name: "CSV (opens in Excel)", extensions: ["csv"] }] : [] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, String(content)); return { ok: true, file: path.basename(r.filePath) };
});
ipcMain.handle("settings:open", () => { openSettings(); return true; });
ipcMain.handle("dock:badge", (e, b) => { if (app.dock) app.dock.setBadge(String(b || "").slice(0, 4)); return true; });
ipcMain.handle("tray:set", (e, spec) => {
  try {
    let img = spec && typeof spec.icon === "string" && spec.icon.startsWith("data:image/") ? nativeImage.createFromDataURL(spec.icon) : nativeImage.createEmpty();
    if (!img.isEmpty()) { img = img.resize({ height: 18 }); img.setTemplateImage(true); }
    if (!tray) tray = new Tray(img); else tray.setImage(img);
    if (process.platform === "darwin") tray.setTitle(String(spec.title || "").slice(0, 40));
    tray.setToolTip(String(spec.toolTip || "Week Planner").slice(0, 100));
    const items = (spec.items || []).slice(0, 20).map(it => it.type === "separator" ? { type: "separator" }
      : { label: String(it.label || "").slice(0, 80), enabled: it.enabled !== false, click: () => win && win.webContents.send("tray:click", String(it.id)) });
    items.push({ type: "separator" }, { label: "Settings…", click: openSettings }, { label: "Quit Week Planner", role: "quit" });
    tray.setContextMenu(Menu.buildFromTemplate(items));
  } catch (err) {}
  return true;
});
ipcMain.handle("modules:active", async () => {
  const out = { servers: [], ui: [], styles: [] };
  for (const m of modules.values()) {
    if (!m.enabled) continue;
    if (m.impl) out.servers.push(...m.manifest.provides);
    const st = {}; for (const s of m.manifest.settings) if (s.type !== "secret") st[s.key] = modSettings(m.manifest.id)[s.key] != null ? modSettings(m.manifest.id)[s.key] : s.default;
    if (m.manifest.ui) { try { out.ui.push({ id: m.manifest.id, code: fs.readFileSync(path.join(m.dir, m.manifest.ui), "utf8"), settings: st }); } catch (e) {} }
    if (m.manifest.style) { try { out.styles.push({ id: m.manifest.id, css: fs.readFileSync(path.join(m.dir, m.manifest.style), "utf8") }); } catch (e) {} }
  }
  return out;
});

/* ---------- IPC: Settings window ---------- */
ipcMain.handle("modules:list", async () => {
  let names = []; try { names = fs.readdirSync(modulesDir()).filter(n => !n.startsWith(".")).sort(); } catch (e) {}
  if (names.join("|") !== [...modules.keys()].sort().join("|")) loadModules();
  const order = { core: 0, connector: 1, feature: 2, theme: 3 };
  const out = [];
  for (const m of modules.values()) {
    const mf = m.manifest, ms = modSettings(mf.id);
    out.push({ id: mf.id, name: mf.name, version: mf.version || "", description: mf.description || "", kind: mf.type || "feature", required: !!mf.required,
      enabled: m.enabled, error: m.error, status: m.enabled ? await moduleStatus(m) : null, help: mf.help || "",
      settings: mf.settings.map(s => ({ key: s.key, label: s.label || s.key, type: s.type || "text", help: s.help || "", options: Array.isArray(s.options) ? s.options : undefined,
        value: s.type === "secret" ? "" : (ms[s.key] != null ? ms[s.key] : (s.default != null ? s.default : "")), isSet: s.type === "secret" ? !!getKey("mod:" + mf.id + ":" + s.key) : ms[s.key] != null })),
      actions: m.enabled ? mf.actions.map(a => ({ id: a.id, label: a.label || a.id })) : [] });
  }
  return out.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || a.name.localeCompare(b.name));
});
ipcMain.handle("modules:toggle", async (e, id, on) => { const cur = settings().modules || {}; cur[String(id)] = !!on; saveSettings({ modules: cur }); loadModules(); if (win) win.reload(); return true; });
ipcMain.handle("modules:setting", async (e, id, key, val) => {
  const m = modules.get(String(id)); if (!m) return false;
  const def = m.manifest.settings.find(s => s.key === key); if (!def) return false;
  if (def.type === "secret") setKey("mod:" + id + ":" + key, String(val || ""));
  else { const all = settings().moduleSettings || {}; all[id] = Object.assign({}, all[id], { [key]: String(val == null ? "" : val).slice(0, 2000) }); saveSettings({ moduleSettings: all }); }
  return true;
});
ipcMain.handle("modules:saved", async () => { loadModules(); if (win) win.reload(); return true; });
ipcMain.handle("modules:action", async (e, id, action) => {
  const m = modules.get(String(id));
  if (!m || !m.enabled || !m.impl || !m.impl.actions || typeof m.impl.actions[action] !== "function") return { ok: false, error: "Not available" };
  try { const r = await m.impl.actions[action](); return { ok: true, text: r && r.text }; } catch (err) { return { ok: false, error: String(err.message || err) }; }
});
ipcMain.handle("modules:install-zip", async () => {
  const p = await pick({ title: "Choose a module pack (.zip)", properties: ["openFile"], filters: [{ name: "Module pack", extensions: ["zip"] }] });
  if (!p) return { ok: false };
  try { const names = installZip(p[0]); loadModules(); if (win) win.reload(); return { ok: true, names }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
});
ipcMain.handle("modules:install-folder", async () => {
  const p = await pick({ title: "Choose a module folder (it contains manifest.json)", properties: ["openDirectory"] });
  if (!p) return { ok: false };
  const r = { filePaths: p };
  const m = readManifest(r.filePaths[0]);
  if (!m) return { ok: false, error: "That folder isn't a Week Planner module (no valid manifest.json)." };
  const dst = path.join(modulesDir(), m.id); fs.rmSync(dst, { recursive: true, force: true }); copyDir(r.filePaths[0], dst);
  const rm = settings().removedModules || {}; delete rm[m.id]; saveSettings({ removedModules: rm });
  loadModules(); if (win) win.reload(); return { ok: true, names: [m.name] };
});
ipcMain.handle("modules:remove", async (e, id) => {
  const m = modules.get(String(id)); if (!m || m.manifest.required) return { ok: false, error: "This module can't be removed." };
  fs.rmSync(m.dir, { recursive: true, force: true });
  const rm = settings().removedModules || {}; rm[m.manifest.id] = true; saveSettings({ removedModules: rm });
  loadModules(); if (win) win.reload(); return { ok: true };
});
ipcMain.handle("modules:where", async () => ({ dir: modulesDir(), isDefault: !settings().modulesDir }));
ipcMain.handle("modules:open-folder", async () => { fs.mkdirSync(modulesDir(), { recursive: true }); shell.openPath(modulesDir()); return true; });
ipcMain.handle("modules:move", async (e, toDefault) => {
  let target = defaultModulesDir();
  if (!toDefault) {
    const p = await pick({ title: "Choose where to keep your modules", properties: ["openDirectory", "createDirectory"] });
    if (!p) return { ok: false };
    target = p[0];
  }
  const from = modulesDir();
  if (path.resolve(target) === path.resolve(from)) return { ok: true, dir: target };
  fs.mkdirSync(target, { recursive: true });
  try { for (const n of fs.readdirSync(from)) { const src = path.join(from, n); if (readManifest(src) && !fs.existsSync(path.join(target, n))) copyDir(src, path.join(target, n)); } } catch (err) {}
  saveSettings({ modulesDir: toDefault ? "" : target });
  syncBundled(); loadModules(); if (win) win.reload();
  return { ok: true, dir: target };
});
ipcMain.handle("general:status", async () => {
  let login = false; try { login = app.getLoginItemSettings().openAtLogin; } catch (e) {}
  let backups = []; try { backups = fs.readdirSync(backupDir()).filter(f => f.endsWith(".json")).sort().reverse(); } catch (e) {}
  return { login, backups: backups.slice(0, 14), dataFile: dataFile(), keychain: safeStorage.isEncryptionAvailable() };
});
ipcMain.handle("general:login", async (e, on) => { try { app.setLoginItemSettings({ openAtLogin: !!on }); } catch (err) {} return true; });
ipcMain.handle("backup:now", async () => ({ ok: true, name: backupNow("manual") }));
ipcMain.handle("backup:folder", async () => { fs.mkdirSync(backupDir(), { recursive: true }); shell.openPath(backupDir()); return true; });
ipcMain.handle("backup:restore", async (e, name) => {
  if (!/^plan-[\w.-]+\.json$/.test(String(name))) return { ok: false, error: "Not a backup." };
  const f = path.join(backupDir(), name); const j = readJSON(f, null);
  if (!j || typeof j !== "object") return { ok: false, error: "That backup can't be read." };
  backupNow("before-restore"); store = j; writeJSON(dataFile(), store); if (win) win.reload();
  return { ok: true };
});
ipcMain.handle("plan:export", async () => {
  const r = await dialog.showSaveDialog(settingsWin || win, { title: "Export your plan", defaultPath: "Week Planner plan.json", filters: [{ name: "Week Planner plan", extensions: ["json"] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, JSON.stringify({ weekPlannerExport: 1, exportedAt: new Date().toISOString(), data: getStore() }, null, 1));
  return { ok: true, file: path.basename(r.filePath) };
});
ipcMain.handle("plan:import", async () => {
  const r = await dialog.showOpenDialog(settingsWin || win, { title: "Import a plan", properties: ["openFile"], filters: [{ name: "Week Planner plan", extensions: ["json"] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  let j; try { j = JSON.parse(fs.readFileSync(r.filePaths[0], "utf8")); } catch (e) { return { ok: false, error: "That file isn't a Week Planner export." }; }
  if (!j || j.weekPlannerExport !== 1 || typeof j.data !== "object" || Array.isArray(j.data)) return { ok: false, error: "That file isn't a Week Planner export." };
  backupNow("before-import"); store = j.data; writeJSON(dataFile(), store); if (win) win.reload();
  return { ok: true };
});
ipcMain.handle("google:status", async () => {
  const s = settings().google || {}, want = googleWanted(), have = googleHave();
  return { client: !!googleClient(), clientId: s.clientId || "", signedIn: !!getKey("google:refresh"), who: s.who || "", missing: want.filter(x => !["openid", "email"].includes(x) && !have.includes(x)).length > 0 };
});
ipcMain.handle("google:set", async (e, id, secret) => {
  id = String(id || "").trim();
  if (id && !/\.apps\.googleusercontent\.com$/.test(id)) return { ok: false, error: "That Client ID doesn't look right (it ends in .apps.googleusercontent.com)." };
  if (id) saveSettings({ google: Object.assign({}, settings().google, { clientId: id }) });
  if (secret) setKey("google:clientSecret", secret);
  return { ok: true };
});
ipcMain.handle("google:import", async () => {
  const r = await dialog.showOpenDialog(settingsWin || win, { title: "Choose the Google client file (client_secret….json)", properties: ["openFile"], filters: [{ name: "Google client file", extensions: ["json"] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  let j; try { j = JSON.parse(fs.readFileSync(r.filePaths[0], "utf8")); } catch (e) { return { ok: false, error: "That isn't a Google client file." }; }
  const c = j.installed || j.web;
  if (!c || !/\.apps\.googleusercontent\.com$/.test(c.client_id || "") || !c.client_secret) return { ok: false, error: "That isn't a Google client file (download it from Google Cloud → Clients, for a Desktop app)." };
  saveSettings({ google: Object.assign({}, settings().google, { clientId: c.client_id }) }); setKey("google:clientSecret", c.client_secret);
  return { ok: true };
});
ipcMain.handle("google:signin", async () => { try { const r = await googleSignIn(); return { ok: true, who: r.who }; } catch (e) { return { ok: false, error: String(e.message || e) }; } });
ipcMain.handle("google:signout", async () => {
  const rt = getKey("google:refresh");
  if (rt) { try { await call("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(rt), { method: "POST" }, G_ALLOW); } catch (e) {} }
  setKey("google:refresh", ""); gAccess = null; saveSettings({ google: Object.assign({}, settings().google, { scopes: [], who: "" }) });
  if (win) win.reload(); return { ok: true };
});
ipcMain.handle("settings:done", () => { if (settingsWin) settingsWin.close(); return true; });

/* ---------- windows ---------- */
function lockDown(wc) {
  wc.setWindowOpenHandler(({ url }) => { if (openAllowed(url)) openExternal(url); return { action: "deny" }; });
  wc.on("will-navigate", (ev, url) => { if (!url.startsWith("file://")) { ev.preventDefault(); if (openAllowed(url)) openExternal(url); } });
}
const webPrefs = () => ({ preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false });
function openSettings() {
  if (settingsWin) { settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({ width: 620, height: 760, title: "Week Planner Settings", parent: win || undefined, webPreferences: webPrefs() });
  lockDown(settingsWin.webContents);
  settingsWin.loadFile(path.join(__dirname, "settings.html"));
  settingsWin.on("closed", () => { settingsWin = null; if (win) win.reload(); });
}
function createWindow() {
  win = new BrowserWindow({ width: 1440, height: 940, minWidth: 700, minHeight: 500, title: "Week Planner", webPreferences: webPrefs() });
  lockDown(win.webContents);
  win.loadFile(plannerPage());
  win.on("closed", () => { win = null; });
  const asana = modules.get("asana");
  if (!asana || !asana.enabled || !getKey("mod:asana:token")) win.webContents.once("did-finish-load", openSettings);
}

app.whenReady().then(() => {
  if (process.platform === "linux" && TESTING && safeStorage.setUsePlainTextEncryption) safeStorage.setUsePlainTextEncryption(true);   // test copy only
  if (process.platform === "win32") app.setAppUserModelId("za.co.woww.weekplanner");
  try { migrateOldKeys(); } catch (e) {}
  try { syncBundled(); } catch (e) {}
  loadModules();
  try { dailyBackup(); } catch (e) {}
  setInterval(() => { try { dailyBackup(); } catch (e) {} }, 3600000);
  // The windows only load local files; every web request from them is refused. Only notifications may be shown.
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|devtools|data|blob):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === "notifications"));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === "notifications");
  const isMac = process.platform === "darwin";
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(isMac ? [{ label: "Week Planner", submenu: [{ role: "about" }, { type: "separator" }, { label: "Settings…", accelerator: "Cmd+,", click: openSettings }, { type: "separator" }, { role: "hide" }, { role: "hideOthers" }, { type: "separator" }, { role: "quit" }] }]
      : [{ label: "File", submenu: [{ label: "Settings…", accelerator: "Ctrl+,", click: openSettings }, { type: "separator" }, { role: "quit" }] }]),
    { label: "Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    { label: "View", submenu: [{ label: "Reload", accelerator: "CmdOrCtrl+R", click: () => win && win.reload() }, { role: "togglefullscreen" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }] },
    { role: "windowMenu" }
  ]));
  createWindow();
  app.on("activate", () => { if (!win) createWindow(); else win.show(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
