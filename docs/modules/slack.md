# Slack

Turns Slack messages you react to with a chosen emoji (📌 by default) into things to plan, shown as *Picked in Slack*.

**Version:** 1.0.0 · **Type:** connector

## Install
**It comes with the app** but is **off** until you switch it on, so normally there's nothing to install.

To install it again (after removing it) or install a newer copy by hand:
1. Download [Week-Planner-module-slack.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-module-slack.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules**.
3. Click **Install pack (.zip)…** and choose the zip. The module appears in the list and the planner reloads.

**Switch it on or off:** the switch next to **Slack** in Settings → Modules.
**Options:** click **Options** next to it to see its settings, then **Save**.
**Remove:** Options → **Remove**. It stays removed (even after updates) until you install it again.

## Set it up: a Slack token
1. Go to **api.slack.com/apps** and sign in with your work Slack. Click **Create New App → From scratch**, name it *Week Planner*, choose your workspace, **Create App**.
2. Left menu: **OAuth & Permissions** → **Scopes → User Token Scopes** (not Bot Token Scopes) → **Add an OAuth Scope** → `search:read`. That's the only one.
3. Scroll up: **Install to Workspace** → **Allow**. (If it says **Request to Install**, a Slack admin must approve it first.)
4. Copy the **User OAuth Token** (starts with `xoxp-`; a token starting with `xoxb-` won't work).
5. In Week Planner: **Settings → Modules → Slack**, switch it on, **Options**, paste the token into **User OAuth Token**, choose the emoji, **Save**, then **Test connection**.

## Settings
| Setting | What it does |
|---|---|
| User OAuth Token | The `xoxp-` token. Read-only: Week Planner can't post. |
| Emoji that adds a message to the planner | 📌 pushpin (default), 📍, ✅, 👀, 📝, 🔖, 📆 or ⭐. |
| Or a custom emoji name | Your workspace's own emoji instead, without colons (e.g. `planner`). |

## Use it
React to any Slack message with your emoji; it appears in the planner within a few minutes. Remove the reaction to drop it.
