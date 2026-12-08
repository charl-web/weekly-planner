# Asana

Loads your open Asana tasks (assigned to you, not completed) into the planner, and lets you complete tasks and create new ones.

**Version:** 2.0.0 · **Type:** connector

## Install
**It comes with the app** and is switched on at first, so normally there's nothing to install.

To install it again (after removing it) or install a newer copy by hand:
1. Download [Week-Planner-module-asana.zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-asana.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules**.
3. Click **Install pack (.zip)…** and choose the zip. The module appears in the list and the planner reloads.

**Switch it on or off:** the switch next to **Asana** in Settings → Modules.
**Options:** click **Options** next to it to see its settings, then **Save**.
**Remove:** Options → **Remove**. It stays removed (even after updates) until you install it again.

## Set it up: create a personal access token
1. Go to **https://app.asana.com/0/my-apps** (sign in if asked). This is Asana's developer console.
2. Scroll to **Personal access tokens**. (Ignore **Create new app**; that gives a client ID and secret, which Week Planner doesn't use.)
3. Click **+ Create new token**, name it *Week Planner*, tick the box agreeing to the API terms, click **Create token**.
4. Click **Copy**. Asana shows it only once; if you lose it, delete it and create another.
5. In Week Planner: **Settings → Modules → Asana**, paste into **Personal access token**, click **Save**.
6. Click **Options → Test connection**. It shows *Connected as …* and your workspaces.

## Boards and columns
- **New tasks** (the **+ Task** button, clicking an empty time, or *Create Asana task* from an email or Slack message): choose the **Board** (type in *Find a board…* to search all your workspace's boards) and the **Column**. The planner remembers the last board and column you used.
- **Hours per column:** with Everhour connected, each column shows the time tracked on its tasks (everyone's time), e.g. *In progress · 14h tracked*, plus the board's total underneath.
- **Move a task:** click **Details** on a task → **Board & column** → choose another board and/or column → **Move**. Moving to another board takes it off the old one.

## Settings
| Setting | What it does |
|---|---|
| Personal access token | Your token (stored encrypted on this computer). |
| Workspace | Only needed if you're in more than one Asana workspace: paste its ID (Test connection lists them). |

## Troubleshooting
- *Not authorized*: the token was deleted or mistyped; create a new one.
- *Personal access tokens are turned off*: your Asana admin has disabled them.
- A task is missing: only open tasks assigned to you are loaded.
