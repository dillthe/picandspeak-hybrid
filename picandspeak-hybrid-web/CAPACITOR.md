# Capacitor (Android)

Guide for building and running the Picandspeak hybrid web app as a native **Android** app with Capacitor.

iOS is not set up in this repo. When you add it later: `npm i -D @capacitor/ios` then `npx cap add ios`.

## What’s configured

| Item | Value |
|------|--------|
| App ID | `com.github.picandspeak.hybrid` |
| App name | `Picandspeak` |
| Web assets | `dist` (`capacitor.config.json` → `webDir`) |
| Packages | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/camera`, `@capacitor-community/text-to-speech` |

## Prerequisites

- Node.js + npm
- Android Studio (SDK + emulator or a device)
- A production or reachable API URL (native apps do **not** use the Vite `/api` proxy)

## Commands

From `picandspeak-hybrid-web`:

```bash
npm install
```

### Build web + sync into Android

```bash
npm run cap:sync
```

Same as `npm run build` then `npx cap sync`.

### Open Android Studio

```bash
npm run cap:android
```

Then run on an emulator or device from Android Studio.

### First-time Android project only

If `android/` is missing:

```bash
npm run build
npx cap add android
npx cap sync
```

## API URL on native

In the browser/PWA, the client calls same-origin `/api` (Vite proxy or Vercel rewrite).

On Capacitor Android, `API_BASE_URL` is the direct API URL from `VITE_API_URL`, or:

`https://picandspeak.onrender.com/api`

Set this in `.env` before building the web bundle you sync:

```env
VITE_API_URL=https://your-api.example.com/api
```

Then:

```bash
npm run cap:sync
```

CORS on the backend already allows `capacitor://localhost` (and related origins). See the API `SecurityConfiguration`.

## Release (Android)

1. `npm run cap:sync`
2. Android Studio → **Build → Generate Signed Bundle / APK**
3. Upload the AAB/APK to Google Play Console

Do not commit keystores (`.jks` / `.keystore`) or `key.properties`.

## Tips

- After any web UI change: run `npm run cap:sync` again (or build + `npx cap sync`).
- Regenerating launcher icons: `python scripts/generate-icons.py` (writes `public/` and Android `mipmap-*`).
- Copied web assets under `android/app/src/main/assets/public` are gitignored; they are produced by sync.
