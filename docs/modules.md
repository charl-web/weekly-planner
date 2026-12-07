# How modules work

Week Planner is a small app (the "shell") plus modules. The shell only shows windows, stores your settings and keys, and blocks the internet except for what modules ask for. Everything you see and use is a module.

## Managing modules
**Settings → Modules** lists them in four groups: **Core**, **Connections**, **Features** and **Themes**.
- **Switch** on or off; **Options** for settings; **Remove** to delete one.
- **Install pack (.zip)…** installs one module or many from a zip. **Install from folder…** installs an unzipped module folder.
- Installing a newer version replaces the old one and keeps its settings and keys.

## Where they're kept
By default in the app's data folder (`~/Library/Application Support/Week Planner/Modules` on a Mac, `%APPDATA%\Week Planner\Modules` on Windows). **Change location…** moves them anywhere you like, e.g. a Dropbox or OneDrive folder so all your computers share them; **Use default location** moves them back; **Open folder** shows them.

## Making a module
A module is a folder with a `manifest.json`:

```json
{ "id": "my-module", "name": "My module", "version": "1.0.0", "type": "feature",
  "description": "What it does.", "defaultOn": true,
  "ui": "ui.js", "style": "style.css", "main": "main.js",
  "hosts": ["https://api.example.com/"], "openHosts": ["example.com"],
  "settings": [{ "key": "mode", "label": "Mode", "type": "select", "default": "a", "options": [{ "value": "a", "label": "A" }] }] }
```

- `type`: `core`, `connector`, `feature` or `theme`.
- `ui`: a script that runs in the planner. It gets `window.WP`: `onRender(f)`, `addEvents(f)`, `addNavButton({label, title, onClick})`, `modal(title, element, buttons)`, `store(id)` (saved data), `settings[id]`, `on(event, f)`, `wrapRun(f)`, `rawRun(server, tool, input)`.
- `main`: runs in the app's main process: `module.exports = ctx => ({ tools, actions, status, stop })`. `ctx.fetch` can only reach the addresses in `hosts`; `ctx.getSetting`, `ctx.getSecret`/`setSecret` for encrypted keys.
- `style`: CSS added to the planner. A theme can be just a manifest and a CSS file.

Zip the folder and install it with **Install pack (.zip)…**. The modules in [`src/app/modules`](../src/app/modules) are good examples.
