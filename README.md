# Week Planner

A desktop planner for your week: your **Asana** tasks and **Everhour** timer side by side on a timeline, with your **Google Calendar** meetings, **Gmail** and **Slack** if you want them. It runs entirely on your own computer and talks only to the services you switch on. It never contacts Claude or any other AI by itself; the optional Ask Claude module only opens Claude when you click it.

- **One install.** Everything else is a module: switch modules on or off, install new ones, and get updates without reinstalling.
- **Updates itself.** When a newer version is published here, the app shows **Update now**. Your keys, sign-ins and plan are kept.
- **Your data stays on your computer.** Your plan, settings and encrypted keys live in the app's own folder, never in this repository.

---

## Download

| Your computer | Download | Install guide |
|---|---|---|
| Mac with an Apple chip (M1, M2, M3, M4…) | [Week-Planner-Mac-Apple-chip.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-Mac-Apple-chip.zip) | [Install on a Mac with an Apple chip](docs/install-mac-apple-chip.md) |
| Mac with an Intel processor | [Week-Planner-Mac-Intel.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-Mac-Intel.zip) | [Install on an Intel Mac](docs/install-mac-intel.md) |
| Windows 10 or 11 (64-bit) | [Week-Planner-Windows.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-Windows.zip) | [Install on Windows](docs/install-windows.md) |

All versions and release notes: [Releases](https://github.com/charl-web/weekly-planner/releases).

<details>
<summary><strong>Which Mac do I have?</strong></summary>

Click the Apple menu  → **About This Mac**.

- If it says **Chip: Apple M1** (or M2, M3, M4 and so on), download **Apple chip**.
- If it says **Processor: … Intel …**, download **Intel**.

</details>

<details>
<summary><strong>Read more: Mac with an Apple chip</strong></summary>

1. Download **Week-Planner-Mac-Apple-chip.zip**. Safari unzips it by itself; otherwise double-click the zip.
2. Drag **Week Planner.app** into your **Applications** folder.
3. Open **Terminal** (⌘ Space, type *Terminal*), paste this line and press Return:
   ```
   xattr -cr "/Applications/Week Planner.app" && codesign --force --deep --sign - "/Applications/Week Planner.app"
   ```
   The app isn't signed with a paid Apple certificate, so this tells your Mac you trust it. You only do this once; updates sign themselves.
4. Open **Week Planner** from Applications or Spotlight. Settings opens the first time.
5. Add your Asana and Everhour keys: see [Asana](docs/modules/asana.md) and [Everhour](docs/modules/everhour.md).

Full guide with screenshots-in-words and troubleshooting: [docs/install-mac-apple-chip.md](docs/install-mac-apple-chip.md)

</details>

<details>
<summary><strong>Read more: Mac with an Intel processor</strong></summary>

1. Download **Week-Planner-Mac-Intel.zip** and unzip it if Safari didn't.
2. Drag **Week Planner.app** into **Applications**.
3. Open **Terminal**, paste and press Return:
   ```
   xattr -cr "/Applications/Week Planner.app" && codesign --force --deep --sign - "/Applications/Week Planner.app"
   ```
4. Open **Week Planner**. Settings opens the first time; add your Asana and Everhour keys.

Full guide: [docs/install-mac-intel.md](docs/install-mac-intel.md)

</details>

<details>
<summary><strong>Read more: Windows</strong></summary>

1. Download **Week-Planner-Windows.zip**.
2. Right-click it → **Extract All…** → **Extract**.
3. Move the extracted **Week Planner-win32-x64** folder to `%LOCALAPPDATA%\Programs\Week Planner` (paste that into File Explorer's address bar to get there; create the folder if needed). Don't use *Program Files*; updates need a folder you can write to.
4. Double-click **Week Planner.exe**. If Windows says *Windows protected your PC*, click **More info → Run anyway** (once).
5. Right-click **Week Planner.exe → Pin to Start** (or **Show more options → Send to → Desktop**) so it's easy to find.
6. Settings opens the first time; add your Asana and Everhour keys.

Full guide: [docs/install-windows.md](docs/install-windows.md)

</details>

---

## Modules

Every part of Week Planner is a module, and **all of these come with the app**. You only download a module here to reinstall one you removed, or to install a newer one by hand. Install a module or pack from **Settings → Modules → Install pack (.zip)…**.

**All modules in one pack:** [Week-Planner-Modules.zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-Modules.zip)

| Module | What it does | On at first? | Download | Guide |
|---|---|---|---|---|
| **Planner screen** | The planner itself: week timeline, task list, categories, links | Always | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-planner-ui.zip) | [guide](docs/modules/planner-ui.md) |
| **Updates** | Checks this repository and shows **Update now** | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-updates.zip) | [guide](docs/modules/updates.md) |
| **Asana** | Your open Asana tasks; complete and create tasks | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-asana.zip) | [guide](docs/modules/asana.md) |
| **Everhour** | Timer, tracked time, adding time | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-everhour.zip) | [guide](docs/modules/everhour.md) |
| **Google Calendar & Meet** | Meetings on the timeline; create meetings with Meet links | No | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-google-calendar.zip) | [guide](docs/modules/google-calendar.md) |
| **Gmail** | Emails to plan and link to tasks | No | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-gmail.zip) | [guide](docs/modules/gmail.md) |
| **Slack** | Messages you react to (📌 by default) become things to plan | No | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-slack.zip) | [guide](docs/modules/slack.md) |
| **Reminders** | Notification before meetings and planned tasks | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-reminders.zip) | [guide](docs/modules/reminders.md) |
| **Recurring blocks** | Time blocks that repeat on chosen weekdays | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-recurring-blocks.zip) | [guide](docs/modules/recurring-blocks.md) |
| **Today focus view** | Small always-on-top Now / Next / timer window | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-focus-view.zip) | [guide](docs/modules/focus-view.md) |
| **Timesheet export** | CSV for Excel with totals | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-timesheet-export.zip) | [guide](docs/modules/timesheet-export.md) |
| **Edit Everhour time** | Correct a day's tracked time | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-edit-time.zip) | [guide](docs/modules/edit-time.md) |
| **Keyboard shortcuts** | Keys inside the planner | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-shortcuts.zip) | [guide](docs/modules/shortcuts.md) |
| **Global hotkeys** | Start/stop or switch task from any app | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-global-hotkey.zip) | [guide](docs/modules/global-hotkey.md) |
| **Planned vs tracked** | Planned and tracked hours by category | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-planned-vs-tracked.zip) | [guide](docs/modules/planned-vs-tracked.md) |
| **Block-of-hours watch** | Hours used and left per client block | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-boh-watch.zip) | [guide](docs/modules/boh-watch.md) |
| **Offline queue** | Keeps working offline and sends changes later | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-offline-queue.zip) | [guide](docs/modules/offline-queue.md) |
| **Meeting tasks** | An Asana task for each meeting, on your Ad Hoc board; follows moves and cancellations | No | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-meeting-tasks.zip) | [guide](docs/modules/meeting-tasks.md) |
| **Ask Claude** | Opens Claude with a prompt about your plan, only when you click it | No | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-ask-claude.zip) | [guide](docs/modules/ask-claude.md) |
| **Join meeting** | Top-bar Join button for the meeting on now; starts its timer | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-join-meeting.zip) | [guide](docs/modules/join-meeting.md) |
| **Window position** | Reopens on the same screen, place and size (also after updates) | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-window-memory.zip) | [guide](docs/modules/window-memory.md) |
| **My reminders** | Your own dated reminders (once or repeating) with notifications and a 🔔 on the day | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-my-reminders.zip) | [guide](docs/modules/my-reminders.md) |
| **Theme** | Light/dark, accent colour, compact layout for small screens, fit the day to the window | Yes | [zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-theme.zip) | [guide](docs/modules/theme.md) |

How modules work, where they're kept and how to make your own: [docs/modules.md](docs/modules.md)

---

## Updating

When a newer version is published here, a bar appears at the bottom of the planner: **Update now**. Click it and the app downloads the update, restarts and carries on with your keys, sign-ins and plan exactly as they were. Details, and how to update by hand: [docs/updating.md](docs/updating.md)

## Moving to another computer, backups, uninstalling

See [docs/your-data.md](docs/your-data.md).

## Privacy and security

- The app can only reach the addresses its switched-on modules list (Asana, Everhour, and Google, Slack or GitHub if on). Everything else is blocked inside the app.
- Keys are encrypted with your computer's own keychain (Mac Keychain / Windows protection) and never leave your computer except to the service they belong to.
- Updates only come from this repository on GitHub.
- Only install module packs from someone you trust: a module runs inside the app.

## Building it yourself

The source is in [`src/`](src). See [docs/building.md](docs/building.md).
