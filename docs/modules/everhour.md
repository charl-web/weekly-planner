# Everhour

Connects Everhour: start and stop the timer on any task, see time tracked per task and day, add time, and (for other modules) read time entries and project budgets.

**Version:** 2.1.0 · **Type:** connector

## Install
**It comes with the app** and is switched on at first, so normally there's nothing to install.

To install it again (after removing it) or install a newer copy by hand:
1. Download [Week-Planner-module-everhour.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-module-everhour.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules**.
3. Click **Install pack (.zip)…** and choose the zip. The module appears in the list and the planner reloads.

**Switch it on or off:** the switch next to **Everhour** in Settings → Modules.
**Options:** click **Options** next to it to see its settings, then **Save**.
**Remove:** Options → **Remove**. It stays removed (even after updates) until you install it again.

## Set it up: your Everhour API key
1. In Everhour (app.everhour.com), click your name or photo → **Profile** (or **Settings → My Profile**).
2. Scroll to the bottom: copy the **API key**.
3. In Week Planner: **Settings → Modules → Everhour**, paste into **API key**, click **Save**.
4. **Options → Test connection** shows *Connected as …*.

## Settings
| Setting | What it does |
|---|---|
| API key | Your Everhour key (stored encrypted on this computer). |

## Good to know
- Only one timer runs at a time: starting another task stops the previous one, the same as in Everhour.
- Starting a timer never needs an extra click or approval.

## Troubleshooting
- *Not authorized*: copy the key again; it changes if you regenerate it in Everhour.
- *Too many requests*: Everhour limits how fast apps may ask; the app waits and retries by itself.
