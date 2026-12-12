from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user, get_owned_project
from app.db.session import get_db
from app.models.intelligence import CanonProposal, ContinuityFinding
from app.models.project import Chapter, Scene
from app.models.story_bible import EntityRelationship, StoryEntity, TemporalState
from app.models.user import User
from app.schemas.story_bible import (
    CanonProposalCreate,
    CanonProposalDecision,
    CanonProposalRead,
    ContinuityFindingRead,
    ContinuityResolution,
    RelationshipCreate,
    RelationshipRead,
    StoryEntityCreate,
    StoryEntityRead,
    StoryEntityUpdate,
    TemporalStateCreate,
    TemporalStateRead,
)
from app.services.continuity import run_scene_continuity_lint

router = APIRouter(prefix="/projects/{project_id}", tags=["Story Bible & Continuity"])


@router.get("/entities", response_model=list[StoryEntityRead])
async def list_entities(
    project_id: UUID,
    entity_type: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[StoryEntityRead]:
    await get_owned_project(project_id, current_user, db)
    stmt = select(StoryEntity).where(StoryEntity.project_id == project_id)
    if entity_type:
        stmt = stmt.where(StoryEntity.entity_type == entity_type)
    stmt = stmt.order_by(StoryEntity.entity_type, StoryEntity.name)
    res = await db.execute(stmt)
    return [StoryEntityRead.model_validate(e) for e in res.scalars().all()]


@router.post("/entities", response_model=StoryEntityRead, status_code=status.HTTP_201_CREATED)
async def create_entity(
    project_id: UUID,
    payload: StoryEntityCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StoryEntityRead:
    await get_owned_project(project_id, current_user, db)
    entity = StoryEntity(
        project_id=project_id,
        entity_type=payload.entity_type,
        name=payload.name.strip(),
        aliases=payload.aliases,
        summary=payload.summary,
        attributes=payload.attributes,
        canon_status=payload.canon_status,
    )
    db.add(entity)
    await db.commit()
    await db.refresh(entity)
    return StoryEntityRead.model_validate(entity)


@router.patch("/entities/{entity_id}", response_model=StoryEntityRead)
async def update_entity(
    project_id: UUID,
    entity_id: UUID,
    payload: StoryEntityUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StoryEntityRead:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(StoryEntity).where(StoryEntity.id == entity_id, StoryEntity.project_id == project_id)
    )
    entity = res.scalar_one_or_none()
    if entity is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entity not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, field, value)
    await db.commit()
    await db.refresh(entity)
    return StoryEntityRead.model_validate(entity)


@router.delete("/entities/{entity_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_entity(
    project_id: UUID,
    entity_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(StoryEntity).where(StoryEntity.id == entity_id, StoryEntity.project_id == project_id)
    )
    entity = res.scalar_one_or_none()
    if entity is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entity not found.")
    await db.delete(entity)
    await db.commit()


# --- Relationships (Visualized in React Flow) ---


@router.get("/relationships", response_model=list[RelationshipRead])
async def list_relationships(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[RelationshipRead]:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(EntityRelationship).where(EntityRelationship.project_id == project_id)
    )
    return [RelationshipRead.model_validate(r) for r in res.scalars().all()]


@router.post("/relationships", response_model=RelationshipRead, status_code=status.HTTP_201_CREATED)
async def create_relationship(
    project_id: UUID,
    payload: RelationshipCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RelationshipRead:
    await get_owned_project(project_id, current_user, db)
    rel = EntityRelationship(
        project_id=project_id,
        source_entity_id=payload.source_entity_id,
        target_entity_id=payload.target_entity_id,
        relation_type=payload.relation_type,
        description=payload.description,
        canon_status=payload.canon_status,
    )
    db.add(rel)
    await db.commit()
    await db.refresh(rel)
    return RelationshipRead.model_validate(rel)


@router.delete("/relationships/{rel_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_relationship(
    project_id: UUID,
    rel_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(EntityRelationship).where(
            EntityRelationship.id == rel_id, EntityRelationship.project_id == project_id
        )
    )
    rel = res.scalar_one_or_none()
    if rel is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relationship not found.")
    await db.delete(rel)
    await db.commit()


# --- Temporal States ---


@router.get("/temporal-states", response_model=list[TemporalStateRead])
async def list_temporal_states(
    project_id: UUID,
    at_story_order: int | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[TemporalStateRead]:
    await get_owned_project(project_id, current_user, db)
    stmt = select(TemporalState).where(TemporalState.project_id == project_id)
    if at_story_order is not None:
        stmt = stmt.where(
            TemporalState.valid_from_order <= at_story_order,
            (TemporalState.valid_until_order.is_(None))
            | (TemporalState.valid_until_order > at_story_order),
        )
    stmt = stmt.order_by(TemporalState.valid_from_order)
    res = await db.execute(stmt)
    return [TemporalStateRead.model_validate(t) for t in res.scalars().all()]


@router.post(
    "/temporal-states", response_model=TemporalStateRead, status_code=status.HTTP_201_CREATED
)
async def create_temporal_state(
    project_id: UUID,
    payload: TemporalStateCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TemporalStateRead:
    await get_owned_project(project_id, current_user, db)
    state = TemporalState(
        project_id=project_id,
        subject_entity_id=payload.subject_entity_id,
        predicate=payload.predicate,
        object_entity_id=payload.object_entity_id,
        state_value=payload.state_value,
        valid_from_order=payload.valid_from_order,
        valid_until_order=payload.valid_until_order,
        valid_from_label=payload.valid_from_label,
        valid_until_label=payload.valid_until_label,
        evidence_scene_id=payload.evidence_scene_id,
        evidence_quote=payload.evidence_quote,
        canon_status=payload.canon_status,
    )
    db.add(state)
    await db.commit()
    await db.refresh(state)
    return TemporalStateRead.model_validate(state)


# --- Human-in-the-Loop Canon Approval Staging ---


@router.get("/canon-proposals", response_model=list[CanonProposalRead])
async def list_canon_proposals(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[CanonProposalRead]:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(CanonProposal)
        .where(CanonProposal.project_id == project_id)
        .order_by(CanonProposal.created_at.desc())
    )
    return [CanonProposalRead.model_validate(p) for p in res.scalars().all()]


@router.post(
    "/canon-proposals",
    response_model=CanonProposalRead,
    status_code=status.HTTP_201_CREATED,
)
async def stage_canon_proposal(
    project_id: UUID,
    payload: CanonProposalCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CanonProposalRead:
    await get_owned_project(project_id, current_user, db)
    proposal = CanonProposal(
        project_id=project_id,
        proposal_type=payload.proposal_type,
        title=payload.title,
        payload=payload.payload,
        evidence_quote=payload.evidence_quote,
        source_scene_id=payload.source_scene_id,
        status="pending",
    )
    db.add(proposal)
    await db.commit()
    await db.refresh(proposal)
    return CanonProposalRead.model_validate(proposal)


@router.post("/canon-proposals/{proposal_id}/decide", response_model=CanonProposalRead)
async def decide_canon_proposal(
    project_id: UUID,
    proposal_id: UUID,
    decision: CanonProposalDecision,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CanonProposalRead:
    """Explicitly approve or reject a proposed canon change. Rejecting leaves canon unchanged."""
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(CanonProposal).where(
            CanonProposal.id == proposal_id, CanonProposal.project_id == project_id
        )
    )
    proposal = res.scalar_one_or_none()
    if proposal is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposal not found.")

    if decision.decision == "reject":
        proposal.status = "rejected"
        await db.commit()
        await db.refresh(proposal)
        return CanonProposalRead.model_validate(proposal)

    data = decision.edited_payload or proposal.payload
    if proposal.proposal_type == "entity_create" and data.get("name"):
        db.add(
            StoryEntity(
                project_id=project_id,
                entity_type=data.get("entity_type", "character"),
                name=data["name"],
                aliases=data.get("aliases", []),
                summary=data.get("summary", ""),
                attributes=data.get("attributes", {}),
                canon_status="confirmed",
            )
        )
    elif proposal.proposal_type == "entity_update" and data.get("entity_id"):
        ent_res = await db.execute(
            select(StoryEntity).where(
                StoryEntity.id == UUID(str(data["entity_id"])),
                StoryEntity.project_id == project_id,
            )
        )
        entity = ent_res.scalar_one_or_none()
        if entity is not None:
            if "summary" in data:
                entity.summary = data["summary"]
            if "attributes" in data and isinstance(data["attributes"], dict):
                entity.attributes = {**entity.attributes, **data["attributes"]}
            entity.canon_status = "confirmed"

    proposal.status = "approved"
    await db.commit()
    await db.refresh(proposal)
    return CanonProposalRead.model_validate(proposal)


# --- Continuity Findings & Audits ---


@router.get("/continuity", response_model=list[ContinuityFindingRead])
async def list_continuity_findings(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ContinuityFindingRead]:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(ContinuityFinding)
        .where(ContinuityFinding.project_id == project_id)
        .order_by(ContinuityFinding.created_at.desc())
    )
    return [ContinuityFindingRead.model_validate(f) for f in res.scalars().all()]


@router.post("/continuity/audit", response_model=list[ContinuityFindingRead])
async def audit_project_continuity(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ContinuityFindingRead]:
    """Run evidence-backed continuity audit across all scenes in the project."""
    await get_owned_project(project_id, current_user, db)
    scenes_res = await db.execute(
        select(Scene)
        .join(Chapter, Scene.chapter_id == Chapter.id)
        .where(Chapter.project_id == project_id)
        .order_by(Scene.story_order)
    )
    for scene in scenes_res.scalars().all():
        await run_scene_continuity_lint(db, project_id, scene)
    await db.commit()

    all_res = await db.execute(
        select(ContinuityFinding)
        .where(ContinuityFinding.project_id == project_id)
        .order_by(ContinuityFinding.created_at.desc())
    )
    return [ContinuityFindingRead.model_validate(f) for f in all_res.scalars().all()]


@router.patch("/continuity/{finding_id}", response_model=ContinuityFindingRead)
async def resolve_continuity_finding(
    project_id: UUID,
    finding_id: UUID,
    payload: ContinuityResolution,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ContinuityFindingRead:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(ContinuityFinding).where(
            ContinuityFinding.id == finding_id,
            ContinuityFinding.project_id == project_id,
        )
    )
    finding = res.scalar_one_or_none()
    if finding is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Continuity finding not found."
        )
    finding.resolution_status = payload.resolution_status
    await db.commit()
    await db.refresh(finding)
    return ContinuityFindingRead.model_validate(finding)
