# FitDillo
FitDillo is an offline-first fitness app for planning workouts, tracking nutrition and hydration, and visualizing progress with charts and shareable summaries.

Developed by ACQRON with Expo and React Native. Android is the primary target. Current scope and remaining checks are in [the task list](docs/TASKS.md).

## Source checks
Use Node 24 and npm ci with the lockfile. Run these separately for lighter resource use.

```sh
npm run typecheck
npm run lint
npm run format:check
npm test -- --runInBand
```

## Expo Go on a phone
Use an Expo Go client compatible with SDK 58. On the same Wi-Fi network, run `npm start -- --go --lan --max-workers 1`. Scan the terminal QR code from Expo Go on Android or Camera on iOS. The computer must stay awake and the server must keep running during development. Expo Go and a standalone installation store separate logs.

## Native device testing
Regenerate native projects for SDK 58 and check its Java and Android SDK requirements before connecting an authorized device. Set ANDROID_HOME to the SDK directory and add platform-tools to PATH. Run npm run android. The development app needs Metro during development. Verify cold start offline later using a standalone APK.

For browser QA use npm run start -- --localhost --port 8090 --max-workers 1 and run node tests/e2e/web-smoke.mjs in a second terminal. Set SMOKE_CHROMIUM to a local Chrome executable if needed. SQLite on web requires cross-origin isolation, provided by metro.config.js.

## First session
Select Start workout on Today or create a routine under Workout. Complete sets with the check button, adjust or skip rest, then finish. Past sessions appear under Today → History. Open Workout → Exercises to browse movements with illustrated instructions and optional video references. The guides have not been professionally reviewed.

Open My fitness plan → My Plan to find exercises and add them to routines. Progress shows training and nutrition trends. Check-ins and completed workouts can be shared as images, with or without a photo.

Development only, first-time setup offers a demo home gym. On a blank new routine select a demo split day, edit and save. No sample workout is logged automatically.
