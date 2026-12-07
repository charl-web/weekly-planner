# Block-of-hours watch

Shows how much of each client's block of hours is used and left, from Everhour, and warns you when one runs low.

**Version:** 1.0.0 · **Type:** feature

## Install
**It comes with the app** and is switched on at first, so normally there's nothing to install.

To install it again (after removing it) or install a newer copy by hand:
1. Download [Week-Planner-module-boh-watch.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-module-boh-watch.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules**.
3. Click **Install pack (.zip)…** and choose the zip. The module appears in the list and the planner reloads.

**Switch it on or off:** the switch next to **Block-of-hours watch** in Settings → Modules.
**Options:** click **Options** next to it to see its settings, then **Save**.
**Remove:** Options → **Remove**. It stays removed (even after updates) until you install it again.

## Set it up (once per client)
1. Click **Hours** in the top bar → **+ Add block**.
2. Find and pick the client's Everhour project (the client's Asana board).
3. Either tick **Use the project's Everhour budget** (if the project has a time budget in Everhour), or enter **Hours bought** and the date the block started.
4. **Save.**

## Use it
- **Hours** shows each block: hours used, hours left, and a bar (yellow from the warning level, red when over).
- The button shows **Hours ⚠** when a block is low, and you get a notification once a day per block.
- Click a block to edit it or stop watching it. **Refresh** checks again (it also checks every 30 minutes).

## Settings
| Setting | What it does |
|---|---|
| Warn when a block is this full | 70%, 80% or 90%. |

## Good to know
*Used* counts **everyone's** time on the project since the start date. Everhour only allows that if your account may see the team's time; otherwise you'll see *Everhour didn't allow reading the team's time*. Then use the project's Everhour budget instead, or ask an Everhour admin.
