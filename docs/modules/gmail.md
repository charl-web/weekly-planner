# Gmail

Shows recent emails you may want to plan (by default: unread mail in your inbox, without Promotions and Social). Plan them like tasks and link each to the Asana task its time goes on.

**Version:** 1.1.0 · **Type:** connector

## Install
**It comes with the app** but is **off** until you switch it on, so normally there's nothing to install.

To install it again (after removing it) or install a newer copy by hand:
1. Download [Week-Planner-module-gmail.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-module-gmail.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules**.
3. Click **Install pack (.zip)…** and choose the zip. The module appears in the list and the planner reloads.

**Switch it on or off:** the switch next to **Gmail** in Settings → Modules.
**Options:** click **Options** next to it to see its settings, then **Save**.
**Remove:** Options → **Remove**. It stays removed (even after updates) until you install it again.

## Set it up
1. Switch on **Gmail** in Settings → Modules *before* signing in to Google (or sign out and in again afterwards).
2. Do the one-off Google sign-in setup: [Google sign-in guide](../google-sign-in.md).

## Settings
| Setting | What it does |
|---|---|
| Which emails | A Gmail search, exactly as you'd type it in Gmail's search box. Default: `is:unread in:inbox -category:promotions -category:social`. Example: `in:inbox is:starred newer_than:7d`. |

## Use it
Emails show with an **Email** chip. Drag one onto the timeline to plan it; link it to an Asana task so its timer tracks on that task. **Open** opens the email in Gmail in your browser.

## Good to know
Week Planner can only *read* your email (it can't send, delete or change anything).
