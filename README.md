# StoryKami

> **Human-in-the-Loop Collaborative Novel Architecture, Writing Intelligence & Publishing Studio**
>
> *The human imagines. The human decides. The human writes. StoryKami remembers, questions, analyzes, organizes, and assists.*

## Core Philosophy: Strict Zero-Ghostwriting
StoryKami never writes, continues, or replaces the author's manuscript prose. Every AI feature is constrained by a multi-layer **Zero-Ghostwriting Output Policy Engine** to provide Socratic questions, structural beats, 3-Door unblockers, sensory/subtext diagnostics, and evidence-backed continuity alerts.

## Monorepo Layout
- `apps/web` — Vite + React + TypeScript + Tailwind & Custom Eye-Comfort CSS (5-Phase Guided Novel Studio, Tiptap Zero-Draft Editor, Famous Author Frameworks)
- `apps/api` — FastAPI, Pydantic v2, SQLAlchemy 2.0 (async), Alembic, LangGraph orchestration, LiteLLM model routing, Output Policy Engine
- `fixtures/benchmark_novel` — Synthetic test novel (*Ashes of the Iron Oath*) with planted continuity contradictions and policy test cases
- `docker-compose.yml` — PostgreSQL 17 + `pgvector` container definition

## Quick Start (Windows)

### 1. Environment Configuration
Copy `.env.example` to `.env`.
- **With Docker / Cloud PostgreSQL + `pgvector`:** Start Postgres (`docker compose up -d`) and point `DATABASE_URL` to `postgresql+psycopg://storykami:storykami_dev@localhost:5432/storykami`.
- **Without Docker (Immediate Local Preview):** Keep the default `sqlite+aiosqlite:///./storykami_dev.db` for Phase 1 manuscript drafting, Story Bible CRUD, and policy engine tests.

### 2. Start Both Backend & Frontend (`npm run dev`)
```powershell
npm run dev
```

Or run them separately:
- Backend (`apps/api`): `npm run dev:api`
- Frontend (`apps/web`): `npm run dev:web`

Open `http://localhost:3000` in your browser and `http://localhost:8000/docs` for the interactive OpenAPI documentation.

### 3. Default Development Login Credentials
When running locally (`APP_ENV=development`), StoryKami automatically provisions a starter author account on startup:
- **Email:** `author@storykami.dev`
- **Password:** `StoryKami@2026`

You can sign in directly with these credentials (click **Sign In** on the login card) or register a new author account.
