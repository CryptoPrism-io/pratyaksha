# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Pratyaksha** is a cognitive journaling dashboard that connects to Airtable and uses AI (via OpenRouter) to analyze journal entries. The main application lives in `Pratyaksha/dashboard/`.

## Development Commands

```bash
# Start both frontend (Vite) and backend (Express) concurrently
cd Pratyaksha/dashboard
npm run dev

# Individual servers
npm run dev:client   # Frontend only (localhost:5173)
npm run dev:server   # Backend only (localhost:3001)

# Build
npm run build        # Build frontend
npm run build:server # Build backend

# Linting
npm run lint
```

## Testing (Playwright)

Three suites, all against the production build in `dist/`, with every `/api` call answered by the
test. Nothing needs a backend, a database or a secret. Details: `docs/ui-tests.md`.

```bash
cd Pratyaksha/dashboard

# Build once; the suites serve dist/ themselves (ports 4190-4192) and stop the server after
VITE_API_BASE_URL="" npm run build

npm run test:quick   # the short set (tests tagged @quick), about 20 seconds: run it while you work
npm run test:full    # every suite in a fixed order; the check before every deploy

# One suite at a time
npm run test:unit        # unit and server tests, no browser
npm run test:phone       # phone UI (tests/thumb)
npm run test:newdesktop  # new desktop layout (tests/desktop)
npm test                 # classic suite: unit, server, classic pages on every device project
npm run test:desktop     # classic pages: Chrome, Firefox, Safari (1920x1080)
npm run test:mobile      # classic pages: iPhone 14/SE, Pixel 7, Galaxy S23
npm run test:ipad        # classic pages: iPad Pro landscape/portrait, iPad Mini

# One file or one test
npx playwright test -c tests/thumb/playwright.thumb.config.ts write.spec.ts -g "Retry"
```

- **Quick versus full.** Quick is a subset of full: add `{ tag: "@quick" }` to a test to include
  it. `test:full` builds nothing, runs classic, phone, then desktop even if one fails, prints one
  table, and exits non-zero if any suite failed.
- **Workers.** Tests run in parallel, each in its own browser context: 4 workers locally, 2 on CI.
  Change it with `JOBS=2 npm run test:full` or `npm run test:full -- --workers 2`.
- **CI.** `.github/workflows/ui-tests.yml` runs `npm run test:full` on every pull request that
  touches `Pratyaksha/dashboard/**` and on pushes to main, in the Playwright Docker image for the
  version in `package-lock.json`. A failed run uploads screenshots, traces and reports as the
  `ui-test-failures` artifact.
- **Writing tests.** Import `test` and `expect` from `tests/support/quiet` (or `tests/thumb/helpers`),
  not from `@playwright/test`: that is what mutes audio and keeps the page off the network. Wait
  with `settle(page)` or `still(page)` from `tests/support/ready`, never with a fixed timeout.

## Architecture

### Frontend (React + Vite + TanStack Query)
- **Entry Point**: `src/main.tsx` → `src/App.tsx`
- **Pages**: Landing (`/`), Dashboard (`/dashboard`), Logs (`/logs`)
- **Data Flow**: `useEntries()` hook fetches from Airtable API → transform functions in `lib/transforms.ts` → chart components
- **State**: TanStack Query for server state (5-min stale time, 30-sec polling)
- **Styling**: Tailwind + shadcn/ui components + Recharts
- **Path alias**: `@/` maps to `./src/`

### Backend (Express + TypeScript)
- **Entry Point**: `server/index.ts` (port 3001)
- **4-Agent AI Pipeline** (`server/routes/entry.ts`):
  1. `intentAgent` - Classifies entry type and generates name/snapshot
  2. `emotionAgent` - Analyzes mode, energy level, energy shape, sentiment
  3. `themeAgent` - Extracts theme tags, contradictions, and loops
  4. `insightAgent` - Generates summary, actionable insights, next action

### Key Data Types (`server/types.ts`)
- **Entry Types**: Emotional, Cognitive, Work, Health, Reflection, etc. (15 types)
- **Inferred Modes**: Hopeful, Calm, Anxious, Overthinking, etc. (15 modes)
- **Energy Shapes**: Flat, Rising, Chaotic, Centered, Expanding, etc. (12 shapes)
- **Contradictions**: "Action vs. Fear", "Growth vs. Comfort", etc. (12 pairs)

### External Services
- **Airtable**: Primary data store (Base: `appMzFpUZLuZs9VGc`, Table: `tblhKYssgHtjpmbni`)
- **OpenRouter**: AI processing via `gpt-4o-mini` (cheap) and `gpt-4o` (quality)

## Environment Variables

Copy `.env.example` to `.env` in `Pratyaksha/dashboard/`:
- `OPENROUTER_API_KEY` - Required for AI processing
- `VITE_AIRTABLE_API_KEY` / `AIRTABLE_API_KEY` - Required for data access
- `VITE_AIRTABLE_BASE_ID` / `AIRTABLE_BASE_ID`
- `VITE_AIRTABLE_TABLE_ID` / `AIRTABLE_TABLE_ID`

## Claude Code Skills

Available slash commands (see `.claude/skills/`):
- `/ui-test-desktop` - Test on desktop browsers
- `/ui-test-mobile` - Test on mobile devices
- `/ui-test-ipad` - Test on iPad viewports
- `/ui-test-all` - Complete test suite
- `/ux-review` - Comprehensive UX audit
- `/shadcn-suggest` - Suggest shadcn components

## Deployment (Cloud Run)

```bash
# Deploy to Cloud Run (from repo root)
cd Pratyaksha/dashboard && source .env && gcloud builds submit --config=cloudbuild.yaml --substitutions="_VITE_AIRTABLE_API_KEY=$VITE_AIRTABLE_API_KEY,_VITE_AIRTABLE_BASE_ID=$VITE_AIRTABLE_BASE_ID,_VITE_AIRTABLE_TABLE_ID=$VITE_AIRTABLE_TABLE_ID,_OPENROUTER_API_KEY=$OPENROUTER_API_KEY,_GROQ_API_KEY=$GROQ_API_KEY"
```

**Live URL**: https://pratyaksha-963362833537.asia-south1.run.app

## Critical Guidelines

- **NEVER use dummy/synthetic data** without explicit user permission. Always inform the user if the database has insufficient data.
- The frontend falls back to demo data in `lib/airtable.ts` if no API key is configured.
- Vite proxies `/api/*` requests to the backend at `localhost:3001`.
