import re
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.intelligence import ContinuityFinding
from app.models.project import Chapter, Scene
from app.models.story_bible import StoryEntity, TemporalState

NEGATIVE_POSSESSION_STATES = {"confiscated", "lost", "stolen", "destroyed", "surrendered"}
ACTIVE_USE_VERBS = (
    "drew",
    "gripped",
    "sheathed",
    "unsheathed",
    "wielded",
    "carried",
    "held",
    "pulled",
    "tucked",
    "fingered",
    "raised",
)


async def run_scene_continuity_lint(
    db: AsyncSession,
    project_id: UUID,
    scene: Scene,
) -> list[ContinuityFinding]:
    """Check scene text against confirmed temporal states and character knowledge boundaries."""
    # Clear unresolved open findings before re-linting; preserve author decisions.
    await db.execute(
        delete(ContinuityFinding).where(
            ContinuityFinding.scene_id == scene.id,
            ContinuityFinding.resolution_status == "open",
        )
    )

    entities_res = await db.execute(
        select(StoryEntity).where(
            StoryEntity.project_id == project_id,
            StoryEntity.canon_status.in_(["confirmed", "inferred"]),
        )
    )
    entities = {e.id: e for e in entities_res.scalars().all()}

    states_res = await db.execute(
        select(TemporalState).where(
            TemporalState.project_id == project_id,
            TemporalState.canon_status == "confirmed",
        )
    )
    temporal_states = list(states_res.scalars().all())

    chapter_res = await db.execute(select(Chapter).where(Chapter.id == scene.chapter_id))
    chapter = chapter_res.scalar_one_or_none()
    scene_label = f"{chapter.title if chapter else 'Chapter'} / {scene.title}"

    findings: list[ContinuityFinding] = []
    prose = scene.content_markdown
    if not prose.strip():
        return findings

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", prose) if s.strip()]

    for state in temporal_states:
        subject = entities.get(state.subject_entity_id)
        obj = entities.get(state.object_entity_id) if state.object_entity_id else None
        if subject is None:
            continue

        # 1. Object possession / confiscation check at current scene story_order
        is_active_at_scene = state.valid_from_order <= scene.story_order and (
            state.valid_until_order is None or state.valid_until_order > scene.story_order
        )
        if is_active_at_scene and obj is not None:
            state_lower = f"{state.predicate} {state.state_value}".lower()
            if any(flag in state_lower for flag in NEGATIVE_POSSESSION_STATES):
                item_names = [obj.name, *obj.aliases]
                for sentence in sentences:
                    sentence_lower = sentence.lower()
                    mentions_item = any(name.lower() in sentence_lower for name in item_names)
                    mentions_subject = subject.name.lower() in sentence_lower
                    uses_item = any(
                        re.search(rf"\b{verb}\b", sentence_lower) for verb in ACTIVE_USE_VERBS
                    )
                    subject_hit = mentions_subject or scene.pov_character == subject.name
                    if mentions_item and subject_hit and uses_item:
                        finding = ContinuityFinding(
                            project_id=project_id,
                            scene_id=scene.id,
                            finding_type="object_possession_conflict",
                            severity="high",
                            confidence=0.91,
                            conflicting_statement=sentence[:320],
                            supporting_evidence=(
                                f"{subject.name}'s {obj.name} is marked '{state.state_value}' "
                                f"starting at '{state.valid_from_label}'."
                            ),
                            source_reference=state.valid_from_label,
                            possible_explanation=(
                                f"Verify whether {subject.name} recovered {obj.name} before "
                                f"{scene_label}, or whether this was an earlier flashback."
                            ),
                            resolution_status="open",
                        )
                        db.add(finding)
                        findings.append(finding)
                        break

        # 2. Character knowledge boundary check: character acts on secret before valid_from_order
        if (
            state.predicate.lower() == "knows"
            and scene.story_order < state.valid_from_order
            and obj is not None
        ):
            secret_names = [obj.name, *obj.aliases]
            for sentence in sentences:
                sentence_lower = sentence.lower()
                if any(name.lower() in sentence_lower for name in secret_names) and (
                    subject.name.lower() in sentence_lower or scene.pov_character == subject.name
                ):
                    finding = ContinuityFinding(
                        project_id=project_id,
                        scene_id=scene.id,
                        finding_type="character_knowledge_leak",
                        severity="high",
                        confidence=0.87,
                        conflicting_statement=sentence[:320],
                        supporting_evidence=(
                            f"Story Bible records that {subject.name} learns about '{obj.name}' "
                            f"only at '{state.valid_from_label}' (order {state.valid_from_order}), "
                            f"after this scene (order {scene.story_order})."
                        ),
                        source_reference=state.valid_from_label,
                        possible_explanation=(
                            "Reader knowledge may have leaked into character POV before the "
                            "in-world knowledge-transfer event."
                        ),
                        resolution_status="open",
                    )
                    db.add(finding)
                    findings.append(finding)
                    break

    await db.flush()
    return findings
