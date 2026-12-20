# Aashray (आश्रय)

**AI-powered, bilingual (English / Hindi) home-repair assistant for low-cost housing.**

Aashray helps families living in tin-sheet houses, plastic shelters and mud huts protect their homes from cold, leaks and damp. A person uploads a photo of their house and the app:

1. **Analyses the photo** with Gemini (housing type, visible damage, severity).
2. **Recommends affordable repairs** suited to that damage.
3. **Researches local material prices** (Gemini with Google Search grounding, Groq as backup).
4. **Calculates a rough repair cost.**
5. **Draws a 3D "before / after" model** of the repair in the browser (Three.js).
6. **Saves the whole result to the person's history** (photo in S3, details in DynamoDB) when they are signed in.

Everything can be read in English or Hindi (AI-translated on demand) and read aloud.

---

## Table of contents

- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Command cheat-sheet](#command-cheat-sheet)
- [Environment variables](#environment-variables)
- [AWS integration](#aws-integration)
- [API reference](#api-reference)
- [Frontend routes](#frontend-routes)
- [Troubleshooting](#troubleshooting)
- [Security notes](#security-notes)

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Backend | Python 3.10+, FastAPI, Uvicorn, Pydantic v2, Pillow |
| Frontend | React 19, React Router 7, Vite, Three.js (3D repair model) |
| AI | Google Gemini (`google-genai`) as primary, Groq as backup |
| Database | Amazon DynamoDB (users and history) |
| File storage | Amazon S3 (uploaded house photos) |
| Local AWS | LocalStack (emulates DynamoDB and S3 on `localhost:4566`) |
| Auth | Email + password (salted hash), Google Sign-In, JWT in an HTTP-only cookie |
| Email | SMTP (password-reset links) |

---

## Architecture

The FastAPI app serves **both** the JSON API (`/api/...`) and the built React site, so the browser only ever talks to one origin.

```mermaid
flowchart LR
    B[Browser<br/>React + Three.js] -->|/api/*, cookie| F[FastAPI app]
    F -->|serves| D[frontend/dist<br/>built React app]
    F -->|image + prompts| G[Gemini API]
    F -.->|backup| Q[Groq API]
    F -->|users, history items| DDB[(DynamoDB)]
    F -->|house photos| S3[(S3 bucket)]
    F -->|reset links| M[SMTP server]
    B -->|Sign-In token| GO[Google Identity]
    F -->|verifies token| GO
```

In development, AWS is replaced by **LocalStack** (same code, just `DYNAMODB_ENDPOINT_URL` set). In production, leave that variable empty and the same code talks to real AWS.

### The repair flow

```
POST /api/analyze-image     photo  -> Gemini            -> damage analysis
POST /api/repair-options    analysis -> Gemini          -> repair plan
POST /api/research-prices   plan -> Gemini (Groq backup) -> material prices
POST /api/calculate-cost    quantities + prices         -> cost estimate
POST /api/generate-geometry analysis + plan -> Gemini (Groq backup) -> 3D instructions
POST /api/history           photo + all of the above    -> S3 + DynamoDB   (signed-in users)
```

---

## Project structure

```
Final_Aashray/
├── README.md
├── SETUP.md                          # older step-by-step setup notes
├── .gitignore
│
├── backend/                          # FastAPI application
│   ├── .env.example                  # template for your secrets (copy to .env)
│   ├── requirements.txt
│   ├── docker-compose.yml            # optional LocalStack (DynamoDB + S3) via Docker
│   │
│   ├── app/
│   │   ├── main.py                   # app factory: CORS, routers, static mounts
│   │   │
│   │   ├── core/
│   │   │   ├── config.py             # ALL settings / env vars live here
│   │   │   └── exceptions.py         # custom exceptions
│   │   │
│   │   ├── clients/                  # connections to external services
│   │   │   ├── dynamodb_client.py    # AWS: boto3 DynamoDB (users + history tables)
│   │   │   ├── s3_client.py          # AWS: boto3 S3 (photo storage)
│   │   │   ├── gemini_client.py      # Gemini: image analysis, repairs, prices, translation
│   │   │   └── groq_client.py        # Groq: backup for prices and translation
│   │   │
│   │   ├── routes/                   # HTTP endpoints
│   │   │   ├── pages.py              # serves the React app (/, /app, /login, /history)
│   │   │   ├── auth.py               # register, login, Google, reset password, logout, me
│   │   │   ├── history.py            # list / open / update / delete saved analyses
│   │   │   ├── analysis.py           # POST /api/analyze-image
│   │   │   ├── repair.py             # POST /api/repair-options
│   │   │   ├── pricing.py            # POST /api/research-prices
│   │   │   ├── cost.py               # POST /api/calculate-cost
│   │   │   ├── geometry.py           # POST /api/generate-geometry, /validate-geometry
│   │   │   ├── translate.py          # POST /api/translate (English -> Hindi)
│   │   │   ├── upload.py             # POST /api/upload-test (saves to local disk)
│   │   │   └── health.py             # /api, /health, /gemini-test
│   │   │
│   │   ├── services/                 # business logic
│   │   │   ├── auth_service.py       # password hashing, DynamoDB users, Google, JWT, rate limits
│   │   │   ├── history_service.py    # S3 + DynamoDB photo history
│   │   │   ├── email_service.py      # SMTP sending
│   │   │   ├── image_validator.py    # checks size / real image format (JPEG, PNG, WEBP, max 8 MB)
│   │   │   ├── cost_calculator.py    # repair cost maths
│   │   │   ├── geometry_generator.py # prompt + Gemini/Groq call for 3D instructions
│   │   │   └── geometry_validator.py # validates and snaps 3D parts onto the house surfaces
│   │   │
│   │   ├── schemas/                  # Pydantic request / response models
│   │   └── utils/errors.py           # shared exception handlers
│   │
│   └── scripts/
│       ├── create_users_table.py     # creates the DynamoDB users table
│       └── create_history_resources.py  # creates the history table + S3 bucket
│
└── frontend/                         # React single-page app (Vite)
    ├── index.html
    ├── package.json
    ├── vite.config.js                # dev server on :5173, proxies /api to the backend
    ├── static/                       # images and CSS (served at /static/...)
    └── src/
        ├── main.jsx, App.jsx         # entry point and routes
        ├── pages/                    # HomePage, RepairPage, LoginPage, HistoryPage, HistoryDetailPage
        ├── components/               # HouseViewer (Three.js), ProfileMenu, GoogleButton, ...
        ├── api/                      # http.js (fetch wrapper), authApi, repairApi, historyApi
        ├── context/                  # AuthContext (who is logged in), LangContext (EN / हिन्दी)
        ├── hooks/                    # useRepairFlow, useReadAloud, useAiTranslation, ...
        ├── lib/                      # costing, house/hut 3D models, translations, photo store
        └── styles/
```

> `frontend/dist/` (the production build) and `backend/uploads/` are generated and git-ignored.

---

## Getting started

### Prerequisites

- **Python 3.10+**
- **Node.js 18+** and npm (to build the React frontend)
- **LocalStack** for local AWS (via the `lstk` CLI, or Docker with the included `docker-compose.yml`). A free LocalStack account/auth token is required.
- API keys: **Gemini** ([aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)) and **Groq** ([console.groq.com/keys](https://console.groq.com/keys))

### 1. Clone and configure

```bash
git clone <your-repo-url>
cd Final_Aashray/backend
cp .env.example .env          # Windows: copy .env.example .env
```

Open `backend/.env` and fill in at least:

```env
GEMINI_API_KEY=...
GROQ_API_KEY=...
LOCALSTACK_AUTH_TOKEN=...
JWT_SECRET=...                # python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Leave `DYNAMODB_ENDPOINT_URL=http://localhost:4566` for local development. See [Environment variables](#environment-variables) for the rest.

### 2. Install the backend

Using `venv` + `pip`:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Or using [uv](https://docs.astral.sh/uv/):

```bash
cd backend
python -m uv venv
python -m uv pip install -r requirements.txt
```

### 3. Build the frontend

The backend serves the built site from `frontend/dist`, so build it once:

```bash
cd frontend
npm install
npm run build
```

### 4. Start local AWS (LocalStack)

```bash
lstk start
```

This runs LocalStack on `http://localhost:4566` (DynamoDB and S3).

> **Alternative with Docker:** `cd backend && docker compose up -d` (needs `LOCALSTACK_AUTH_TOKEN` in `.env`).

### 5. Create the tables and the bucket (once)

Run these from `backend/`:

```bash
python -m scripts.create_users_table          # aashray_users table
python -m scripts.create_history_resources    # aashray_history table + aashray-photos bucket
```

Both scripts are safe to re-run. **Run both**: without the history table, saving a photo to history fails with "History is not available right now".

### 6. Run the app

From `backend/`:

```bash
python -m uv run python -m uvicorn app.main:app --reload
# or, without uv:
uvicorn app.main:app --reload
```

| Page | URL |
|------|-----|
| Home | http://localhost:8000/ |
| Repair guide | http://localhost:8000/app |
| Login / Register | http://localhost:8000/login |
| My history | http://localhost:8000/history |
| Interactive API docs | http://localhost:8000/docs |

### 7. (Optional) Browse the local database

[`dynamodb-admin`](https://github.com/aaronshaf/dynamodb-admin) gives you a web UI for the LocalStack DynamoDB tables.

macOS / Linux / Git Bash:

```bash
DYNAMO_ENDPOINT=http://localhost:4566 AWS_REGION=ap-south-1 \
AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test npx dynamodb-admin
```

Windows PowerShell:

```powershell
$env:DYNAMO_ENDPOINT="http://localhost:4566"; $env:AWS_REGION="ap-south-1"
$env:AWS_ACCESS_KEY_ID="test"; $env:AWS_SECRET_ACCESS_KEY="test"
npx dynamodb-admin
```

Then open the URL it prints (usually http://localhost:8001).

### Frontend development mode (hot reload)

Instead of rebuilding after every change, run Vite alongside the backend:

```bash
cd frontend
npm run dev          # http://localhost:5173, proxies /api and /health to :8000
```

Keep the backend running on port 8000. To point Vite at a different backend, set `VITE_BACKEND_URL`.

---

## Command cheat-sheet

| Purpose | Command (run from) |
|---------|--------------------|
| Start the API + site | `python -m uv run python -m uvicorn app.main:app --reload` (`backend/`) |
| Start local AWS | `lstk start` |
| Create users table | `python -m scripts.create_users_table` (`backend/`) |
| Create history table + S3 bucket | `python -m scripts.create_history_resources` (`backend/`) |
| Browse DynamoDB locally | `npx dynamodb-admin` with the env vars shown above |
| Build the frontend | `npm run build` (`frontend/`) |
| Frontend dev server | `npm run dev` (`frontend/`) |

---

## Environment variables

All settings are read in one place: [`backend/app/core/config.py`](backend/app/core/config.py). Configure them in `backend/.env`.

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `GEMINI_API_KEY` | Yes | - | Photo analysis, repair plan, prices, translation, 3D geometry |
| `GROQ_API_KEY` | Recommended | - | Backup AI provider for prices, translation, geometry |
| `GEMINI_MODEL` / `GROQ_MODEL` | No | see `config.py` | Override the model names |
| `JWT_SECRET` | Yes | - | Signs the login cookie. Keep it stable or everyone is logged out |
| `JWT_EXPIRE_DAYS` | No | `7` | Login lifetime |
| `AWS_REGION` | Yes | `ap-south-1` | Region for DynamoDB and S3 |
| `DYNAMODB_ENDPOINT_URL` | Local only | empty | Set to `http://localhost:4566` for LocalStack. **Leave empty for real AWS** |
| `S3_ENDPOINT_URL` | No | falls back to `DYNAMODB_ENDPOINT_URL` | Separate S3 endpoint, if ever needed |
| `DYNAMODB_USERS_TABLE` | No | `aashray_users` | Users table name |
| `DYNAMODB_HISTORY_TABLE` | No | `aashray_history` | History table name |
| `S3_BUCKET` | No | `aashray-photos` | Bucket for house photos |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Real AWS only | - | Credentials for real AWS (ignored locally: `test`/`test` is used) |
| `LOCALSTACK_AUTH_TOKEN` | Local only | - | Needed by current LocalStack images |
| `GOOGLE_CLIENT_ID` | No | - | Enables "Continue with Google" (button hidden when empty) |
| `APP_BASE_URL` | No | `http://127.0.0.1:8000` | Used to build password-reset links |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | No | - | Reset emails. Without `SMTP_HOST`, the link is printed in the server log |
| `RESET_TOKEN_MINUTES` | No | `30` | Reset link lifetime |
| `AUTH_COOKIE_SECURE` | No | auto on https | Force `Secure` cookies behind a proxy |
| `CORS_ORIGINS` | No | localhost:3000/5500 | Only needed if the frontend runs on another origin |
| `HISTORY_MAX_DETAILS_BYTES` | No | `307200` | Cap on saved details so items stay under DynamoDB's 400 KB limit |

---

## AWS integration

Aashray uses two AWS services, both through **boto3**:

| Service | Used for | Code |
|---------|----------|------|
| **Amazon DynamoDB** | User accounts, photo-history records | `app/clients/dynamodb_client.py` |
| **Amazon S3** | The uploaded house photographs | `app/clients/s3_client.py` |

### Where AWS is wired in

| File | What it does with AWS |
|------|-----------------------|
| `app/core/config.py` | Reads `AWS_REGION`, table names, `S3_BUCKET`, endpoint URLs |
| `app/clients/dynamodb_client.py` | Creates one cached boto3 DynamoDB resource; exposes `get_users_table()` and `get_history_table()`. Uses short timeouts and 2 retries |
| `app/clients/s3_client.py` | Creates one cached boto3 S3 client; uses path-style addressing when talking to LocalStack |
| `app/services/auth_service.py` | **Users table:** `get_item` (login), `put_item` with a "must not already exist" condition (register), `update_item` (reset-token and new-password) |
| `app/services/history_service.py` | **History table + S3:** upload photo, write/update/query/delete history items, stream the photo back |
| `app/routes/auth.py`, `app/routes/history.py` | HTTP layer that calls the services above; AWS failures become a friendly `503` |
| `scripts/create_users_table.py` | One-off creation of the users table |
| `scripts/create_history_resources.py` | One-off creation of the history table and a private S3 bucket |
| `backend/docker-compose.yml` | Runs LocalStack with `SERVICES=dynamodb,s3` for local development |

### Data model

**`aashray_users`** (DynamoDB)

| Attribute | Notes |
|-----------|-------|
| `email` (partition key, String) | Always lower-case. No sort key |
| name, password hash, timestamps, reset-token digest and expiry | Passwords are never stored in plain text |

**`aashray_history`** (DynamoDB)

| Attribute | Notes |
|-----------|-------|
| `user_email` (partition key) | Owner of the entry |
| `id` (sort key) | UTC timestamp + random suffix, e.g. `20261220T143015-a1b2c3d4`. Newest sorts last, so queries use `ScanIndexForward=False` to list newest first |
| `housing_type`, `problem_count`, `top_severity`, `problems`, `assessment` | Small summary fields for the history list screen |
| `details` | One JSON string holding the analysis, repair plan, prices, costs, 3D geometry and location. If it grows beyond `HISTORY_MAX_DETAILS_BYTES`, the 3D geometry and then the prices are dropped first (the 3D model can be regenerated) |
| `image_key`, `image_type` | Pointer to the photo in S3 |

**S3 bucket `aashray-photos`**

- Object key: `<sha256(email)[:24]>/<entry-id>.<jpg|png|webp>`. A hash of the email is used so addresses never appear in object names.
- The bucket is created **private** (all public access blocked) by `create_history_resources.py`.
- Photos are never linked publicly. The browser loads them through `GET /api/history/{id}/image`, which checks the logged-in user owns the entry before reading from S3.

### What happens when a signed-in user saves an analysis

1. `POST /api/history` receives the photo and the result JSON; the login cookie identifies the user.
2. The photo is validated with Pillow (real JPEG/PNG/WEBP, max 8 MB).
3. The bucket is created if missing (handy on LocalStack), then the photo is `put_object`'d to S3.
4. The history item is `put_item`'d into DynamoDB. If this step fails, the S3 object is deleted again so no orphan photos remain.
5. Opening or deleting an entry always uses the user's own email as part of the DynamoDB key, so one user can never read another's entries.

### Local AWS (LocalStack) vs. real AWS

The code switches automatically on a single setting:

| | Local development | Real AWS |
|--|-------------------|----------|
| `DYNAMODB_ENDPOINT_URL` | `http://localhost:4566` | **empty / unset** |
| Credentials | dummy `test` / `test` (hard-wired by the clients) | `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, or an IAM role |
| Tables and bucket | created in LocalStack by the scripts | created in your AWS account |

### Moving to real AWS

1. **Region:** choose one (default `ap-south-1`, Mumbai) and set `AWS_REGION`.
2. **Create the resources.** Either use the console, or point your shell at AWS and run the scripts:
   ```bash
   # with DYNAMODB_ENDPOINT_URL empty and real credentials set
   python -m scripts.create_users_table
   python -m scripts.create_history_resources
   ```
   The tables use **provisioned** capacity (5 read / 5 write units each, no indexes, no auto-scaling), which stays inside DynamoDB's Always-Free allowance of 25 + 25 units per Region.
   Note that S3 is not part of that allowance. Check current S3 pricing.
3. **Create an IAM user (or role)** with least-privilege access. Replace `123456789012` with your account ID:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
         "Resource": "arn:aws:dynamodb:ap-south-1:123456789012:table/aashray_users"
       },
       {
         "Effect": "Allow",
         "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem",
                    "dynamodb:DeleteItem", "dynamodb:Query"],
         "Resource": "arn:aws:dynamodb:ap-south-1:123456789012:table/aashray_history"
       },
       {
         "Effect": "Allow",
         "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::aashray-photos/*"
       },
       {
         "Effect": "Allow",
         "Action": ["s3:ListBucket"],
         "Resource": "arn:aws:s3:::aashray-photos"
       }
     ]
   }
   ```
   `s3:ListBucket` is needed because the app checks the bucket exists with `head_bucket`. Create the bucket yourself beforehand, as the app user does not need `s3:CreateBucket`.
4. **Set the environment** on your server:
   ```env
   AWS_REGION=ap-south-1
   AWS_ACCESS_KEY_ID=...
   AWS_SECRET_ACCESS_KEY=...
   DYNAMODB_ENDPOINT_URL=        # empty!
   ```
   On EC2, ECS or Lambda, skip the keys and attach an IAM role instead. boto3 picks it up automatically.
5. Set up a billing budget alert in AWS so a surprise charge reaches you early.

---

## API reference

Interactive docs: **http://localhost:8000/docs**

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api`, `/health` | - | Service info / health check |
| GET | `/api/auth/config` | - | Public config (Google client ID) |
| POST | `/api/auth/register` | - | Create an account (sets login cookie) |
| POST | `/api/auth/login` | - | Email + password login (rate limited) |
| POST | `/api/auth/google` | - | Sign in with a Google credential |
| POST | `/api/auth/forgot-password` | - | Email a one-time reset link |
| POST | `/api/auth/reset-password` | - | Set a new password with the link's token |
| POST | `/api/auth/logout` | - | Clear the cookie |
| GET | `/api/auth/me` | cookie | Current user |
| POST | `/api/analyze-image` | - | Photo -> damage analysis (Gemini) |
| POST | `/api/repair-options` | - | Analysis -> repair plan |
| POST | `/api/research-prices?location=` | - | Plan -> material prices (Gemini, Groq backup) |
| POST | `/api/calculate-cost` | - | Quantities and prices -> cost estimate |
| POST | `/api/generate-geometry` | - | Analysis and plan -> 3D instructions |
| POST | `/api/validate-geometry` | - | Validate 3D instructions |
| POST | `/api/translate` | - | English texts -> Hindi |
| POST | `/api/upload-test` | - | Upload test (stores to local `backend/uploads/`, not S3) |
| GET | `/api/history` | cookie | List my saved analyses (newest first) |
| POST | `/api/history` | cookie | Save a photo + results (S3 + DynamoDB) |
| GET | `/api/history/{id}` | cookie | One saved analysis in full |
| GET | `/api/history/{id}/image` | cookie | The stored photo |
| PUT | `/api/history/{id}` | cookie | Update the saved details |
| DELETE | `/api/history/{id}` | cookie | Delete entry and photo |

---

## Frontend routes

| Route | Page |
|-------|------|
| `/` | Home: repair tips by housing type |
| `/app` | Repair guide: upload a photo, get analysis, plan, prices, cost, 3D model |
| `/login` | Login / register / forgot password / Google |
| `/history` | The signed-in user's past analyses |
| `/history/:id` | One past analysis in full |

All of these return the same `index.html`; React Router picks the page in the browser.


Add a license of your choice (for example MIT) before publishing.
