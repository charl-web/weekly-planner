#!/usr/bin/env bash
# Builds the downloads into release/: Mac (Apple chip, Intel), Windows, the full module pack and one zip per module.
# Usage: scripts/build.sh 2.2.0
set -euo pipefail
VERSION="${1:?Give the version, e.g. scripts/build.sh 2.2.0}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/src/app"; OUT="$ROOT/release"; WORK="$ROOT/.build"
mkdir -p "$OUT" "$WORK"
(cd "$APP" && npm install --no-audit --no-fund)
# A clean copy to package: only what the app needs.
STAGE="$WORK/stage-$VERSION"; mkdir -p "$STAGE/node_modules"
cp "$APP/main.js" "$APP/preload.js" "$APP/settings.html" "$STAGE/"
cp -r "$APP/modules" "$STAGE/"
cp -r "$APP/node_modules/adm-zip" "$STAGE/node_modules/"
node -e "const p=require('$APP/package.json');p.version='$VERSION';delete p.devDependencies;delete p.scripts;require('fs').writeFileSync('$STAGE/package.json',JSON.stringify(p,null,2))"
for target in "darwin arm64" "darwin x64" "win32 x64"; do
  set -- $target
  (cd "$APP" && npx --no-install electron-packager "$STAGE" "Week Planner" --platform="$1" --arch="$2" --out="$WORK" --asar --overwrite \
     --electron-version=45.6.1 --app-version="$VERSION" --app-bundle-id=com.charl.weekplanner)
done
(cd "$WORK" && zip -qry9 "$OUT/Week-Planner-Mac-Apple-chip.zip" "Week Planner-darwin-arm64" \
              && zip -qry9 "$OUT/Week-Planner-Mac-Intel.zip" "Week Planner-darwin-x64" \
              && zip -qry9 "$OUT/Week-Planner-Windows.zip" "Week Planner-win32-x64")
(cd "$APP" && zip -qr9 "$OUT/Week-Planner-Modules.zip" modules)
(cd "$APP/modules" && for id in */; do id="${id%/}"; zip -qr9 "$OUT/Week-Planner-module-$id.zip" "$id"; done)
# Module packs served straight from the repository (module updates need no release).
mkdir -p "$ROOT/packs"; rm -f "$ROOT/packs/"Week-Planner-Module*.zip "$ROOT/packs/"Week-Planner-module-*.zip
cp "$OUT/Week-Planner-Modules.zip" "$OUT/"Week-Planner-module-*.zip "$ROOT/packs/"
echo "Done: $OUT (and packs/)"
