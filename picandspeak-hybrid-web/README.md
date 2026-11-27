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
| Online | Cloud Gemini generation, then background save to API |
| Offline / airplane | On-device generation (text + photo when multimodal Nano is enabled); saves queue in localStorage until online |
| Age / Style | Shorter vs richer sentences for ages ~2–5 |

Images stay on-device for generation and session preview — they are not uploaded as blobs to the backend.

---

## Tech stack

- **React 18** / **Vite 5** / **Tailwind CSS**
- **React Router** — client-side routing
- **Axios** — HTTP client (cookies + `X-AUTH-TOKEN`)
- **Firebase** — App Check + Firebase AI (Gemini)
- **Capacitor 8** — Camera, Text-to-Speech, Android shell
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
| `VITE_FIREBASE_API_KEY` (and related) | Firebase web config (`src/firebase/app.js`) |
| `VITE_RECAPTCHA_SITE_KEY` | App Check reCAPTCHA (optional) |
| `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` | App Check debug token for local (optional) |
| `VITE_FIREBASE_AI_MODEL` | Model id (default `gemini-3.1-flash-lite`) |

In the browser, `API_BASE_URL` is `/api`. Vite proxies that to `http://localhost:8081`.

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

1. User starts or continues with an image and/or prompt.
2. `hybridGenerate` calls Firebase AI and updates the UI immediately.
3. `saveQueue` persists via `POST /conversations` or `POST /conversations/{id}/exchanges`.
4. Offline items sit in localStorage and flush when connectivity returns.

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
│   ├── api/                 # Axios, auth, conversations, feedback, save queue
│   ├── ai/                  # Client prompt building
│   ├── components/
│   ├── constants/
│   ├── firebase/            # Firebase app + AI
│   ├── hooks/
│   ├── pages/               # Login, SignUp, Conversation List/Detail
│   ├── services/            # hybridGenerate (online/offline)
│   ├── styles/
│   ├── utils/               # TTS, camera, compression, formatting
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
- Offline save queue + PWA install
- Feedback modal

## Deployment

- Web: Vercel (`vercel.json` rewrites `/api` to the Render backend)
- Android: `npm run cap:sync`, then build in Android Studio
