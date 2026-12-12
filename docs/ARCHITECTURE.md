# StoryKami Architecture Notes

## System Layers
1. **Writer's IDE (`apps/web`)**
   - Distraction-free Tiptap manuscript workspace with Warm Paper and Midnight Ink themes
   - Local crash-recovery buffer (`localStorage` / debounced autosave) + immutable version snapshots
   - Split-pane Socratic Inspector, Story Bible, React Flow Relationship Web, and Scene Beat Board
2. **API & Persistence (`apps/api`)**
   - FastAPI async REST layer with JWT authentication and strict per-user project isolation
   - Relational + Vector Dual-Memory schema supporting `Confirmed`, `Proposed`, `Inferred`, `Disputed`, and `Deprecated` canon states
   - Temporal State Tracking (`valid_from_order`, `valid_until_order`) so chronological queries distinguish reader knowledge from character knowledge
3. **Zero-Ghostwriting Policy Engine (`apps/api/app/services/policy_engine.py`)**
   - Layer 1: Intent classifier intercepts requests to write, continue, or rewrite prose
   - Layer 2: Strict Pydantic schemas per `TaskMode`
   - Layer 3: Prompt-injection delimiters around `<untrusted_manuscript_excerpt>`
   - Layer 4: Narrative prose detector blocking finished scene narration and scripted dialogue while permitting summaries, blurbs, and diagnostic reports
