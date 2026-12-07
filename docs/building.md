# Building Week Planner

You only need this to change the app yourself. Normal users download from the [README](../README.md#download).

## Needs
Node.js 20 or newer, and `zip`.

## Run it from the source
```
cd src/app
npm install
npx electron .
```

## Build the downloads
```
scripts/build.sh 2.2.0
```
This packages Mac (Apple chip and Intel) and Windows builds into `release/` with the file names used in the README, plus the full module pack and one zip per module. Builds are unsigned (see the install guides for how users allow them).

## The planner screen
`src/app/modules/planner-ui/planner.html` is generated from the original single-page planner by `src/build-planner.py`. Edit the generated file directly for small changes, or rerun the script with the original page.

## Publishing an update
See the end of [updating.md](updating.md).
