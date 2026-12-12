from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ProjectCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    subtitle: str | None = Field(default=None, max_length=240)
    genre: str = Field(default="Speculative Fiction", max_length=120)
    subgenres: list[str] = Field(default_factory=list)
    target_audience: str = Field(default="Adult", max_length=120)
    target_word_count: int = Field(default=80000, ge=1000, le=500000)
    premise: str = ""


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    subtitle: str | None = Field(default=None, max_length=240)
    genre: str | None = Field(default=None, max_length=120)
    subgenres: list[str] | None = None
    target_audience: str | None = None
    target_word_count: int | None = Field(default=None, ge=1000, le=500000)
    premise: str | None = None
    current_phase: str | None = None
    phase_seed_data: dict[str, Any] | None = None


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    title: str
    subtitle: str | None
    genre: str
    subgenres: list[str]
    target_audience: str
    target_word_count: int
    premise: str
    current_phase: str
    voice_profile: dict[str, Any]
    phase_seed_data: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class ChapterCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    act_number: int = Field(default=1, ge=1, le=10)
    sort_order: int | None = None
    summary: str = ""


class ChapterUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    act_number: int | None = Field(default=None, ge=1, le=10)
    sort_order: int | None = None
    summary: str | None = None


class SceneCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    sort_order: int | None = None
    story_order: int | None = None
    content_markdown: str = ""
    pov_character: str | None = None
    location_name: str | None = None


class SceneUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    sort_order: int | None = None
    story_order: int | None = None
    content_markdown: str | None = None
    content_json: dict[str, Any] | None = None
    is_locked: bool | None = None
    pov_character: str | None = None
    location_name: str | None = None
    create_snapshot: bool = False
    snapshot_note: str = "Manual snapshot"


class SceneVersionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    scene_id: UUID
    version_number: int
    title: str
    content_markdown: str
    word_count: int
    note: str
    created_at: datetime


class SceneRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    chapter_id: UUID
    sort_order: int
    story_order: int
    title: str
    content_markdown: str
    content_json: dict[str, Any] | None
    word_count: int
    is_locked: bool
    summary: str
    pov_character: str | None
    location_name: str | None
    created_at: datetime
    updated_at: datetime


class ChapterWithScenesRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    act_number: int
    sort_order: int
    title: str
    summary: str
    summary_stale: bool
    scenes: list[SceneRead] = Field(default_factory=list)


class SceneBeatCreate(BaseModel):
    chapter_id: UUID | None = None
    scene_id: UUID | None = None
    framework: str = "Three-Act"
    act_number: int = Field(default=1, ge=1, le=10)
    sort_order: int | None = None
    title: str = Field(min_length=1, max_length=240)
    pov_character: str = ""
    location_name: str = ""
    objective: str = ""
    character_goal: str = ""
    conflict: str = ""
    stakes: str = ""
    emotional_intention: str = ""
    outcome: str = ""
    pacing_intention: str = "Rising"


class SceneBeatUpdate(BaseModel):
    chapter_id: UUID | None = None
    scene_id: UUID | None = None
    framework: str | None = None
    act_number: int | None = Field(default=None, ge=1, le=10)
    sort_order: int | None = None
    title: str | None = Field(default=None, min_length=1, max_length=240)
    pov_character: str | None = None
    location_name: str | None = None
    objective: str | None = None
    character_goal: str | None = None
    conflict: str | None = None
    stakes: str | None = None
    emotional_intention: str | None = None
    outcome: str | None = None
    pacing_intention: str | None = None
    canon_status: str | None = None


class SceneBeatRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    chapter_id: UUID | None
    scene_id: UUID | None
    framework: str
    act_number: int
    sort_order: int
    title: str
    pov_character: str
    location_name: str
    objective: str
    character_goal: str
    conflict: str
    stakes: str
    emotional_intention: str
    outcome: str
    pacing_intention: str
    canon_status: str
