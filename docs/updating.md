# Updating

## Update now (automatic)
When the app opens (and once a day while it's open) it checks [`latest.json`](../latest.json) in this repository.

- **A new app version:** a bar at the bottom says *Week Planner 2.x is available*. Click **Update now**. The app downloads the version for your computer (about 120–160 MB), closes, swaps itself for the new version and opens again, usually within a minute.
- **Only newer modules:** the bar says *N module updates are available*. **Update now** installs just those modules and restarts the app. This takes a few seconds.
- **What's new** opens the release notes. **Later** hides the bar until next time.

**Kept every time:** your Asana, Everhour, Slack and Google keys and sign-ins, your plan, settings, module options, backups and the Modules folder location. They live in the app's data folder, which updates never touch.

**On a Mac, after an app update** you may be asked once: *Week Planner wants to use your confidential information stored in "Week Planner Safe Storage"*. Type your Mac password and click **Always Allow**. (Apps without a paid Apple certificate get this after each update; your keys are fine.)

## Check by hand
**Settings → Modules → Updates → Options → Check now.** To turn off automatic checks, set **Check for updates** to *Only when I click Check now*.

## Update by hand
- **App:** download your version from the [Download table](../README.md#download) and install it over the old one (Mac: replace in Applications, then run the Terminal line again; Windows: replace the files in the app folder). Your data is kept.
- **Modules:** download a module or the full pack from the [Modules table](../README.md#modules), then **Settings → Modules → Install pack (.zip)…**.

## If an update fails
Nothing is changed: the bar says what went wrong and you can **Try again**. On a Mac, if signing the new version fails, the old version simply opens again.

## For whoever publishes updates
1. Raise the version numbers (app in `src/app/package.json`; a module in its `manifest.json`).
2. Build (see [building.md](building.md)) and create a GitHub release tagged `vX.Y.Z` with the files named exactly as in the Download and Modules tables.
3. Update [`latest.json`](../latest.json): `app.version`, the three download links, and the module versions. Users get the update the next time the app checks.
