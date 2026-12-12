from enum import StrEnum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class TaskMode(StrEnum):
    SEED_PROFILER = "seed_profiler"
    THREE_DOOR_UNBLOCK = "three_door_unblock"
    SENSORY_SUBTEXT_CHECK = "sensory_subtext_check"
    CHARACTER_ANALYSIS = "character_analysis"
    WORLDBUILDING_CRITIQUE = "worldbuilding_critique"
    SCENE_BEAT_GUIDANCE = "scene_beat_guidance"
    SOCRATIC_QA = "socratic_qa"
    MANUSCRIPT_SUMMARY = "manuscript_summary"
    PUBLISHING_BLURB = "publishing_blurb"
    SYNOPSIS = "synopsis"
    QUERY_LETTER = "query_letter"


class AssistantRequest(BaseModel):
    task_mode: TaskMode = TaskMode.SOCRATIC_QA
    prompt: str = Field(min_length=2, max_length=4000)
    context_pillar: str | None = Field(default=None, max_length=64)
    scene_id: UUID | None = None
    highlighted_text: str | None = Field(default=None, max_length=4000)
    max_story_order: int | None = Field(default=None, ge=0)


class EvidenceCitation(BaseModel):
    source_type: str
    label: str
    excerpt: str


class AssistantResponse(BaseModel):
    task_mode: TaskMode
    policy_status: str
    policy_notice: str | None = None
    ghostwriting_blocked: bool = False
    evidence_status: str
    citations: list[EvidenceCitation] = Field(default_factory=list)
    structured_guidance: dict[str, Any]
    model_used: str
