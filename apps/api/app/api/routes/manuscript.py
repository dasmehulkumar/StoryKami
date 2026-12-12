from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user, get_owned_project
from app.db.session import get_db
from app.models.project import Chapter, Scene, SceneVersion
from app.models.user import User
from app.schemas.project import (
    ChapterCreate,
    ChapterUpdate,
    ChapterWithScenesRead,
    SceneCreate,
    SceneRead,
    SceneUpdate,
    SceneVersionRead,
)
from app.services.continuity import run_scene_continuity_lint
from app.services.retrieval import index_scene_chunks

router = APIRouter(tags=["Manuscript"])


def _count_words(text: str) -> int:
    return len([w for w in text.split() if w.strip()])


async def _get_owned_chapter(
    chapter_id: UUID,
    user: User,
    db: AsyncSession,
) -> Chapter:
    res = await db.execute(select(Chapter).where(Chapter.id == chapter_id))
    chapter = res.scalar_one_or_none()
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")
    await get_owned_project(chapter.project_id, user, db)
    return chapter


async def _get_owned_scene(
    scene_id: UUID,
    user: User,
    db: AsyncSession,
) -> tuple[Scene, Chapter]:
    res = await db.execute(select(Scene).where(Scene.id == scene_id))
    scene = res.scalar_one_or_none()
    if scene is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found.")
    chapter = await _get_owned_chapter(scene.chapter_id, user, db)
    return scene, chapter


@router.get("/projects/{project_id}/manuscript", response_model=list[ChapterWithScenesRead])
async def get_manuscript_tree(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ChapterWithScenesRead]:
    """Return full chapter-and-scene outline tree for the Writer's IDE binder."""
    await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(Chapter)
        .options(selectinload(Chapter.scenes))
        .where(Chapter.project_id == project_id)
        .order_by(Chapter.sort_order)
    )
    chapters = res.scalars().all()
    return [ChapterWithScenesRead.model_validate(ch) for ch in chapters]


@router.post(
    "/projects/{project_id}/chapters",
    response_model=ChapterWithScenesRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_chapter(
    project_id: UUID,
    payload: ChapterCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ChapterWithScenesRead:
    await get_owned_project(project_id, current_user, db)
    existing = await db.execute(select(Chapter).where(Chapter.project_id == project_id))
    next_order = payload.sort_order or (len(existing.scalars().all()) + 1)

    chapter = Chapter(
        project_id=project_id,
        act_number=payload.act_number,
        sort_order=next_order,
        title=payload.title.strip(),
        summary=payload.summary,
    )
    db.add(chapter)
    await db.commit()
    res = await db.execute(
        select(Chapter).options(selectinload(Chapter.scenes)).where(Chapter.id == chapter.id)
    )
    return ChapterWithScenesRead.model_validate(res.scalar_one())


@router.patch("/chapters/{chapter_id}", response_model=ChapterWithScenesRead)
async def update_chapter(
    chapter_id: UUID,
    payload: ChapterUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ChapterWithScenesRead:
    chapter = await _get_owned_chapter(chapter_id, current_user, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(chapter, field, value)
    await db.commit()
    res = await db.execute(
        select(Chapter).options(selectinload(Chapter.scenes)).where(Chapter.id == chapter.id)
    )
    return ChapterWithScenesRead.model_validate(res.scalar_one())


@router.delete("/chapters/{chapter_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_chapter(
    chapter_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    chapter = await _get_owned_chapter(chapter_id, current_user, db)
    await db.delete(chapter)
    await db.commit()


@router.post(
    "/chapters/{chapter_id}/scenes",
    response_model=SceneRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_scene(
    chapter_id: UUID,
    payload: SceneCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SceneRead:
    chapter = await _get_owned_chapter(chapter_id, current_user, db)
    existing = await db.execute(select(Scene).where(Scene.chapter_id == chapter_id))
    count = len(existing.scalars().all())
    sort_order = payload.sort_order or (count + 1)
    story_order = payload.story_order or (chapter.sort_order * 100 + sort_order * 10)

    scene = Scene(
        chapter_id=chapter_id,
        sort_order=sort_order,
        story_order=story_order,
        title=payload.title.strip(),
        content_markdown=payload.content_markdown,
        word_count=_count_words(payload.content_markdown),
        pov_character=payload.pov_character,
        location_name=payload.location_name,
    )
    db.add(scene)
    await db.flush()

    db.add(
        SceneVersion(
            scene_id=scene.id,
            version_number=1,
            title=scene.title,
            content_markdown=scene.content_markdown,
            word_count=scene.word_count,
            note="Initial scene creation",
        )
    )
    await index_scene_chunks(db, chapter.project_id, scene)
    await run_scene_continuity_lint(db, chapter.project_id, scene)
    await db.commit()
    await db.refresh(scene)
    return SceneRead.model_validate(scene)


@router.patch("/scenes/{scene_id}", response_model=SceneRead)
async def update_scene(
    scene_id: UUID,
    payload: SceneUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SceneRead:
    """Autosave or update scene prose, preserving lock protection and optional snapshots."""
    scene, chapter = await _get_owned_scene(scene_id, current_user, db)
    updates = payload.model_dump(exclude_unset=True)
    create_snapshot = updates.pop("create_snapshot", False)
    snapshot_note = updates.pop("snapshot_note", "Manual snapshot")

    # Enforce scene locking unless the user is explicitly toggling the lock flag.
    content_modifying_keys = {"content_markdown", "content_json", "title"}
    if scene.is_locked and (set(updates.keys()) & content_modifying_keys):
        if updates.get("is_locked") is not False:
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail="Scene is locked. Unlock the scene before editing its prose.",
            )

    content_changed = (
        "content_markdown" in updates and updates["content_markdown"] != scene.content_markdown
    )
    for field, value in updates.items():
        setattr(scene, field, value)

    if "content_markdown" in updates:
        scene.word_count = _count_words(scene.content_markdown)

    if content_changed:
        chapter.summary_stale = True
        await index_scene_chunks(db, chapter.project_id, scene)
        await run_scene_continuity_lint(db, chapter.project_id, scene)

    if create_snapshot or content_changed:
        versions_res = await db.execute(
            select(SceneVersion)
            .where(SceneVersion.scene_id == scene.id)
            .order_by(SceneVersion.version_number.desc())
        )
        latest = versions_res.scalars().first()
        next_ver = (latest.version_number + 1) if latest else 1
        # Avoid flooding version history on identical text unless explicit snapshot requested.
        if create_snapshot or latest is None or latest.content_markdown != scene.content_markdown:
            db.add(
                SceneVersion(
                    scene_id=scene.id,
                    version_number=next_ver,
                    title=scene.title,
                    content_markdown=scene.content_markdown,
                    word_count=scene.word_count,
                    note=snapshot_note if create_snapshot else "Autosave revision",
                )
            )

    await db.commit()
    await db.refresh(scene)
    return SceneRead.model_validate(scene)


@router.get("/scenes/{scene_id}/versions", response_model=list[SceneVersionRead])
async def list_scene_versions(
    scene_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[SceneVersionRead]:
    scene, _ = await _get_owned_scene(scene_id, current_user, db)
    res = await db.execute(
        select(SceneVersion)
        .where(SceneVersion.scene_id == scene.id)
        .order_by(SceneVersion.version_number.desc())
    )
    return [SceneVersionRead.model_validate(v) for v in res.scalars().all()]


@router.post("/scenes/{scene_id}/versions/{version_id}/restore", response_model=SceneRead)
async def restore_scene_version(
    scene_id: UUID,
    version_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SceneRead:
    """Restore an immutable prior version while safely snapshotting the pre-restore state."""
    scene, chapter = await _get_owned_scene(scene_id, current_user, db)
    if scene.is_locked:
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="Unlock the scene before restoring a prior version.",
        )

    ver_res = await db.execute(
        select(SceneVersion).where(SceneVersion.id == version_id, SceneVersion.scene_id == scene.id)
    )
    target = ver_res.scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found.")

    latest_res = await db.execute(
        select(SceneVersion)
        .where(SceneVersion.scene_id == scene.id)
        .order_by(SceneVersion.version_number.desc())
    )
    latest = latest_res.scalars().first()
    next_ver = (latest.version_number + 1) if latest else 1

    scene.title = target.title
    scene.content_markdown = target.content_markdown
    scene.word_count = target.word_count

    db.add(
        SceneVersion(
            scene_id=scene.id,
            version_number=next_ver,
            title=scene.title,
            content_markdown=scene.content_markdown,
            word_count=scene.word_count,
            note=f"Restored from v{target.version_number}",
        )
    )
    await index_scene_chunks(db, chapter.project_id, scene)
    await run_scene_continuity_lint(db, chapter.project_id, scene)
    await db.commit()
    await db.refresh(scene)
    return SceneRead.model_validate(scene)


@router.get("/projects/{project_id}/export/markdown")
async def export_manuscript_markdown(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Export the author's complete manuscript in Markdown preserving 100% of human prose."""
    project = await get_owned_project(project_id, current_user, db)
    res = await db.execute(
        select(Chapter)
        .options(selectinload(Chapter.scenes))
        .where(Chapter.project_id == project_id)
        .order_by(Chapter.sort_order)
    )
    chapters = res.scalars().all()

    parts = [f"# {project.title}\n"]
    if project.subtitle:
        parts.append(f"*{project.subtitle}*\n")
    for ch in chapters:
        parts.append(f"\n---\n\n## {ch.title}\n")
        for sc in ch.scenes:
            parts.append(f"\n### {sc.title}\n\n{sc.content_markdown.strip()}\n")

    markdown_body = "\n".join(parts)
    filename = project.title.lower().replace(" ", "_") or "manuscript"
    return Response(
        content=markdown_body,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}.md"'},
    )
