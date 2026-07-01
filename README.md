# PPE Trading Readiness — Android App (Capacitor)

This is a standalone version of your Trading Readiness app, ready to be wrapped
into a real Android app and published to the Google Play Store.

Your data is now stored using the device's local storage (not the Claude
artifact storage), so it works fully offline as a native app.

## What you need on your computer

- **Node.js** (v18 or newer) — https://nodejs.org
- **Android Studio** — https://developer.android.com/studio
  (installs the Android SDK, emulator, and build tools)
- A **Google Play Developer account** ($25 one-time fee) — https://play.google.com/console

## 1. Install dependencies

Unzip this project, open a terminal inside the folder, then run:

```bash
npm install
```

## 2. Test it in the browser first (optional but recommended)

```bash
npm run dev
```

Open the printed localhost URL to make sure everything works before going further.

## 3. Build the web app

```bash
npm run build
```

This creates a `dist/` folder — the production web build Capacitor will wrap.

## 4. Add the Android platform

```bash
npx cap add android
npx cap sync
```

This creates an `android/` folder — a full native Android Studio project.

## 5. Open in Android Studio

```bash
npx cap open android
```

Android Studio will open the project. Let it finish indexing/Gradle sync
(first time can take a few minutes).

## 6. Try it on an emulator or your phone

In Android Studio, press the green ▶ Run button. Pick an emulator or a
physical device connected via USB with developer mode + USB debugging on.

## 7. Customize app icon & name (recommended before publishing)

- App name / package ID are already set in `capacitor.config.json`
  (`com.pippistol.tradingreadiness`) — change these before publishing if you want a different ID.
- Replace the launcher icon: in Android Studio, right-click `android/app/src/main/res`
  → New → Image Asset, and upload your PPE logo.

## 8. Build a signed release (required for Play Store)

In Android Studio:
1. **Build → Generate Signed Bundle / APK**
2. Choose **Android App Bundle (AAB)** — Play Store requires this format
3. Create a new keystore (save it somewhere safe — you'll need it for every future update)
4. Build the **release** variant

This produces a `.aab` file.

## 9. Publish to Google Play

1. Go to https://play.google.com/console and create your developer account
2. Create a new app
3. Fill in the store listing (title, description, screenshots, icon, privacy policy URL)
4. Upload your `.aab` under **Production → Create new release**
5. Submit for review (usually takes a few hours to a few days)

## Making future changes

Whenever you edit `src/App.jsx` or other source files:

```bash
npm run build
npx cap sync
```

Then re-open/re-run in Android Studio.

## Notes

- All checklist data is stored locally on the device via `localStorage`. If you
  want data to sync across devices or back up to the cloud, that would need a
  backend (e.g. Firebase) added later — happy to help with that when you're ready.
- A privacy policy URL is required by Google Play even for simple apps that
  store data only on-device. A one-page "we don't collect or share your data"
  page is normally enough — I can draft one for you if needed.
