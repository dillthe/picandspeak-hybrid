# Picandspeak Hybrid Web

Vite + React web/PWA client, packaged for Android with Capacitor.  
AI replies are generated on the client (Firebase AI) first; conversation persistence goes to the backend API asynchronously (or via an offline queue)—a hybrid flow.

## Tech stack

- **React 18** / **Vite 5** / **Tailwind CSS**
- **React Router** — client-side routing
- **Axios** — HTTP client (cookies + `X-AUTH-TOKEN`)
- **Firebase** — App Check + Firebase AI (Gemini)
- **Capacitor 8** — Camera, Text-to-Speech, Android shell
- **vite-plugin-pwa** — PWA manifest and service worker

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Create a `.env` in the project root with Firebase and API values (`.env` is gitignored).

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | API base URL used by the native app. Defaults to `https://picandspeak-hybrid.onrender.com/api` if unset |
| `VITE_FIREBASE_API_KEY` (and related) | Firebase web app config (see `src/firebase/app.js`) |
| `VITE_RECAPTCHA_SITE_KEY` | reCAPTCHA site key for App Check (optional) |
| `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` | App Check debug token for local development (optional) |
| `VITE_FIREBASE_AI_MODEL` | AI model id (default `gemini-3.1-flash-lite`) |

In the browser/PWA, `API_BASE_URL` is `/api`. The Vite dev server proxies that to `http://localhost:8081`.

### 3. Dev server

```bash
npm run dev
```

Runs at `http://localhost:3000`. If your local API is not on `8081`, change `server.proxy` / `preview.proxy` in `vite.config.js`.

### 4. Build

```bash
npm run build
```

Output goes to `dist/`.

### 5. Capacitor (Android)

```bash
npm run cap:sync      # build + cap sync
npm run cap:android   # Android Studio
```

`capacitor.config.json`: `appId` `com.github.picandspeak.hybrid`, `webDir` `dist`.

## Project structure

```
picandspeak-hybrid-web/
├── src/
│   ├── api/                 # Axios, auth, conversations, feedback, save queue, hybrid save
│   ├── ai/                  # Client prompt building
│   ├── components/          # Composer, dropdowns, image sheet, icons, etc.
│   ├── constants/           # Levels and input limits
│   ├── firebase/            # Firebase app + AI setup
│   ├── hooks/               # Image attachment, etc.
│   ├── pages/               # Login, SignUp, Conversation List/Detail
│   ├── services/            # hybridGenerate (online/offline generation)
│   ├── styles/              # Chat UI theme
│   ├── utils/               # TTS, camera, image compression, formatting, etc.
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── public/                  # Favicon and PWA icons
├── assets/                  # App icon source (input for generate-icons.py)
├── scripts/generate-icons.py
├── android/                 # Capacitor Android project
├── capacitor.config.json
├── vite.config.js
├── vercel.json              # Production /api rewrite and security headers
└── package.json
```

## Hybrid flow (summary)

1. The user starts or continues a conversation with an image and/or prompt.
2. `hybridGenerate` produces a reply with Firebase AI and updates the UI immediately.
3. Persistence goes through `saveQueue` via `POST /conversations` or `POST /conversations/{id}/exchanges`.
4. Offline items are stored in localStorage and flushed when back online.

Image binaries are not uploaded to the server; they are used for session preview only.

## API (paths the frontend calls)

Base URL: `/api` in the browser; `VITE_API_URL` (or the Render default) on native.

### Auth
- `POST /sign/register` — sign up
- `POST /sign/login` — sign in (`accessToken` or `X-AUTH-TOKEN` + HttpOnly refresh cookie)
- `POST /sign/refresh` — restore session
- `POST /sign/logout` — sign out
- `DELETE /sign/account` — delete account

### Conversations
- `GET /conversations` — list
- `GET /conversations/{id}/full` — full conversation
- `POST /conversations` — save new conversation (create queue)
- `POST /conversations/{id}/exchanges` — save exchange
- `DELETE /conversations/{id}` — delete conversation

### Other
- `POST /feedback` — feedback

## Features

- Sign in / sign up / sign out / account deletion
- Access token + refresh-cookie session
- Start and continue conversations with gallery or camera images
- Level, explanation language, and TTS voice selection
- Per-sentence TTS (Capacitor / Web Speech)
- Offline save queue
- PWA install and app icons
- Feedback modal

## App icons

Source: `assets/app-icon-original.png`  
Generate: `python scripts/generate-icons.py`  
Writes into `public/` (web/PWA) and Android `mipmap-*`.

## Deployment notes

- Web: Vercel (`vercel.json` rewrites `/api` to the Render backend)
- Android: `npm run cap:sync`, then build from Android Studio
