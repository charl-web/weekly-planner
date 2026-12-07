# Install on Windows

**Needs:** Windows 10 or 11 (64-bit), about 400 MB of space. No admin rights needed.

## 1. Download
Download [Week-Planner-Windows.zip](https://github.com/charl-web/weekly-planner/releases/latest/download/Week-Planner-Windows.zip).

## 2. Unzip it
1. Open your **Downloads** folder.
2. Right-click **Week-Planner-Windows.zip** → **Extract All…** → **Extract**.

## 3. Put it where it can update itself
1. In File Explorer's address bar, paste `%LOCALAPPDATA%\Programs` and press Enter.
2. Create a folder called **Week Planner** there (right-click → New → Folder).
3. Open the extracted **Week Planner-win32-x64** folder, select everything inside (Ctrl+A), and move it into the **Week Planner** folder you just made.

Don't use *Program Files*: the **Update now** button needs a folder you can write to.

## 4. Open it
1. Double-click **Week Planner.exe**.
2. If Windows shows *Windows protected your PC*, click **More info → Run anyway**. This appears only the first time, because the app isn't signed with a paid certificate.
3. If Windows Firewall asks, you can click **Cancel**; Week Planner doesn't accept incoming connections. (Google sign-in uses a connection on your own computer only.)

## 5. Make it easy to find
Right-click **Week Planner.exe** → **Pin to Start** and/or **Pin to taskbar** (on Windows 11: **Show more options** first).

## 6. Connect your accounts
**Settings** opens the first time (later: the **Settings** button, or Ctrl+,). In **Settings → Modules**:
1. **Asana:** paste your personal access token → **Save**. Steps: [Asana guide](modules/asana.md).
2. **Everhour:** paste your API key → **Save**. Steps: [Everhour guide](modules/everhour.md).
3. Optional: [Google Calendar & Meet](modules/google-calendar.md), [Gmail](modules/gmail.md), [Slack](modules/slack.md).
4. Click **Done**.

**Settings → General → Open Week Planner when I log in** starts it with Windows.

## Troubleshooting
| You see | Do this |
|---|---|
| *Windows protected your PC* with no **Run anyway** | Click **More info** first. If your company blocks unsigned apps, ask IT to allow `Week Planner.exe`. |
| Update says it finished but the old version opens | The app is in a folder you can't write to (e.g. Program Files). Move it as in step 3. |
| Antivirus quarantines it | Restore it and mark it as trusted; the app is open source here. |
| Tasks don't load | Settings → Modules → Asana → **Options → Test connection**. |

**Uninstall:** delete the `%LOCALAPPDATA%\Programs\Week Planner` folder and any shortcuts. To remove your data too, delete `%APPDATA%\Week Planner`.
