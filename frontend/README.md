# PSX Research Dashboard Frontend

Next.js (App Router) frontend for the CrewAI-powered PSX research system with Tailwind + Shadcn-ready theming, React Query, and a typed API client for the FastAPI backend.

## Getting Started

```bash
cd frontend
npm install
cp .env.example .env.local   # adjust API base if needed
npm run dev
```

The app defaults to `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` to match the FastAPI server.

## Current Foundations
- Tailwind v3 with dark FinTech token palette and `tailwindcss-animate`.
- Shadcn-ready utilities (`cn` helper) and design tokens.
- React Query provider for polling-based flows.
- API client for `/kickoff` and `/status/:task_id` in `src/lib/api/client.ts`.

## Next Steps
- Build the ticker search + kickoff form and hook it to the API client.
- Add the polling status UI and Markdown report renderer (`react-markdown` + `remark-gfm`).
- Drop in Shadcn components for cards, inputs, tabs, and progress indicators.
