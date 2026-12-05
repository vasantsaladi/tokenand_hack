# AGENTS.md

## Build and Test Commands

Use these commands from the repository root:

```bash
npm install
npm run build
npm run lint
npm run test:e2e
npm run dev
npm run seed
npm run indexes
npm run try-tools
npm run try-agent -- alert_s1_layering
```

`npm run test:e2e` runs the Playwright end-to-end suite. It requires a MongoDB instance
reachable via `MONGODB_URI` and the Playwright browsers installed
(`npx playwright install --with-deps chromium`). Playwright starts the app automatically
(`next dev` locally, `next start` in CI) via the `webServer` config in
[playwright.config.ts](./playwright.config.ts).

## Project Structure

- `app/`: Next.js App Router pages, layout, and global styles
- `app/page.tsx`: Sentinel alert queue
- `app/investigations/[id]/page.tsx`: live investigation workspace
- `app/memory/page.tsx`: analyst feedback memory
- `app/api/`: alerts, investigations, feedback routes
- `lib/mongodb.ts`: MongoDB client singleton
- `lib/db.ts`: `getDb` / `getScriptDb` (db name from `MONGODB_DB`)
- `lib/llm.ts`: OpenAI-compatible `chatJSON` + embedding helpers
- `lib/agent/`: investigation loop and MongoDB tools
- `scripts/seed.ts` / `scripts/indexes.ts` / `scripts/try-tools.ts`
- `components/`: UI (queue, investigation, graph, memory)
- `README.md`: setup and demo script
- `EDD.md`: MongoDB entity/document schema contract

## Environment Variables and Configuration

Required:

- `MONGODB_URI`: MongoDB connection string
- `MONGODB_DB`: defaults to `sentinel`
- `LLM_API_KEY` / `LLM_MODEL` / `LLM_BASE_URL`: chat completions (heuristic fallback if LLM fails)
- `YOU_API_KEY`: optional You.com search; falls back to seeded news

## MongoDB Skills

Use the official MongoDB agent skills from https://github.com/mongodb/agent-skills
whenever the task is MongoDB-specific and a matching skill exists.

## When To Use EDD.md

Use [EDD.md](./EDD.md) as the source of truth for the MongoDB data model in this repository.

Consult [EDD.md](./EDD.md) before making changes that touch:

- MongoDB collections, document structure, or field names
- Server code or route handlers that read or write database records
- Validation, form fields, API payloads, or UI that depend on persisted data
- Schema documentation, Mermaid diagrams, or entity modeling discussions
