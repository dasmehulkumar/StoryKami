import hashlib
import re
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.intelligence import MemoryChunk
from app.models.project import Chapter, Scene
from app.models.story_bible import StoryEntity, TemporalState
from app.schemas.assistant import EvidenceCitation

STOPWORDS = {
    "the",
    "and",
    "for",
    "that",
    "with",
    "this",
    "from",
    "before",
    "after",
    "what",
    "when",
    "where",
    "does",
    "did",
    "about",
    "into",
    "have",
    "has",
    "had",
    "was",
    "were",
}


@dataclass(slots=True)
class EvidenceBundle:
    citations: list[EvidenceCitation]
    matched_entities: list[StoryEntity]
    active_temporal_states: list[TemporalState]
    evidence_status: str


def _tokenize(text: str) -> set[str]:
    tokens = re.findall(r"[a-zA-Z0-9']{3,}", text.lower())
    return {t for t in tokens if t not in STOPWORDS}


def split_into_chunks(text: str, max_chars: int = 650) -> list[str]:
    """Split scene markdown cleanly along paragraph boundaries."""
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text.strip()) if p.strip()]
    if not paragraphs:
        return []
    chunks: list[str] = []
    current = ""
    for para in paragraphs:
        if current and len(current) + len(para) + 2 > max_chars:
            chunks.append(current)
            current = para
        else:
            current = f"{current}\n\n{para}" if current else para
    if current:
        chunks.append(current)
    return chunks


async def index_scene_chunks(db: AsyncSession, project_id: UUID, scene: Scene) -> int:
    """Re-index scene chunks incrementally when manuscript prose changes."""
    await db.execute(delete(MemoryChunk).where(MemoryChunk.scene_id == scene.id))
    chunks = split_into_chunks(scene.content_markdown)
    for idx, chunk_text in enumerate(chunks):
        digest = hashlib.sha256(chunk_text.encode("utf-8")).hexdigest()
        db.add(
            MemoryChunk(
                project_id=project_id,
                scene_id=scene.id,
                story_order=scene.story_order,
                chunk_index=idx,
                chunk_text=chunk_text,
                content_hash=digest,
                metadata_tags={
                    "pov": scene.pov_character,
                    "location": scene.location_name,
                    "title": scene.title,
                },
            )
        )
    return len(chunks)


async def retrieve_evidence(
    db: AsyncSession,
    project_id: UUID,
    query: str,
    max_story_order: int | None = None,
    limit: int = 6,
) -> EvidenceBundle:
    """Hybrid retrieval combining entity lookup, temporal states, and passage keyword overlap."""
    query_terms = _tokenize(query)

    entities_res = await db.execute(select(StoryEntity).where(StoryEntity.project_id == project_id))
    all_entities = list(entities_res.scalars().all())
    matched_entities = [
        entity
        for entity in all_entities
        if entity.name.lower() in query.lower()
        or any(alias.lower() in query.lower() for alias in entity.aliases)
        or bool(_tokenize(f"{entity.name} {entity.summary}") & query_terms)
    ]

    entity_ids = {e.id for e in matched_entities}
    temporal_stmt = select(TemporalState).where(TemporalState.project_id == project_id)
    if max_story_order is not None:
        temporal_stmt = temporal_stmt.where(
            TemporalState.valid_from_order <= max_story_order,
            (TemporalState.valid_until_order.is_(None))
            | (TemporalState.valid_until_order > max_story_order),
        )
    temporal_res = await db.execute(temporal_stmt)
    active_states = [
        state
        for state in temporal_res.scalars().all()
        if not entity_ids
        or state.subject_entity_id in entity_ids
        or state.object_entity_id in entity_ids
    ]

    chunk_stmt = (
        select(MemoryChunk, Scene, Chapter)
        .join(Scene, MemoryChunk.scene_id == Scene.id)
        .join(Chapter, Scene.chapter_id == Chapter.id)
        .where(MemoryChunk.project_id == project_id)
    )
    if max_story_order is not None:
        chunk_stmt = chunk_stmt.where(MemoryChunk.story_order <= max_story_order)

    chunk_rows = (await db.execute(chunk_stmt)).all()
    scored_chunks: list[tuple[int, MemoryChunk, Scene, Chapter]] = []
    for chunk, scene, chapter in chunk_rows:
        chunk_terms = _tokenize(chunk.chunk_text)
        overlap = len(query_terms & chunk_terms)
        # Boost exact entity phrase hits
        phrase_boost = sum(
            2 for entity in matched_entities if entity.name.lower() in chunk.chunk_text.lower()
        )
        score = overlap + phrase_boost
        if score > 0:
            scored_chunks.append((score, chunk, scene, chapter))

    scored_chunks.sort(key=lambda item: (-item[0], item[1].story_order))

    citations: list[EvidenceCitation] = []
    for entity in matched_entities[:3]:
        citations.append(
            EvidenceCitation(
                source_type="story_bible_entity",
                label=f"{entity.entity_type.title()}: {entity.name} ({entity.canon_status})",
                excerpt=entity.summary or "Confirmed Story Bible record.",
            )
        )
    for state in active_states[:3]:
        citations.append(
            EvidenceCitation(
                source_type="temporal_state",
                label=f"Timeline ({state.valid_from_label}): {state.predicate}",
                excerpt=state.state_value or state.evidence_quote or "Recorded temporal state.",
            )
        )
    for _, chunk, scene, chapter in scored_chunks[:limit]:
        citations.append(
            EvidenceCitation(
                source_type="manuscript_passage",
                label=f"{chapter.title} - {scene.title} (Order {scene.story_order})",
                excerpt=chunk.chunk_text[:280],
            )
        )

    evidence_status = "grounded" if citations else "insufficient_evidence"
    return EvidenceBundle(
        citations=citations,
        matched_entities=matched_entities,
        active_temporal_states=active_states,
        evidence_status=evidence_status,
    )
