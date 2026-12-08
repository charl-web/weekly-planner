# Updating

## Update now (automatic)
When the app opens (and once a day while it's open) it checks [`latest.json`](../latest.json) in this repository.

- **A new app version:** a bar at the bottom says *Week Planner 2.x is available*. Click **Update now**. The app downloads the version for your computer (about 120–160 MB), closes, swaps itself for the new version and opens again, usually within a minute.
- **Only newer modules:** the bar says *N module updates are available*. **Update now** installs just those modules and restarts the app. This takes a few seconds.
- **What's new** opens the release notes: the [changelog](../CHANGELOG.md) for module updates, the release page for a new app version. **Later** hides the bar until next time.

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
**Module updates (no GitHub release needed):**
1. Raise the module's `version` in its `manifest.json`.
2. Rebuild the zips in [`packs/`](../packs): the full `Week-Planner-Modules.zip` and the module's own zip (see [building.md](building.md)).
3. Update the module versions under `modules.list` in [`latest.json`](../latest.json) and push. Everyone gets **Update now** the next time their app checks.

**App updates (a GitHub release):**
1. Raise the version in `src/app/package.json` and build (see [building.md](building.md)).
2. Create a GitHub release tagged `vX.Y.Z` (not a pre-release) with the three app zips named as in the Download table.
3. Update `app.version` and the three links under `app.files` in `latest.json` and push.
