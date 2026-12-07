# Offline queue

Keeps the timer and completions working when you're offline, and sends them when you're back, with the time put on the right task.

**Version:** 1.0.0 · **Type:** feature

## Install
**It comes with the app** and is switched on at first, so normally there's nothing to install.

To install it again (after removing it) or install a newer copy by hand:
1. Download [Week-Planner-module-offline-queue.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-module-offline-queue.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules**.
3. Click **Install pack (.zip)…** and choose the zip. The module appears in the list and the planner reloads.

**Switch it on or off:** the switch next to **Offline queue** in Settings → Modules.
**Options:** click **Options** next to it to see its settings, then **Save**.
**Remove:** Options → **Remove**. It stays removed (even after updates) until you install it again.

## How it works
- When Asana or Everhour can't be reached, an **Offline** pill appears at the bottom left with how many changes are waiting.
- Starting, stopping and switching the timer, and ticking tasks off, carry on as normal.
- When the connection is back (checked every 20 seconds, or click the pill), changes are sent in order: time that ran while offline is added to the right task and day, and a timer that kept running in Everhour after you stopped it is trimmed back.
- Waiting changes survive closing the app.

Nothing to set up.
