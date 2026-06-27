# Frontend Implementation Guide: PSX Research Dashboard

## Revision History

- [x] **Rev 1.1**: Implement dual-report view (Outlook & SIP) with individual download actions. (Status: **done**)
- [x] **Rev 1.2**: Synchronize granular progress states (Queued -> Analyzing -> Generating Report -> Ready) between Backend and Frontend. (Status: **done**)

## Project Overview

Build a modern, responsive web dashboard for the **PSX Research Agentic System**. This UI will allow users to input a Pakistan Stock Exchange (PSX) company ticker, trigger a deep research process powered by CrewAI, and view/download the generated analysis reports.

## Tech Stack Recommendations

- **Framework**: Next.js (App Router) or Vite + React.
- **Styling**: Tailwind CSS + Shadcn UI (for a premium feel).
- **Icons**: Lucide React.
- **Markdown Rendering**: `react-markdown` with `remark-gfm`.
- **State Management**: React Query (TanStack Query) for polling the API status.

## API Integration Details

The backend is a FastAPI server running at `http://localhost:8000`.

### 1. Kickoff Research

- **Endpoint**: `POST /kickoff`
- **Payload**: `{ "company": "ENGRO" }`
- **Response**: `{ "task_id": "uuid-string", "status": "pending" }`

### 2. Check Status & Get Results

- **Endpoint**: `GET /status/{task_id}`
- **Granular Status Flow**:
  1. `Queued`: Task submitted to the worker.
  2. `Analyzing`: Crew has started research and analysis.
  3. `Generating Report`: Final investment plans and reports are being written.
  4. `Ready`: All reports are complete and ready for download.
  5. `failed`: An error occurred during processing.
- **Responses**:
  - **Ongoing**: `{ "status": "Queued" }` (or `Analyzing`, `Generating Report`)
  - **Completed**:
    ```json
    {
      "status": "completed",
      "data": {
        "analysis": {
          "content": "# Market Outlook Markdown Content...",
          "download_url": "/reports/ENGRO_analysis.md"
        },
        "sip": {
          "content": "# SIP Viability Markdown Content...",
          "download_url": "/reports/ENGRO_sip.md",
          "verdict": "Watchlist",
          "weighted_score": 68,
          "confidence_score": 72
        },
        "stock": {
          "content": "# SIP Viability Markdown Content...",
          "download_url": "/reports/ENGRO_stock.md"
        }
      }
    }
    ```
  - **Failed**: `{ "status": "failed", "error": "Error message" }`

## User Interface Requirements

### A. Search & Input Section

- A clean, centered search bar to input the company ticker (e.g., "FFC", "ENGRO", "LUCK").
- A "Research" button that triggers the kickoff.
- Display recent searches if possible (using localStorage).

### B. Progress & Status

- While the crew is running, show a sleek progress indicator.
- Since CrewAI tasks take 1-3 minutes, include a multi-step status tracker (e.g., "Researching...", "Analyzing...", "Generating Report...").
- _Note: You will need to poll the `/status/{task_id}` endpoint every 5-10 seconds._

### C. Report Viewer (Dual View)

The system generates two distinct reports:

1.  **Analysis (Outlook Report)**: Found in `data.analysis`.
2.  **SIP Viability**: Found in `data.sip`; `data.stock` is a deprecated fallback for older clients.

**Requirements:**

- Implement a **Tabs** component (e.g., Shadcn Tabs) to switch between "Market Outlook" and "SIP Viability".
- Render the Markdown content for whichever tab is active.
- Both tabs should be available for the same ticker.

### D. Export & Download Actions

- Provide independent "Download MD" buttons for each report.
- Allow the user to "Download All" or "View Online".
- Use the provided URLs in the `data` object to trigger downloads.

## Design Direction

- **Theme**: Professional, slightly "FinTech" aesthetic. Dark mode support is preferred.
- **Colors**: Deep blues, slate grays, and accent colors (Emerald for gains, Rose for risks).
- **Animation**: Use Framer Motion for smooth transitions between the search state and the result state.

## Implementation Steps for Agent

1. Setup the project with Tailwind and Shadcn UI.
2. Create the API client with polling logic.
3. Build the **Report Viewer** with Tabs for Analysis and SIP Viability.
4. Implement individual and bulk download actions.
5. Polish the UI with premium animations and dark mode.
