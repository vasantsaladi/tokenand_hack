# Sentinel — Competing-Hypothesis AML Investigation Platform

Hackathon MVP aligned to the [PRD](./docs/PRD.md): independent **Risk** and **Context** investigators, conflict resolution, adjudication, deterministic compliance safeguards, and human-approved institutional memory.

Built on **Next.js App Router + MongoDB Atlas** (same contracts as the PRD FastAPI surface; API routes under `app/api`).

## Architecture (PRD layers)

```mermaid
flowchart TB
  Alert[Alert ingestion] --> Ctx[MongoDB financial context]
  Ctx --> Risk[Risk investigator]
  Ctx --> Context[Context investigator]
  Risk --> Conflict[Conflict resolution + memory]
  Context --> Conflict
  Conflict --> Adj[Adjudicator]
  Adj --> Comp[Deterministic compliance]
  Comp --> Human[Human review]
  Human --> Mem[Institutional memory promotion]
  Mem -.->|future cases| Conflict
```

### Dispositions (FR-08)

| Recommendation | Meaning |
| --- | --- |
| `DISMISS` | Verified legitimate explanation; no mandatory escalate |
| `FURTHER_INVESTIGATION` | Incomplete / unresolved conflicts |
| `ESCALATE` | Substantive AML concern or mandatory policy hit |

### Compliance (FR-09)

Hard sanctions match ≥ 0.85 without demographic disproof **forces ESCALATE**. Missing evidence or unresolved conflicts **block DISMISS**. LLMs cannot override these rules (`lib/compliance.ts`).

### Memory (FR-12)

Analysts explicitly approve lessons → `memory_lessons` registry (Cognee-compatible interface; MongoDB fallback in `lib/memory/institutional.ts`). Prior lessons inform retrieval but never prove the current case.

## Setup

```bash
cp .env.example .env
# Set MONGODB_URI, optional GEMINI_API_KEY
npm install
npm run indexes
npm run seed
npm run dev
```

Open http://localhost:3000

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` / `MONGODB_DB` | Atlas (`sentinel`) |
| `GEMINI_API_KEY` | Gemini investigation/adjudication (heuristic fallback if unset) |
| `LLM_MODEL` | Default `gemini-2.0-flash` (use Hydrogen ID when available) |
| `YOU_API_KEY` | Optional adverse-media search |

## Demo script (PRD §19–20)

1. **Scenario B (escalate)** — Investigate `alert_s1_layering`. Risk finds layering; graph shows shell chain to UBO near-matching OFAC; compliance forces **ESCALATE**.
2. **Scenario A (dismiss)** — Investigate `alert_s4_payroll`. Context cites recurring payroll → **DISMISS**.
3. **Scenario D (learning)** — Investigate `alert_s6_conflict` → typically escalate. Override → **DISMISS** with note `Known supplier, verified contract` and promote lesson. Then investigate `alert_s6_conflict_b` — memory retrieved; recommendation leans **DISMISS** with citations.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Integration status |
| `GET` | `/api/alerts` | Queue + dashboard stats |
| `POST` | `/api/alerts/[id]/investigate` | Start pipeline (live steps via `after()`) |
| `GET` | `/api/investigations/[id]` | Poll investigation |
| `POST` | `/api/investigations/[id]/decision` | Review + optional memory promote |
| `POST` | `/api/memory/promote` | Approve institutional lesson |
| `GET` | `/api/memory` | Lessons + feedback |

## What’s implemented vs PRD

| PRD item | Status |
| --- | --- |
| Competing Risk / Context agents | Done |
| Conflict resolution + adjudication | Done |
| Deterministic compliance | Done |
| Evidence IDs + citations | Done |
| Human review + memory promotion | Done |
| MongoDB `$graphLookup` / aggregations | Done |
| Gemini LLM path | Done (key optional) |
| Cognee Cloud | Wired via REST (`remember`/`recall`); Mongo audit dual-write |
| FastAPI / Python tools | Next.js API equivalent |
| IBM AML dataset benchmark | Not yet (synthetic planted scenarios) |
| Archil / Gemma redaction / Cytoscape | P1 — force-graph used; local FS later |
| Gemini Decision 1 | Fallback completeness check |

See `docs/PRD.md` for full requirements. Only claim sponsor integrations that are tested.
