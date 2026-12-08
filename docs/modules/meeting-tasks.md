# Meeting tasks

Creates an Asana task for each meeting on your Google Calendar, puts it on your Ad Hoc board with a reminder to move it to the right board, and links the meeting to it so the meeting's ▶ tracks time there. When a meeting moves or is cancelled, the task follows.

**Version:** 1.0.0 · **Type:** feature · **Off** until you switch it on

## Install
**It comes with the app** (from 2.2.1 modules), so normally there's nothing to install.

To install it again, or install a newer copy by hand:
1. Download [Week-Planner-module-meeting-tasks.zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-meeting-tasks.zip).
2. In Week Planner open **Settings** (Mac ⌘, · Windows Ctrl+,) → **Modules** → **Install pack (.zip)…** and choose the zip.

## Set it up
It needs the **Google Calendar & Meet** module (signed in) and the **Asana** module.
1. In Asana, open your **Ad Hoc** board and copy the link from the browser's address bar.
2. In Week Planner: **Settings → Modules → Meeting tasks**: switch it on, click **Options**.
3. Paste the link into **Your Ad Hoc board**.
4. Choose **Create tasks**: *Ask me first* or *Automatically*.
5. Choose **Look ahead** (7, 14 or 30 days) and click **Save**, then **Done**.

## How it works
- **Which meetings:** every meeting in the look-ahead period, except meetings you've **declined**, **all-day** events, and meetings you've already linked to a task yourself (for example a daily stand-up that tracks on a recurring admin task).
- **One task per meeting:** recurring meetings get a new task every time.
- **The task:** named *Meeting title — Mon, 07 Dec*, due on the meeting day, on your Ad Hoc board and assigned to you. Its description has the time, guests, Google Meet and calendar links, and *→ Move this task to the correct board*.
- **Ask me first:** the **Meetings** button shows how many new meetings could get a task, e.g. *Meetings (3)*. Click it, untick any you don't want, and click **Create tasks**. **Skip selected** hides meetings you'll never want a task for.
- **Automatically:** tasks are created as soon as the planner sees a new meeting (it checks every 10 minutes, and when the app opens).
- **Meeting moved:** the task's name, due date and description are updated, and the link stays.
- **Meeting cancelled, or you declined it:** the task is renamed *[Cancelled] …* and the meeting is unlinked. In **Meetings** you choose **Delete task** (moves it to Asana's trash, restorable for 30 days) or **Keep task** (for example if you already tracked time on it).
- **Cancelled and recreated** (same title within a week): the existing task is reused, renamed back and moved to the new date. No duplicate.
- **Still to move:** **Meetings** lists the tasks still on your Ad Hoc board. **Move…** opens the task so you can pick its board and column right there.

## Settings
| Setting | What it does |
|---|---|
| Your Ad Hoc board | The Asana board new meeting tasks go on (paste its link, or its ID). |
| Create tasks | *Ask me first* or *Automatically for every new meeting*. |
| Look ahead | How many days ahead to look for meetings: 7, 14 or 30. |

## Good to know
- It only runs while Week Planner is open. Meetings added while it's closed are picked up when it next opens.
- If several people in the same meeting use this with a shared board, each of them gets a task. Use your own Ad Hoc board to avoid that.

## Troubleshooting
- *Set your Ad Hoc board first*: paste the board link in Options and **Save**.
- *That doesn't look like an Asana board link*: open the board itself (not a task) and copy the address bar.
- No meetings appear: check that Google Calendar & Meet is on and signed in (Settings → Google account).
