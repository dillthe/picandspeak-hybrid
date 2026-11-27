# Picandspeak Hybrid API

Spring Boot backend for Picandspeak Hybrid.  
Handles auth, conversation persistence, feedback, and usage limits.  
AI text is generated on the **client** (Firebase AI); this API stores the results.

Product demo / what to show judges → [root README](../README.md).

## Role in the demo

| Judges see | This API does |
|------------|----------------|
| Login / signup | JWT + refresh cookie |
| Chat history after generation | Persist exchanges the client already produced |
| Offline → online again | Accept queued saves when the app reconnects |
| Daily caps (if enabled) | Enforce exchange / image limits for **cloud** inference only |

Images are not stored as blobs here in the hybrid flow.

## Tech stack

- **Java 17** / **Spring Boot 3.5**
- **Spring Security** + **JWT** (access token + HttpOnly refresh cookie)
- **Spring Data JPA** / Hibernate
- **MySQL**
- **springdoc-openapi** (Swagger UI)
- **MapStruct**, **Lombok**, **Validation**

## Getting started

### 1. Prerequisites

- JDK 17+
- MySQL with a database (default name for local/dev: `picandspeak_hybrid`)
- Environment variables below (do not commit secrets)

### 2. Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `JWT_SECRET` | Yes | Base64-encoded secret (must decode to ≥ 32 bytes) |
| `DB_PASSWORD` | Yes (local/dev/prod) | Database password |
| `DB_USERNAME` | Prod: yes; local/dev: optional | Defaults to `root` on local/dev |
| `DB_HOST` | Prod: yes; local/dev: optional | Defaults to `localhost` on local/dev |
| `DB_PORT` | Optional | Defaults to `3306` on local/dev |
| `DB_NAME` | Prod: yes; local/dev: optional | Defaults to `picandspeak_hybrid` on local/dev |
| `JWT_ACCESS_MINUTES` | Optional | Access token lifetime (default `15`) |
| `JWT_REFRESH_DAYS` | Optional | Refresh token lifetime (default `14`) |
| `LIMITS_AI_DAILY_EXCHANGES` | Optional | Daily exchange cap. Default `0` (unlimited) in base config; **prod profile default `30`**. `0` = unlimited |
| `LIMITS_AI_DAILY_IMAGE_REQUESTS` | Optional | Daily image-request cap (default `10`) |
| `PORT` | Optional | HTTP port on prod (default `10000`) |

Example for local (PowerShell):

```powershell
$env:JWT_SECRET = "<base64-secret>"
$env:DB_PASSWORD = "<your-mysql-password>"
```

### 3. Run (local profile — port 8081)

Matches the web Vite proxy (`localhost:8081`):

```bash
./gradlew bootRun --args='--spring.profiles.active=local'
```

On Windows:

```bat
gradlew.bat bootRun --args="--spring.profiles.active=local"
```

### Profiles

| Profile | Port | Typical use |
|---------|------|-------------|
| `local` | 8081 | Local MySQL + web `npm run dev` |
| `dev` | 8082 | Alternate local/dev |
| `prod` | `${PORT:10000}` | Deployed (e.g. Render) — TiDB/MySQL via `DB_*` |

Default `application.yml` uses port `8080` and env-based remote DB settings when no profile overrides apply.

### 4. Build

```bash
./gradlew clean build -x test
```

Docker (see `Dockerfile`): builds a JRE 17 image and exposes port `10000`.

## Project structure

```
picandspeak-hybrid-api/
├── src/main/java/com/github/picandspeak/
│   ├── web/controller/     # Sign, conversations, feedback
│   ├── web/DTO/            # Request/response models
│   ├── web/filters/        # JWT + logging filters
│   ├── web/validation/     # Request validation helpers
│   ├── service/            # Auth, conversations, limits, feedback
│   ├── repository/         # JPA entities & repositories
│   ├── config/             # Limit + cookie properties
│   ├── config/security/    # Security, JWT, cookies, CORS
│   └── PicandspeakApplication.java
├── src/main/resources/
│   ├── application.yml
│   ├── application-local.yml
│   ├── application-dev.yml
│   └── application-prod.yml
├── Dockerfile
├── build.gradle
└── README.md
```

## API

Base path: `/api`.

### Auth (`/api/sign`)

- `POST /register` — sign up
- `POST /login` — sign in (access token in body/header; refresh cookie)
- `POST /refresh` — rotate/restore access token from refresh cookie
- `POST /logout` — clear refresh session
- `DELETE /account` — hard-delete account and related data

### Conversations (`/api/conversations`)

- `GET /` — list conversations for the current user
- `GET /{id}/full` — full conversation with exchanges
- `POST /` — create conversation (save hybrid AI result)
- `POST /{id}/exchanges` — append exchange
- `DELETE /{id}` — delete conversation

Create / append bodies include text fields plus:

| Field | Meaning |
|-------|---------|
| `userMessage` | User prompt text |
| `aiResponse` | Client-generated reply |
| `hadImage` | Whether this exchange used an image (boolean; no image bytes) |
| `inferenceSource` | `ON_DEVICE` or `IN_CLOUD` |

### Feedback (`/api/feedback`)

- `POST /` — submit feedback

Send `X-AUTH-TOKEN` (or the configured access header) on protected routes. Browsers rely on the HttpOnly refresh cookie + `/sign/refresh` after reload.

## Hybrid role

1. Client generates AI replies (Firebase AI).
2. Client posts text + metadata (`hadImage`, `inferenceSource`) — **not** image bytes.
3. API persists conversations/exchanges.
4. Daily limits apply only to **cloud** (`IN_CLOUD`) usage. **`ON_DEVICE` skips all daily quotas** (`AiUsageLimitService`); `hadImage` is still stored for history.
5. Images themselves are not stored as blobs on the server in the hybrid flow.

## CORS

Configured for web and Capacitor origins (including `capacitor://localhost`). See `SecurityConfiguration`.

## Deployment notes

- Production profile: `spring.profiles.active=prod`
- Provide `DB_HOST`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` in the host environment
- Prod cookies use `Secure` + `SameSite=None` for cross-site web clients
