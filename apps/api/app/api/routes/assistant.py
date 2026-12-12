from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user, get_owned_project
from app.db.session import get_db
from app.models.intelligence import CanonProposal
from app.models.project import Chapter, Scene, SceneBeat, SceneVersion
from app.models.story_bible import EntityRelationship, StoryEntity, TemporalState
from app.models.user import User
from app.schemas.assistant import AssistantRequest, AssistantResponse
from app.services.assistant import run_socratic_assistant
from app.services.continuity import run_scene_continuity_lint
from app.services.retrieval import index_scene_chunks

router = APIRouter(prefix="/projects/{project_id}", tags=["Socratic AI & Benchmark"])


@router.post("/assistant/guide", response_model=AssistantResponse)
async def socratic_guide(
    project_id: UUID,
    payload: AssistantRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AssistantResponse:
    """Provide Zero-Ghostwriting Socratic, structural, or diagnostic assistance."""
    project = await get_owned_project(project_id, current_user, db)
    scene: Scene | None = None
    if payload.scene_id:
        res = await db.execute(
            select(Scene)
            .join(Chapter, Scene.chapter_id == Chapter.id)
            .where(Scene.id == payload.scene_id, Chapter.project_id == project_id)
        )
        scene = res.scalar_one_or_none()
        if scene is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found.")

    return await run_socratic_assistant(db=db, project=project, request=payload, scene=scene)


@router.post("/seed-benchmark")
async def seed_benchmark_novel(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Populate a workspace with the 'Ashes of the Iron Oath' continuity benchmark scenario."""
    project = await get_owned_project(project_id, current_user, db)
    project.title = "Ashes of the Iron Oath (Benchmark)"
    project.genre = "Dark Fantasy Mystery"
    project.premise = (
        "An exiled archivist must uncover who forged a royal treaty while hiding a stolen relic "
        "in a city governed by memory-bound oaths."
    )
    project.current_phase = "drafting"

    arjun = StoryEntity(
        project_id=project_id,
        entity_type="character",
        name="Arjun",
        aliases=["The Archivist"],
        summary="Former royal clerk exiled after questioning the Ash Treaty.",
        attributes={"flaw": "Secretive distrust", "goal": "Clear his sister's name"},
        canon_status="confirmed",
    )
    vane = StoryEntity(
        project_id=project_id,
        entity_type="character",
        name="Captain Vane",
        aliases=["Vane"],
        summary="Harbor Watch commander enforcing contraband confiscations.",
        attributes={"faction": "Harbor Watch", "stance": "Suspicious of Arjun"},
        canon_status="confirmed",
    )
    dagger = StoryEntity(
        project_id=project_id,
        entity_type="object",
        name="Iron Dagger",
        aliases=["obsidian-hilted dagger", "iron blade"],
        summary="Heirloom blade etched with pre-treaty runes.",
        attributes={"status": "Evidence piece"},
        canon_status="confirmed",
    )
    society = StoryEntity(
        project_id=project_id,
        entity_type="faction",
        name="Cinder Synod",
        aliases=["the secret society", "Synod"],
        summary="Clandestine guild manipulating harbor trade and forged seals.",
        attributes={"visibility": "Hidden from protagonist until Ch 12"},
        canon_status="confirmed",
    )
    citadel = StoryEntity(
        project_id=project_id,
        entity_type="location",
        name="Saltgate Watch",
        aliases=["harbor gate"],
        summary="Sea-fogged stone checkpoint guarding the lower wards.",
        canon_status="confirmed",
    )
    db.add_all([arjun, vane, dagger, society, citadel])
    await db.flush()

    db.add_all(
        [
            EntityRelationship(
                project_id=project_id,
                source_entity_id=arjun.id,
                target_entity_id=vane.id,
                relation_type="RIVAL_OF",
                description="Vane arrested Arjun at Saltgate in Chapter 3.",
            ),
            EntityRelationship(
                project_id=project_id,
                source_entity_id=vane.id,
                target_entity_id=citadel.id,
                relation_type="COMMANDS",
                description="Commands Harbor Watch patrol at Saltgate Watch.",
            ),
        ]
    )

    ch3 = Chapter(
        project_id=project_id,
        act_number=1,
        sort_order=2,
        title="Chapter 3: The Saltgate Search",
        summary="Captain Vane confiscates Arjun's heirloom Iron Dagger at the checkpoint.",
    )
    ch8 = Chapter(
        project_id=project_id,
        act_number=2,
        sort_order=3,
        title="Chapter 8: The Ash Market",
        summary="Arjun confronts a smuggler — intentionally planted dagger contradiction.",
    )
    db.add_all([ch3, ch8])
    await db.flush()

    sc3_2 = Scene(
        chapter_id=ch3.id,
        sort_order=1,
        story_order=320,
        title="Scene 2: Confiscation at the Gate",
        pov_character="Arjun",
        location_name="Saltgate Watch",
        content_markdown=(
            "Sea fog clung to the lantern iron along Saltgate Watch. Captain Vane held out an "
            "open leather satchel without blinking. Arjun unbuckled his belt and surrendered the "
            "Iron Dagger; Vane dropped the blade into the lockbox and snapped the brass clasp shut."
        ),
        word_count=46,
    )
    sc8_1 = Scene(
        chapter_id=ch8.id,
        sort_order=1,
        story_order=810,
        title="Scene 1: Shadows Beneath the Arch",
        pov_character="Arjun",
        location_name="Ash Market",
        content_markdown=(
            "The rain hammered the canvas stalls of the Ash Market. Arjun stepped out from behind "
            "the spice crates and drew the Iron Dagger from his cloak, watching the lantern light "
            "catch its rune-etched edge before invoking the Cinder Synod."
        ),
        word_count=42,
    )
    db.add_all([sc3_2, sc8_1])
    await db.flush()

    for sc in (sc3_2, sc8_1):
        db.add(
            SceneVersion(
                scene_id=sc.id,
                version_number=1,
                title=sc.title,
                content_markdown=sc.content_markdown,
                word_count=sc.word_count,
                note="Benchmark initial import",
            )
        )

    db.add_all(
        [
            TemporalState(
                project_id=project_id,
                subject_entity_id=arjun.id,
                predicate="possession_status",
                object_entity_id=dagger.id,
                state_value="confiscated by Captain Vane",
                valid_from_order=320,
                valid_until_order=1600,
                valid_from_label="Chapter 3, Scene 2",
                valid_until_label="Chapter 16",
                evidence_scene_id=sc3_2.id,
                evidence_quote="Arjun unbuckled his belt and surrendered the Iron Dagger.",
                canon_status="confirmed",
            ),
            TemporalState(
                project_id=project_id,
                subject_entity_id=arjun.id,
                predicate="knows",
                object_entity_id=society.id,
                state_value="Learns the Cinder Synod exists",
                valid_from_order=1200,
                valid_from_label="Chapter 12, Scene 1",
                canon_status="confirmed",
            ),
            SceneBeat(
                project_id=project_id,
                chapter_id=ch3.id,
                scene_id=sc3_2.id,
                framework="Three-Act",
                act_number=1,
                sort_order=1,
                title="Checkpoint Humiliation",
                pov_character="Arjun",
                location_name="Saltgate Watch",
                objective="Strip Arjun of his only family defense before entering the city.",
                character_goal="Slip past the watch unnoticed.",
                conflict="Vane recognizes the royal archive seal.",
                stakes="Losing the blade weakens his leverage with the smugglers.",
                emotional_intention="Simmering helplessness",
                outcome="Disaster — Iron Dagger confiscated.",
                pacing_intention="Tense",
            ),
            SceneBeat(
                project_id=project_id,
                chapter_id=ch8.id,
                scene_id=sc8_1.id,
                framework="Three-Act",
                act_number=2,
                sort_order=2,
                title="Ash Market Ambush",
                pov_character="Arjun",
                location_name="Ash Market",
                objective="Test continuity guard against confiscated dagger & secret society.",
                character_goal="Force information from the courier.",
                conflict="Courier threatens exposure.",
                stakes="Identity compromise.",
                emotional_intention="Desperation",
                outcome="Triggers continuity alerts for review.",
                pacing_intention="Escalating",
            ),
            CanonProposal(
                project_id=project_id,
                proposal_type="entity_create",
                title="Proposed Location: Ash Market",
                payload={
                    "entity_type": "location",
                    "name": "Ash Market",
                    "summary": "Covered night bazaar frequented by ward smugglers.",
                    "attributes": {"ward": "Lower Docks"},
                },
                evidence_quote="The rain hammered the canvas stalls of the Ash Market.",
                source_scene_id=sc8_1.id,
                status="pending",
            ),
        ]
    )

    await index_scene_chunks(db, project_id, sc3_2)
    await index_scene_chunks(db, project_id, sc8_1)
    await run_scene_continuity_lint(db, project_id, sc3_2)
    await run_scene_continuity_lint(db, project_id, sc8_1)
    await db.commit()
    return {"status": "seeded", "project_title": project.title}
