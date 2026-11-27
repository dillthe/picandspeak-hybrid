# Picandspeak Hybrid Web

Client for Picandspeak: React + Vite (PWA) and Capacitor Android.  
Helps **parents who speak English as a second language** teach kids clearer English from everyday photos.  
AI runs on the device/browser via Firebase AI; the API only stores conversations afterward.

Product overview → [repo root README](../README.md).

---

## What this app shows

| Moment | What you’ll see |
|--------|------------------|
| Photo + prompt | Accurate, kid-level English the parent can model aloud |
| Explanation | Optional KO/ES line so the parent understands the sentence |
| Voice button | TTS for pronunciation (Web Speech / Capacitor TTS) |
| Online | Cloud Gemini generation, then immediate or background save to API |
| Offline / airplane | On-device generation (text + photo when multimodal Nano is enabled); saves queue in localStorage until online; previously opened chats load from a local conversation cache |
| Age / Style | Shorter vs richer sentences for ages ~2–5 |

Images stay on-device for generation and session preview — they are not uploaded as blobs to the backend.

---

## Tech stack

- **React 18** / **Vite 5** / **Tailwind CSS**
- **React Router** — client-side routing
- **Axios** — HTTP client (cookies + `X-AUTH-TOKEN`)
- **Firebase** — App Check + Firebase AI (Gemini)
- **Capacitor 8** — Camera, Network, Text-to-Speech, Android shell
- **vite-plugin-pwa** — PWA manifest and service worker

---

## Getting started

### 1. Install

```bash
npm install
```

### 2. Environment

Create `.env` in this folder (gitignored):

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | API base URL for the native app. Defaults to `https://picandspeak-hybrid.onrender.com/api` if unset |
| `VITE_FIREBASE_API_KEY` | Firebase web config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project id |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender id |
| `VITE_FIREBASE_APP_ID` | Firebase app id |
| `VITE_RECAPTCHA_SITE_KEY` | App Check reCAPTCHA (optional) |
| `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` | App Check debug token for local / native (optional) |
| `VITE_FIREBASE_APPCHECK_USE_DEBUG` | Set to `true` to force App Check debug mode outside DEV (optional) |
| `VITE_FIREBASE_AI_MODEL` | Model id (default `gemini-3.1-flash-lite`) |

Firebase keys are read in `src/firebase/app.js`. In the browser, `API_BASE_URL` is `/api`. Vite proxies that to `http://localhost:8081`.

### 3. Dev server

```bash
npm run dev
```

→ `http://localhost:3000`. Point the proxy at another API port in `vite.config.js` if needed.

### 4. Build

```bash
npm run build
```

Output: `dist/`.

### 5. Android (Capacitor)

```bash
npm run cap:sync      # build + cap sync
npm run cap:android   # Android Studio
```

`appId`: `com.github.picandspeak.hybrid`, `webDir`: `dist`. More detail: [CAPACITOR.md](./CAPACITOR.md).

---

## Hybrid flow

1. UI calls `createConversationFromImage` / `addExchangeToConversation` (`conversationService.js`).
2. Those delegate to `conversationHybrid.js`, which runs `hybridGenerate` (Firebase AI cloud or on-device) and updates the UI immediately.
3. Persistence goes through `saveExchangeNowOrQueue` (`saveQueue.js`): online saves usually POST right away; offline / failed / unresolved `local-*` ids stay queued in localStorage.
4. Temporary create ids (`local-*`) are remapped via `conversationIdBridge.js` after `POST /conversations` succeeds.
5. Each save posts text + metadata (`userMessage`, `aiResponse`, `hadImage`, `inferenceSource`) — not image bytes.
6. When connectivity returns, the queue flushes to the API.

## Offline browse & follow-up

Online `GET` list/full responses are write-through cached in localStorage (`conversationCache.js`). Offline (or after a network failure), the client serves that cache and merges pending queue items. Threads never opened while online may show `OFFLINE_NO_CACHE` instead of a generic network error. Follow-ups on a cached thread still use on-device generation + the save queue.

Connectivity uses Capacitor `@capacitor/network` on native (`connectivity.js`); the UI shows a connectivity badge when offline.

## Offline photo generation (Chrome)

On-device **text** works once Gemini Nano is downloaded. On-device **photos** need the multimodal Prompt API (Chrome Desktop 139+):

1. Open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`
2. Set **Prompt API for Gemini Nano multimodal input** to **Enabled**
3. Restart Chrome
4. Stay online once so the model can finish downloading (DevTools console: `await LanguageModel.availability()` → `available`)
5. Go offline / airplane mode and create a new conversation with a JPEG/PNG photo

Notes:

- Supported image types for on-device: **JPEG / PNG** (the app re-encodes to JPEG before inference)
- Capacitor Android WebView may not expose the same Chrome Prompt API; offline photo create is primarily a **Chrome Desktop** path today
- If multimodal is not enabled, text-only follow-ups still work offline

---

## Project structure

```
picandspeak-hybrid-web/
├── src/
│   ├── api/                 # Axios, auth, conversationService façade,
│   │                        # conversationHybrid, conversationCache,
│   │                        # conversationIdBridge, saveQueue, feedback
│   ├── ai/                  # Client prompt building
│   ├── components/          # Composer, ConnectivityBadge, feedback, etc.
│   ├── constants/
│   ├── firebase/            # Firebase app + AI
│   ├── hooks/
│   ├── pages/               # Login, SignUp, Conversation List/Detail
│   ├── services/            # hybridGenerate (online/offline)
│   ├── styles/
│   ├── utils/               # TTS, camera, compression, connectivity, formatting
│   ├── App.jsx
│   └── main.jsx
├── public/
├── android/                 # Capacitor Android project
├── capacitor.config.json
├── vercel.json
└── package.json
```

---

## API paths used by the client

Base: `/api` in the browser; `VITE_API_URL` (or Render default) on native.

### Auth
- `POST /sign/register` · `POST /sign/login` · `POST /sign/refresh` · `POST /sign/logout` · `DELETE /sign/account`

### Conversations
- `GET /conversations` · `GET /conversations/{id}/full`
- `POST /conversations` · `POST /conversations/{id}/exchanges` · `DELETE /conversations/{id}`

### Other
- `POST /feedback`

---

## Features

- Auth session (access token + refresh cookie)
- Gallery / camera conversations with age & style controls
- Explanation language + TTS voice selection
- Offline save queue + conversation list/full cache
- Connectivity badge (native Network + browser online events)
- PWA install
- Feedback modal

## Deployment

- Web: Vercel (`vercel.json` rewrites `/api` to the Render backend)
- Android: `npm run cap:sync`, then build in Android Studio
