// Updates: compares this copy with latest.json in the GitHub repository and installs newer app builds or modules.
// Only the app folder and the Modules folder are replaced. Settings, keys, sign-ins, plan and backups live in the
// app's data folder and are never touched.
"use strict";
const { app, shell } = require("electron");
const fs = require("fs"), path = require("path"), os = require("os"), { execFile, spawn } = require("child_process");
const AdmZip = require(path.join(app.getAppPath(), "node_modules", "adm-zip"));   // the copy bundled with the app
const verNum = v => String(v || "0").split(".").slice(0, 3).map(n => parseInt(n, 10) || 0).reduce((a, n) => a * 1000 + n, 0);
const ID_OK = /^[a-z0-9][a-z0-9-]{1,40}$/;
const TESTING = !app.isPackaged && !!process.env.WP_TEST_FETCH;
const doFetch = TESTING ? require(process.env.WP_TEST_FETCH) : fetch;   // test switch: unpackaged copy only
const GH = /^https:\/\/(github\.com|raw\.githubusercontent\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)\//;
module.exports = function (ctx) {
  const repo = String(ctx.getSetting("repo") || "").trim();
  const modulesDir = path.dirname(__dirname);
  const platformKey = process.platform + "-" + process.arch;     // darwin-arm64, darwin-x64, win32-x64
  let last = null, busy = false;
  const repoOk = () => /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repo);
  async function get(url, binary) {
    if (!GH.test(url)) throw ctx.error("Blocked: updates only come from GitHub.");
    let res;
    try { res = await doFetch(url, { signal: AbortSignal.timeout(binary ? 600000 : 20000), headers: { "User-Agent": "WeekPlanner" } }); }
    catch (e) { throw ctx.error("GitHub couldn't be reached (" + (e.name === "TimeoutError" ? "timed out" : "no connection") + ").", "server_unavailable"); }
    if (!GH.test(res.url)) throw ctx.error("Blocked: the download moved away from GitHub.");
    if (!res.ok) throw ctx.error("GitHub answered " + res.status + (res.status === 404 ? " (nothing published there yet)" : "") + ".");
    return binary ? Buffer.from(await res.arrayBuffer()) : res.json();
  }
  function installed() {
    const out = {};
    for (const d of fs.readdirSync(modulesDir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      try { const m = JSON.parse(fs.readFileSync(path.join(modulesDir, d.name, "manifest.json"), "utf8")); if (m.id) out[m.id] = m.version || "0"; } catch (e) {}
    }
    return out;
  }
  function removed() { try { return JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "settings.json"), "utf8")).removedModules || {}; } catch (e) { return {}; } }
  async function check() {
    if (!repoOk()) throw ctx.error("Set the GitHub repository (owner/name) in this module's options.");
    const L = await get(`https://raw.githubusercontent.com/${repo}/main/latest.json?t=${Date.now()}`);
    const have = installed(), gone = removed();
    const appNew = L.app && verNum(L.app.version) > verNum(app.getVersion()) && L.app.files && L.app.files[platformKey] ? L.app : null;
    const mods = Object.entries((L.modules && L.modules.list) || {}).filter(([id, v]) => ID_OK.test(id) && !gone[id] && verNum(v) > verNum(have[id] || "0"))
      .map(([id, v]) => ({ id, version: v, from: have[id] || null }));
    last = { at: Date.now(), current: app.getVersion(), latest: L.app ? L.app.version : null, notes: (appNew && appNew.notes) || (L.modules && L.modules.notes) || "",
      app: appNew ? { version: appNew.version } : null, modules: appNew ? [] : mods, page: `https://github.com/${repo}/releases/latest`, L };
    return last;
  }
  // Modules: unpack the pack, keep only the modules that need updating, swap their folders.
  async function updateModules(L, ids) {
    const buf = await get(L.modules.pack, true);
    const zip = new AdmZip(buf), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wp-mods-"));
    for (const e of zip.getEntries()) {
      const p = path.resolve(tmp, e.entryName);
      if (!p.startsWith(tmp + path.sep)) throw ctx.error("The module pack has a bad file path.");
    }
    zip.extractAllTo(tmp, true);
    const found = {};
    (function walk(d, depth) {
      if (depth > 3) return;
      for (const x of fs.readdirSync(d, { withFileTypes: true })) {
        if (!x.isDirectory()) continue;
        const dir = path.join(d, x.name), mf = path.join(dir, "manifest.json");
        if (fs.existsSync(mf)) { try { const m = JSON.parse(fs.readFileSync(mf, "utf8")); if (ID_OK.test(m.id)) found[m.id] = dir; } catch (e) {} }
        else walk(dir, depth + 1);
      }
    })(tmp, 0);
    const done = [];
    const have = installed();
    for (const id of ids) {
      if (!found[id]) continue;
      let v = "0"; try { v = JSON.parse(fs.readFileSync(path.join(found[id], "manifest.json"), "utf8")).version; } catch (e) {}
      if (have[id] && verNum(v) <= verNum(have[id])) continue;   // the pack doesn't have a newer copy yet
      const dest = path.join(modulesDir, id), old = dest + ".old-" + Date.now();
      if (fs.existsSync(dest)) fs.renameSync(dest, old);
      try { fs.cpSync(found[id], dest, { recursive: true }); fs.rmSync(old, { recursive: true, force: true }); done.push(id); }
      catch (e) { fs.rmSync(dest, { recursive: true, force: true }); if (fs.existsSync(old)) fs.renameSync(old, dest); throw e; }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    return done;
  }
  // App: download this computer's build, then a small script swaps it in after the app quits and opens the new one.
  async function updateApp(L) {
    const url = L.app.files[platformKey];
    const buf = await get(url, true);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wp-app-")), zipFile = path.join(tmp, "app.zip");
    fs.writeFileSync(zipFile, buf);
    const out = path.join(tmp, "new");
    if (process.platform === "darwin") {
      const bundle = path.resolve(process.execPath, "../../..");
      if (!bundle.endsWith(".app")) throw ctx.error("Couldn't find the app to replace.");
      fs.accessSync(path.dirname(bundle), fs.constants.W_OK);
      await new Promise((ok, no) => execFile("/usr/bin/ditto", ["-x", "-k", zipFile, out], e => e ? no(e) : ok()));   // keeps the app's internal links
      const found = fs.readdirSync(out, { recursive: true }).map(String).find(p => p.endsWith(".app") && p.split(path.sep).filter(s => s.endsWith(".app")).length === 1);
      if (!found) throw ctx.error("The download doesn't contain the app.");
      const fresh = path.join(out, found), script = path.join(tmp, "swap.sh"), q = s => "'" + s.replace(/'/g, "'\\''") + "'";
      fs.writeFileSync(script, `#!/bin/bash
while kill -0 ${process.pid} 2>/dev/null; do sleep 0.5; done
NEW=${q(fresh)}; OLD=${q(bundle)}
/usr/bin/xattr -cr "$NEW"
if ! /usr/bin/codesign --force --deep --sign - "$NEW" >/dev/null 2>&1; then /usr/bin/open "$OLD"; exit 1; fi
rm -rf "$OLD.previous"
if mv "$OLD" "$OLD.previous" && /usr/bin/ditto "$NEW" "$OLD"; then rm -rf "$OLD.previous"; else rm -rf "$OLD"; mv "$OLD.previous" "$OLD"; fi
/usr/bin/open "$OLD"
rm -rf ${q(tmp)}
`, { mode: 0o755 });
      spawn("/bin/bash", [script], { detached: true, stdio: "ignore" }).unref();
    } else if (process.platform === "win32") {
      const dir = path.dirname(process.execPath), exe = path.basename(process.execPath);
      new AdmZip(zipFile).extractAllTo(out, true);
      const sub = fs.readdirSync(out).map(n => path.join(out, n)).find(p => fs.existsSync(path.join(p, exe))) || (fs.existsSync(path.join(out, exe)) ? out : null);
      if (!sub) throw ctx.error("The download doesn't contain the app.");
      const script = path.join(tmp, "swap.cmd");
      fs.writeFileSync(script, `@echo off\r
:wait\r
tasklist /FI "PID eq ${process.pid}" 2>nul | find "${process.pid}" >nul && (timeout /t 1 /nobreak >nul & goto wait)\r
robocopy "${sub}" "${dir}" /MIR /R:5 /W:1 /NFL /NDL /NJH /NJS /NP >nul\r
start "" "${path.join(dir, exe)}"\r
`);
      spawn(process.env.ComSpec || "cmd.exe", ["/c", script], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    } else throw ctx.error("Automatic app updates work on Mac and Windows.");
    setTimeout(() => app.quit(), 300);
    return { restarting: true };
  }
  return {
    tools: {
      async check() { const r = await check(); return Object.assign({}, r, { L: undefined }); },
      async last() { return last ? Object.assign({}, last, { L: undefined }) : null; },
      async auto() { return { when: ctx.getSetting("when") || "start" }; },
      async apply() {
        if (busy) throw ctx.error("An update is already running.");
        busy = true;
        try {
          const r = await check();
          if (r.app) return await updateApp(r.L);
          if (!r.modules.length) return { upToDate: true };
          const done = await updateModules(r.L, r.modules.map(m => m.id));
          if (!TESTING) setTimeout(() => { app.relaunch(); app.quit(); }, 300);
          return { modules: done, restarting: true };
        } finally { busy = false; }
      },
      // What's new: the release page for a new app version, the changelog for module updates.
      async open_page(args) {
        if (repoOk()) shell.openExternal(args && args.kind === "app" ? `https://github.com/${repo}/releases/latest` : `https://github.com/${repo}/blob/main/CHANGELOG.md`);
        return { ok: true };
      }
    },
    actions: {
      async update() {   // the same as Update now in the planner, for when the bar isn't showing
        if (busy) throw ctx.error("An update is already running.");
        busy = true;
        try {
          const r = await check();
          if (r.app) { await updateApp(r.L); return { text: "Downloading Week Planner " + r.app.version + ". The app closes and reopens by itself when it's ready." }; }
          if (!r.modules.length) return { text: "Already up to date (Week Planner " + r.current + ")." };
          const done = await updateModules(r.L, r.modules.map(x => x.id));
          if (!TESTING) setTimeout(() => { app.relaunch(); app.quit(); }, 1500);
          return { text: "Updated " + done.join(", ") + ". Restarting…" };
        } finally { busy = false; }
      },
      async check() {
        const r = await check();
        if (r.app) return { ok: true, text: "Week Planner " + r.app.version + " is available (you have " + r.current + "). Click Update now (here, or in the planner)." };
        if (r.modules.length) return { ok: true, text: r.modules.length + " module update" + (r.modules.length === 1 ? "" : "s") + " available: " + r.modules.map(m => m.id + " " + m.version).join(", ") + ". Click Update now (here, or in the planner)." };
        return { ok: true, text: "Up to date (Week Planner " + r.current + ")." };
      }
    },
    async status() { return { ok: repoOk(), text: repoOk() ? "Updates from github.com/" + repo + (last ? (last.app || last.modules.length ? " · update available" : " · up to date") : "") : "Set the GitHub repository." }; }
  };
};
