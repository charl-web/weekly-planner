# Install on a Mac with an Apple chip (M1, M2, M3, M4…)

**Needs:** macOS 12 Monterey or newer, an admin password for your Mac, about 300 MB of space.

## 1. Check your Mac
Apple menu  → **About This Mac**. It should say **Chip: Apple M…**. If it says **Intel**, use the [Intel guide](install-mac-intel.md) instead.

## 2. Download
Download [Week-Planner-Mac-Apple-chip.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-Mac-Apple-chip.zip).
- **Safari** unzips it by itself: you'll find **Week Planner-darwin-arm64** in your Downloads folder.
- Other browsers: open Downloads and double-click the zip.

## 3. Move it into Applications
1. Open the **Week Planner-darwin-arm64** folder.
2. Drag **Week Planner.app** onto **Applications** in the Finder sidebar.
3. Already have an older Week Planner there? Choose **Replace**. Your keys and plan are kept (they're stored separately).

## 4. Let your Mac trust it (once)
Week Planner isn't signed with a paid Apple developer certificate, so macOS blocks it until you allow it.
1. Open **Terminal**: press ⌘ Space, type `Terminal`, press Return.
2. Paste this whole line and press Return:
   ```
   xattr -cr "/Applications/Week Planner.app" && codesign --force --deep --sign - "/Applications/Week Planner.app"
   ```
3. It prints nothing (or "replacing existing signature"): that means it worked. Close Terminal.

You don't need to do this again: the **Update now** button signs new versions by itself.

## 5. Open it
Open **Week Planner** from Applications or Spotlight (⌘ Space → *Week Planner*). **Settings** opens the first time.

## 6. Connect your accounts
In **Settings → Modules**:
1. **Asana:** paste your personal access token → **Save**. Steps: [Asana guide](modules/asana.md).
2. **Everhour:** paste your API key → **Save**. Steps: [Everhour guide](modules/everhour.md).
3. Optional: [Google Calendar & Meet](modules/google-calendar.md), [Gmail](modules/gmail.md), [Slack](modules/slack.md).
4. Click **Done**. Your tasks load.

When macOS asks whether Week Planner may send **notifications**, click **Allow** (reminders and warnings need it).

## 7. Nice to have
- **Settings → General → Open Week Planner when I log in** starts it when you log in.
- Keep it in the Dock: right-click its Dock icon → **Options → Keep in Dock**.

## Troubleshooting
| You see | Do this |
|---|---|
| *"Week Planner" is damaged and can't be opened* | You skipped step 4. Run the Terminal line, then open it again. |
| *"Week Planner" can't be opened because Apple cannot check it* | Same: run the Terminal line. |
| The icon bounces once and disappears | Run the Terminal line again (the app was changed after signing). |
| *Week Planner wants to use your confidential information stored in "Week Planner Safe Storage"* | This appears after an update. Type your Mac password and click **Always Allow**. It's how macOS protects your saved keys. If you click Deny, your keys can't be read and you'd have to paste them again. |
| *Permission denied* in Terminal | Make sure the app is in **/Applications** and you copied the whole line. |
| Tasks don't load | Settings → Modules → Asana → **Options → Test connection**. |

**Uninstall:** drag Week Planner from Applications to the Bin. To remove your data too, delete `~/Library/Application Support/Week Planner` (Finder → Go → Go to Folder…).
