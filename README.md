# PSX Research

PSX Research is a full-stack research workspace for Pakistan Stock Exchange equities. It combines a Clerk-authenticated Next.js frontend, a FastAPI backend, and a CrewAI pipeline that generates two markdown outputs for each ticker:

- A market outlook report
- A SIP viability report with a structured scorecard

The app is built for authenticated, user-scoped research. Each signed-in user has their own analysis history, ticker allowance, and downloadable reports persisted in Postgres.

## What The App Does

Given a PSX ticker or company name, the system:

1. Resolves or validates the ticker.
2. Uses CrewAI agents with search and scraping tools to gather company data, PSX screening metrics, and recent context.
3. Produces a markdown market outlook report.
4. Produces a markdown SIP viability report with:
   - verdict: `SIP`, `Watchlist`, or `Avoid`
   - weighted score
   - confidence score
   - category-by-category rationale
   - key metrics
   - risks
   - unavailable data notes
   - a machine-readable `sip_summary` JSON block
5. Stores the run, reports, and SIP scorecard in Postgres.
6. Lets the user review prior runs and download reports from the web UI.

## Key Features

- Clerk authentication with Google sign-in support
- User-scoped analyses and run history
- Distinct ticker allowance enforcement per user
- Background research execution via FastAPI background tasks
- CrewAI multi-agent workflow for research, analysis, and SIP scoring
- Persisted report content and SIP scorecards in Postgres
- Ticker search powered by a local PSX equities dataset
- Frontend polling for granular run states:
  - `Queued`
  - `Analyzing`
  - `Generating Report`
  - `Ready`
  - `failed`
- Admin endpoint for adjusting per-user ticker allowance
- Simple in-memory rate limiting for kickoff and status polling

## Architecture

### Frontend

- Framework: Next.js 16 App Router
- Language: TypeScript
- Auth: Clerk
- Data fetching: TanStack React Query
- UI: Tailwind CSS, custom UI primitives, markdown rendering

Primary responsibilities:

- Sign-in and session handling
- Ticker search and research kickoff
- Polling run status
- Rendering markdown reports
- Displaying SIP scorecards and past analyses

### Backend

- Framework: FastAPI
- ORM: SQLAlchemy
- Migrations: Alembic
- Database: Postgres in production, SQLite fallback by config default
- Auth verification: Clerk JWT verification via JWKS
- AI orchestration: CrewAI

Primary responsibilities:

- Authenticated API surface
- User provisioning and allowance tracking
- Analysis run persistence
- Crew kickoff and status transitions
- Report retrieval
- Admin operations

### AI Pipeline

The CrewAI workflow is sequential and consists of three agents:

- `research_agent`
  - Finds the ticker if needed
  - Scrapes PSX company screening data from `https://dps.psx.com.pk/company/<TICKER>`
  - Collects recent news, filings, dividends, and governance context
- `analyst_agent`
  - Converts raw research into a beginner-friendly market outlook
- `stocks_agent`
  - Produces the SIP viability decision and the structured scorecard

The SIP scoring framework lives in [backend/SIP_PLAN_VARS.md](/mnt/e/Projects/crewai/psx_research/backend/SIP_PLAN_VARS.md).

## Repository Layout

```text
.
|-- README.md
|-- SETUP_REQUIRED.md
|-- start.sh
|-- start.ps1
|-- backend
|   |-- .env.example
|   |-- pyproject.toml
|   |-- alembic/
|   |-- psx_equities.json
|   |-- src/psx_research/
|   |   |-- auth.py
|   |   |-- config.py
|   |   |-- crew.py
|   |   |-- database.py
|   |   |-- main.py
|   |   |-- models.py
|   |   |-- rate_limit.py
|   |   |-- schemas.py
|   |   |-- server.py
|   |   `-- sip_summary.py
|   `-- tests/
`-- frontend
    |-- .env.example
    |-- package.json
    `-- src/
```

## Product Flow

### User Journey

1. User signs in through Clerk.
2. Frontend retrieves `/me` and `/analyses`.
3. User searches for a ticker using the local PSX dataset.
4. Frontend posts to `/kickoff`.
5. Backend creates an `analysis_runs` record and starts the Crew in a background task.
6. Frontend polls `/status/{task_id}` every 5 seconds until the run completes or fails.
7. Completed markdown and SIP scorecard data are shown in the report workspace.
8. User can revisit the run later through `/analyses` and `/analyses/{analysis_id}`.

### Report Artifacts

Crew tasks write markdown files under `backend/src/report/` using these names:

- `{TICKER}_analysis.md`
- `{TICKER}_stock.md`

After completion, the backend reads those files, extracts the SIP summary JSON, and persists the normalized results to the database.

## Data Model

### `app_users`

- Clerk user identity and profile fields
- Ticker allowance
- Last seen timestamp

### `user_tickers`

- Tracks distinct tickers a user has unlocked or used
- Enforces per-user allowance limits

### `analysis_runs`

- Run metadata and status
- Markdown content for market outlook and SIP output
- SIP verdict, weighted score, confidence score
- Serialized SIP scorecard JSON
- Error message and timestamps

### `admin_audit_logs`

- Records admin allowance changes

## Local Dataset

The backend ships with `backend/psx_equities.json`, a local searchable equity catalog used by `/tickers/search`.

- Current dataset size in this workspace: `738` equities
- Example record:
  - symbol: `AGTL`
  - name: `Al-Ghazi Tractors Limited`
  - sector: `AUTOMOBILE ASSEMBLER`

## Requirements

### System

- Python `>=3.10,<3.14`
- Node.js `>=20` recommended
- `npm`
- `uv`

### External Services

- OpenAI API access
- Serper API key
- Clerk application
- Postgres database

## Environment Variables

### Backend

Create `backend/.env` from [backend/.env.example](/mnt/e/Projects/crewai/psx_research/backend/.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `MODEL` | Yes | LLM used by CrewAI |
| `OPENAI_API_KEY` | Yes | OpenAI API key for agent execution |
| `SERPER_API_KEY` | Yes | Search API used by the research agent |
| `CREWAI_TRACING_ENABLED` | No | Enables CrewAI tracing |
| `DATABASE_URL` | Yes | SQLAlchemy connection string |
| `CORS_ORIGINS` | Yes | Comma-separated list of allowed frontend origins |
| `APP_HOST` | No | FastAPI bind host, defaults to `0.0.0.0` |
| `APP_PORT` | No | FastAPI bind port, defaults to `8000` |
| `APP_RELOAD` | No | Enables autoreload locally |
| `CLERK_SECRET_KEY` | Yes | Clerk backend secret |
| `CLERK_JWKS_URL` | Yes | Clerk JWKS endpoint for JWT verification |
| `CLERK_ISSUER` | Yes | Expected Clerk JWT issuer |
| `CLERK_API_URL` | No | Clerk API base URL |
| `ADMIN_API_TOKEN` | Yes | Token for admin allowance updates |
| `KICKOFF_RATE_LIMIT` | No | Max kickoff requests per user per window |
| `KICKOFF_RATE_WINDOW_SECONDS` | No | Kickoff rate limit window |
| `STATUS_RATE_LIMIT` | No | Max status requests per user per window |
| `STATUS_RATE_WINDOW_SECONDS` | No | Status polling rate limit window |

### Frontend

Create `frontend/.env.local` from [frontend/.env.example](/mnt/e/Projects/crewai/psx_research/frontend/.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | FastAPI base URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL` | No | Post sign-in redirect |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL` | No | Post sign-up redirect |

## Local Development

### 1. Install Backend Dependencies

```bash
cd backend
uv sync
```

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 3. Configure Environment Files

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Fill in all required values before starting the app.

### 4. Run Database Migrations

```bash
cd backend
uv run alembic upgrade head
```

### 5. Start The Services

Option A: start both from the repo root

```bash
./start.sh --run-migrations
```

On Windows PowerShell:

```powershell
./start.ps1 -RunMigrations
```

Option B: run services independently

Backend:

```bash
cd backend
uv run serve
```

Frontend:

```bash
cd frontend
npm run dev
```

### Default Local URLs

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- Health endpoint: `http://localhost:8000/health`

## API Reference

All user-scoped endpoints require a Clerk bearer token unless otherwise noted.

### `POST /kickoff`

Start a research run for a ticker.

Request:

```json
{
  "company": "ENGRO"
}
```

Response:

```json
{
  "task_id": "uuid",
  "status": "Queued"
}
```

### `GET /status/{task_id}`

Returns the latest status for a task started by the current user.

### `GET /me`

Returns the signed-in user's profile and ticker allowance summary.

### `GET /analyses`

Returns paginated analysis history for the current user.

Query parameters:

- `limit` default `20`, max `100`
- `offset` default `0`

### `GET /analyses/{analysis_id}`

Returns a persisted run and its report payloads.

### `GET /analyses/{analysis_id}/reports/{report_type}`

Downloads report markdown for:

- `analysis`
- `sip`
- `stock` for backward compatibility

### `GET /tickers/search?q=...`

Public ticker search endpoint backed by `psx_equities.json`.

### `PATCH /admin/users/{clerk_user_id}/ticker-allowance`

Admin-only endpoint secured with `X-Admin-Token`.

Request:

```json
{
  "ticker_allowance": 10
}
```

### `GET /health`

Basic health probe.

## Authentication

The app uses Clerk for identity and session management.

- Frontend obtains the session token via Clerk.
- Backend verifies the JWT against Clerk JWKS.
- Authenticated users are auto-provisioned into `app_users` on first request.
- User data is keyed by `clerk_user_id`.

If `CLERK_JWKS_URL` or `CLERK_ISSUER` is missing, authenticated API calls will fail.

## Rate Limiting

The backend applies an in-memory per-user rate limiter:

- kickoff requests use `KICKOFF_RATE_LIMIT` and `KICKOFF_RATE_WINDOW_SECONDS`
- status polling uses `STATUS_RATE_LIMIT` and `STATUS_RATE_WINDOW_SECONDS`

Important:

- This limiter is process-local
- It does not coordinate across multiple backend instances
- For multi-instance production deployments, replace it with Redis or another shared store

## Deployment Notes

### Recommended Production Topology

- Deploy the frontend and backend separately
- Use managed Postgres
- Store secrets in your platform secret manager
- Run Alembic migrations during deploy
- Serve the frontend over HTTPS
- Restrict `CORS_ORIGINS` to real frontend domains
- Replace the in-memory rate limiter with a distributed one
- Move long-running AI jobs to a dedicated worker queue if throughput matters

### Current Backend Execution Model

Research runs are executed through FastAPI `BackgroundTasks`. This is acceptable for low-volume deployments, but for higher reliability you should move execution to a queue-backed worker system such as Celery, Dramatiq, RQ, or a managed job runner.

### Persistence And Files

- Database persistence is the source of truth for run history
- Markdown files are generated under `backend/src/report/`
- Completed report content is copied into Postgres and served from there

## Testing

Current automated test coverage in this repo is focused on SIP summary extraction:

- [backend/tests/test_sip_summary.py](/mnt/e/Projects/crewai/psx_research/backend/tests/test_sip_summary.py)

Run tests from `backend/`:

```bash
uv run pytest
```

If `pytest` is not available in your environment, add it to the backend dev dependencies first.

## Operational Notes

### Ticker Allowance Behavior

- Each new distinct ticker a user researches counts against their allowance
- Re-running an already used ticker does not consume another slot
- Default allowance for new users is `3`

### Status Semantics

- `Queued`: run was accepted and stored
- `Analyzing`: research is in progress
- `Generating Report`: markdown synthesis and SIP output are being written
- `Ready`: results are available
- `failed`: run halted with an error message

### Legacy Compatibility

The API exposes both `sip` and deprecated `stock` payloads in some responses. New frontend code should use `sip`.

## Troubleshooting

### `401 Authentication required` or `Invalid session token`

- Confirm Clerk frontend and backend keys belong to the same Clerk app
- Verify `CLERK_JWKS_URL` and `CLERK_ISSUER`
- Confirm the frontend is sending a bearer token

### `403 Ticker limit reached`

- Increase the user's allowance with the admin endpoint
- Or test with a user that has remaining distinct ticker slots

### `429 Rate limit exceeded`

- Reduce status polling frequency
- Increase rate limit settings for development if needed

### Reports do not appear

- Check backend logs for CrewAI or API errors
- Confirm `OPENAI_API_KEY` and `SERPER_API_KEY`
- Verify markdown files are being written under `backend/src/report/`

### CORS failures

- Add the exact frontend origin to `CORS_ORIGINS`
- Restart the backend after changing env values

## Security Checklist

- Do not commit real secrets to the repository
- Rotate API keys if they were ever committed or shared
- Use a strong `ADMIN_API_TOKEN`
- Restrict `CORS_ORIGINS` in production
- Move to a distributed rate limiter before horizontal scaling
- Consider server-side audit logging beyond admin allowance updates

## Additional Project Docs

- [SETUP_REQUIRED.md](/mnt/e/Projects/crewai/psx_research/SETUP_REQUIRED.md)
- [backend/SIP_PLAN_VARS.md](/mnt/e/Projects/crewai/psx_research/backend/SIP_PLAN_VARS.md)
- [frontend/FRONTEND_INSTRUCTIONS.md](/mnt/e/Projects/crewai/psx_research/frontend/FRONTEND_INSTRUCTIONS.md)

## Known Gaps

- Backend job execution is not queue-backed yet
- Rate limiting is not distributed
- Test coverage is still narrow
- The backend README and frontend README are older subsystem notes, while this root README should be treated as the canonical overview

