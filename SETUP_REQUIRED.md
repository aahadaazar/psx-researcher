# Setup Required

## Clerk
- Create a Clerk application and enable Google as a social provider.
- Add these frontend variables in `frontend/.env.local`:
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL=/`
  - `NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL=/`
- Add these backend variables in `backend/.env`:
  - `CLERK_SECRET_KEY`
  - `CLERK_JWKS_URL`
  - `CLERK_ISSUER`

## Supabase Postgres
- Create a Supabase project.
- Copy the direct Postgres connection string into `DATABASE_URL` in `backend/.env`.
- Run Alembic migrations before starting the backend:
  - `cd backend`
  - `uv run alembic upgrade head`

## Admin API
- Set `ADMIN_API_TOKEN` in `backend/.env`.
- To change a user allowance:
  - `PATCH /admin/users/{clerk_user_id}/ticker-allowance`
  - Header: `X-Admin-Token: <ADMIN_API_TOKEN>`
  - Body: `{ "ticker_allowance": 10 }`

## Frontend
- Copy `frontend/.env.example` to `frontend/.env.local`.
- Keep `NEXT_PUBLIC_API_BASE_URL` pointed at the FastAPI server.

## Backend
- Copy `backend/.env.example` to `backend/.env` and fill in the values.
- Local hot reload is controlled in `backend/.env`:
  - `APP_HOST=0.0.0.0`
  - `APP_PORT=8000`
  - `APP_RELOAD=true`
- Start the API with `uv run serve`.
