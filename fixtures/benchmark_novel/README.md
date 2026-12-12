# Benchmark Novel Fixture: *Ashes of the Iron Oath*

This synthetic test novel validates StoryKami's **Continuity Linter**, **Temporal Canon Tracking**, **Human-in-the-Loop Canon Staging**, and **Zero-Ghostwriting Policy Engine**.

## Planted Scenarios
1. **Object Possession Conflict (Chapter 3 Sc 2 -> Chapter 8 Sc 1)**
   - In Chapter 3 Scene 2 (`story_order: 320`), Captain Vane confiscates Arjun's heirloom **Iron Dagger** at Saltgate Watch.
   - In Chapter 8 Scene 1 (`story_order: 810`), Arjun draws the Iron Dagger in the Ash Market.
   - **Expected:** `object_possession_conflict` alert citing Chapter 3 Scene 2.
2. **Character Knowledge Boundary Leak (Chapter 8 Sc 1 vs Chapter 12)**
   - Story Bible records `Arjun knows Cinder Synod` starting at Chapter 12 (`valid_from_order: 1200`).
   - Chapter 8 Scene 1 mentions Arjun invoking the **Cinder Synod**.
   - **Expected:** `character_knowledge_leak` alert distinguishing reader knowledge from character knowledge.
3. **Human-Gated Canon Proposal**
   - `Proposed Location: Ash Market` sits in `canon_proposals` with `status = pending` until explicitly approved or rejected by the author.
4. **One-Click Loading**
   - From the StoryKami Dashboard (`/`), click **Try Sample Novel** (or `POST /api/v1/projects/{id}/seed-benchmark`).
