from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, get_owned_project
from app.db.session import get_db
from app.models.project import Chapter, Project, Scene, SceneBeat, SceneVersion
from app.models.story_bible import StoryEntity
from app.models.user import User
from app.schemas.project import (
    ProjectCreate,
    ProjectRead,
    ProjectUpdate,
    SceneBeatCreate,
    SceneBeatRead,
    SceneBeatUpdate,
    SceneRead,
)

router = APIRouter(prefix="/projects", tags=["Projects & Outlining"])


@router.get("", response_model=list[ProjectRead])
async def list_projects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ProjectRead]:
    """List all novel projects owned by the authenticated author."""
    result = await db.execute(
        select(Project)
        .where(Project.owner_id == current_user.id)
        .order_by(Project.updated_at.desc())
    )
    return [ProjectRead.model_validate(p) for p in result.scalars().all()]


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectRead:
    """Create a new novel workspace isolated to the current user."""
    project = Project(
        owner_id=current_user.id,
        title=payload.title.strip(),
        subtitle=payload.subtitle,
        genre=payload.genre,
        subgenres=payload.subgenres,
        target_audience=payload.target_audience,
        target_word_count=payload.target_word_count,
        premise=payload.premise,
    )
    db.add(project)
    await db.flush()

    # Provision starter Chapter 1 so author can immediately begin organizing or drafting.
    starter_chapter = Chapter(
        project_id=project.id,
        act_number=1,
        sort_order=1,
        title="Chapter 1",
    )
    db.add(starter_chapter)
    await db.commit()
    await db.refresh(project)
    return ProjectRead.model_validate(project)


@router.get("/{project_id}", response_model=ProjectRead)
async def get_project(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectRead:
    project = await get_owned_project(project_id, current_user, db)
    return ProjectRead.model_validate(project)


@router.patch("/{project_id}", response_model=ProjectRead)
async def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectRead:
    project = await get_owned_project(project_id, current_user, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    await db.commit()
    await db.refresh(project)
    return ProjectRead.model_validate(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    project = await get_owned_project(project_id, current_user, db)
    await db.delete(project)
    await db.commit()


# --- Phase 4: Scene Beat Board ---


@router.get("/{project_id}/beats", response_model=list[SceneBeatRead])
async def list_beats(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[SceneBeatRead]:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(SceneBeat)
        .where(SceneBeat.project_id == project_id)
        .order_by(SceneBeat.act_number, SceneBeat.sort_order)
    )
    return [SceneBeatRead.model_validate(b) for b in res.scalars().all()]


@router.post(
    "/{project_id}/beats", response_model=SceneBeatRead, status_code=status.HTTP_201_CREATED
)
async def create_beat(
    project_id: UUID,
    payload: SceneBeatCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SceneBeatRead:
    await get_owned_project(project_id, current_user, db)
    existing = await db.execute(select(SceneBeat).where(SceneBeat.project_id == project_id))
    next_order = payload.sort_order or (len(existing.scalars().all()) + 1)
    beat = SceneBeat(
        project_id=project_id,
        chapter_id=payload.chapter_id,
        scene_id=payload.scene_id,
        framework=payload.framework,
        act_number=payload.act_number,
        sort_order=next_order,
        title=payload.title,
        pov_character=payload.pov_character,
        location_name=payload.location_name,
        objective=payload.objective,
        character_goal=payload.character_goal,
        conflict=payload.conflict,
        stakes=payload.stakes,
        emotional_intention=payload.emotional_intention,
        outcome=payload.outcome,
        pacing_intention=payload.pacing_intention,
    )
    db.add(beat)
    await db.commit()
    await db.refresh(beat)
    return SceneBeatRead.model_validate(beat)


@router.patch("/{project_id}/beats/{beat_id}", response_model=SceneBeatRead)
async def update_beat(
    project_id: UUID,
    beat_id: UUID,
    payload: SceneBeatUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SceneBeatRead:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(SceneBeat).where(SceneBeat.id == beat_id, SceneBeat.project_id == project_id)
    )
    beat = res.scalar_one_or_none()
    if beat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene beat not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(beat, field, value)
    await db.commit()
    await db.refresh(beat)
    return SceneBeatRead.model_validate(beat)


@router.delete("/{project_id}/beats/{beat_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_beat(
    project_id: UUID,
    beat_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(SceneBeat).where(SceneBeat.id == beat_id, SceneBeat.project_id == project_id)
    )
    beat = res.scalar_one_or_none()
    if beat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene beat not found.")
    await db.delete(beat)
    await db.commit()


@router.post("/{project_id}/beats/{beat_id}/promote", response_model=SceneRead)
async def promote_beat_to_scene(
    project_id: UUID,
    beat_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SceneRead:
    """Link an outline beat card to a draftable manuscript scene in one click."""
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(SceneBeat).where(SceneBeat.id == beat_id, SceneBeat.project_id == project_id)
    )
    beat = res.scalar_one_or_none()
    if beat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene beat not found.")

    if beat.scene_id:
        existing_scene_res = await db.execute(select(Scene).where(Scene.id == beat.scene_id))
        existing_scene = existing_scene_res.scalar_one_or_none()
        if existing_scene is not None:
            return SceneRead.model_validate(existing_scene)

    target_chapter: Chapter | None = None
    if beat.chapter_id:
        ch_res = await db.execute(select(Chapter).where(Chapter.id == beat.chapter_id))
        target_chapter = ch_res.scalar_one_or_none()

    if target_chapter is None:
        ch_res = await db.execute(
            select(Chapter)
            .where(Chapter.project_id == project_id, Chapter.act_number == beat.act_number)
            .order_by(Chapter.sort_order)
        )
        target_chapter = ch_res.scalars().first()

    if target_chapter is None:
        all_ch = (
            (
                await db.execute(
                    select(Chapter)
                    .where(Chapter.project_id == project_id)
                    .order_by(Chapter.sort_order)
                )
            )
            .scalars()
            .all()
        )
        target_chapter = Chapter(
            project_id=project_id,
            act_number=beat.act_number,
            sort_order=len(all_ch) + 1,
            title=f"Chapter {len(all_ch) + 1}",
        )
        db.add(target_chapter)
        await db.flush()

    existing_scenes = (
        (await db.execute(select(Scene).where(Scene.chapter_id == target_chapter.id)))
        .scalars()
        .all()
    )
    next_sort = len(existing_scenes) + 1
    scene = Scene(
        chapter_id=target_chapter.id,
        sort_order=next_sort,
        story_order=target_chapter.sort_order * 100 + next_sort * 10,
        title=beat.title,
        pov_character=beat.pov_character or None,
        location_name=beat.location_name or None,
        summary=beat.objective or "",
        content_markdown="",
        word_count=0,
    )
    db.add(scene)
    await db.flush()

    db.add(
        SceneVersion(
            scene_id=scene.id,
            version_number=1,
            title=scene.title,
            content_markdown="",
            word_count=0,
            note=f"Promoted from beat '{beat.title}'",
        )
    )
    beat.chapter_id = target_chapter.id
    beat.scene_id = scene.id
    await db.commit()
    await db.refresh(scene)
    return SceneRead.model_validate(scene)


@router.get("/{project_id}/timeline-anchors")
async def list_timeline_anchors(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, object]]:
    """Return human-readable chapter/scene checkpoints ordered chronologically."""
    await get_owned_project(project_id, current_user, db)
    rows = (
        await db.execute(
            select(Scene, Chapter)
            .join(Chapter, Scene.chapter_id == Chapter.id)
            .where(Chapter.project_id == project_id)
            .order_by(Scene.story_order, Chapter.sort_order, Scene.sort_order)
        )
    ).all()
    return [
        {
            "scene_id": str(scene.id),
            "chapter_id": str(chapter.id),
            "chapter_title": chapter.title,
            "scene_title": scene.title,
            "label": f"{chapter.title} · {scene.title}",
            "story_order": scene.story_order,
        }
        for scene, chapter in rows
    ]


# --- Phase 6 Preview: Manuscript Diagnostics ---


@router.get("/{project_id}/analytics")
async def get_manuscript_analytics(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    """Compute descriptive pacing, word counts, and character screen-time metrics."""
    project = await get_owned_project(project_id, current_user, db)
    chapters_res = await db.execute(
        select(Chapter)
        .options(selectinload(Chapter.scenes))
        .where(Chapter.project_id == project_id)
        .order_by(Chapter.sort_order)
    )
    chapters = list(chapters_res.scalars().all())

    entities_res = await db.execute(
        select(StoryEntity).where(
            StoryEntity.project_id == project_id, StoryEntity.entity_type == "character"
        )
    )
    characters = list(entities_res.scalars().all())

    total_words = 0
    chapter_pacing = []
    character_screen_time = {char.name: 0 for char in characters}

    for chapter in chapters:
        chapter_words = 0
        dialogue_lines = 0
        total_lines = 0
        for scene in chapter.scenes:
            chapter_words += scene.word_count
            lines = [ln.strip() for ln in scene.content_markdown.splitlines() if ln.strip()]
            total_lines += len(lines)
            dialogue_lines += sum(1 for ln in lines if '"' in ln or "\u201c" in ln)
            prose_lower = scene.content_markdown.lower()
            for char in characters:
                if char.name.lower() in prose_lower:
                    character_screen_time[char.name] += 1

        total_words += chapter_words
        dialogue_ratio = round((dialogue_lines / total_lines), 2) if total_lines else 0.0
        chapter_pacing.append(
            {
                "chapter_id": str(chapter.id),
                "title": chapter.title,
                "word_count": chapter_words,
                "scene_count": len(chapter.scenes),
                "dialogue_ratio": dialogue_ratio,
                "exposition_ratio": round(1.0 - dialogue_ratio, 2) if total_lines else 0.0,
            }
        )

    return {
        "project_id": str(project.id),
        "total_words": total_words,
        "target_word_count": project.target_word_count,
        "completion_pct": min(100.0, round((total_words / project.target_word_count) * 100, 1)),
        "chapter_pacing": chapter_pacing,
        "character_scene_appearances": character_screen_time,
    }
