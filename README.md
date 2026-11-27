# Picandspeak Hybrid

**Take a photo of everyday life → get a clear, kid-level English sentence → hear it spoken.**

Built for **parents who speak English as a second language** and want to teach their children more accurate English—without guessing the “right” phrase themselves. Point the camera at what’s in front of you; the app suggests natural English you can say together.

Works **online** (cloud Gemini) and **offline** (on-device AI), with chats queued for save when the network returns and previously opened threads readable from a local cache.  
Offline: text works on-device; photos need Chrome multimodal Prompt API flag ([see web README](picandspeak-hybrid-web/README.md#offline-photo-generation-chrome)).

| | |
|---|---|
| **Who it’s for** | Non-native English-speaking parents (and caregivers) helping kids ~2–5 learn English from real-world photos |
| **Core value** | Confidence + accuracy: model the sentence, hear pronunciation via TTS, optional explanation in the parent’s language |
| **Platforms** | Web (PWA) + Android (Capacitor) |
| **Repos** | `picandspeak-hybrid-web` (client + AI) · `picandspeak-hybrid-api` (auth + persistence) |

---

## Why hybrid

| Step | Where it runs |
|------|----------------|
| Vision + sentence generation | **Client** — Firebase AI (cloud when online, on-device when offline) |
| Auth, conversation history, usage limits | **API** — Spring Boot + MySQL |
| Images | Used for generation / session preview only — **not** uploaded as blobs to the API |

UI updates as soon as generation finishes; save is async (or queued offline). Offline support matters for parents teaching on the go (commute, park, no Wi‑Fi).

---

## Repo map

```
picandspeak-hybrid/
├── picandspeak-hybrid-web/   # React + Vite + Capacitor + Firebase AI
└── picandspeak-hybrid-api/   # Spring Boot auth & persistence
```

- Web / Android setup → [`picandspeak-hybrid-web/README.md`](picandspeak-hybrid-web/README.md)  
- Android deep dive → [`picandspeak-hybrid-web/CAPACITOR.md`](picandspeak-hybrid-web/CAPACITOR.md)  
- API / DB / env → [`picandspeak-hybrid-api/README.md`](picandspeak-hybrid-api/README.md)

---

## Quick run (local)

**API** (port `8081`, profile `local`):

```bat
cd picandspeak-hybrid-api
gradlew.bat bootRun --args="--spring.profiles.active=local"
```

**Web** (proxies `/api` → `localhost:8081`):

```bash
cd picandspeak-hybrid-web
npm install
npm run dev
```

Open `http://localhost:3000`. Put Firebase (and optional `VITE_*`) values in `picandspeak-hybrid-web/.env` — see the web README. Do not commit secrets.

**Android**: `npm run cap:sync` then `npm run cap:android` (details in `CAPACITOR.md`). Native builds need a reachable `VITE_API_URL` (default production API if unset).
