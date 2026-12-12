from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

CanonStatus = Literal["confirmed", "proposed", "inferred", "disputed", "deprecated"]
EntityType = Literal[
    "character",
    "location",
    "faction",
    "object",
    "event",
    "magic_system",
    "tech_system",
    "theme",
    "narrative_promise",
]


class StoryEntityCreate(BaseModel):
    entity_type: EntityType
    name: str = Field(min_length=1, max_length=200)
    aliases: list[str] = Field(default_factory=list)
    summary: str = ""
    attributes: dict[str, Any] = Field(default_factory=dict)
    canon_status: CanonStatus = "confirmed"


class StoryEntityUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    aliases: list[str] | None = None
    summary: str | None = None
    attributes: dict[str, Any] | None = None
    canon_status: CanonStatus | None = None


class StoryEntityRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    entity_type: str
    name: str
    aliases: list[str]
    summary: str
    attributes: dict[str, Any]
    canon_status: str
    first_appearance_order: int | None
    last_appearance_order: int | None
    created_at: datetime
    updated_at: datetime


class RelationshipCreate(BaseModel):
    source_entity_id: UUID
    target_entity_id: UUID
    relation_type: str = Field(min_length=1, max_length=80)
    description: str = ""
    canon_status: CanonStatus = "confirmed"


class RelationshipRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    source_entity_id: UUID
    target_entity_id: UUID
    relation_type: str
    description: str
    canon_status: str


class TemporalStateCreate(BaseModel):
    subject_entity_id: UUID
    predicate: str = Field(min_length=1, max_length=80)
    object_entity_id: UUID | None = None
    state_value: str = ""
    valid_from_order: int = Field(default=0, ge=0)
    valid_until_order: int | None = Field(default=None, ge=0)
    valid_from_label: str = "Opening"
    valid_until_label: str | None = None
    evidence_scene_id: UUID | None = None
    evidence_quote: str = ""
    canon_status: CanonStatus = "confirmed"


class TemporalStateRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    subject_entity_id: UUID
    predicate: str
    object_entity_id: UUID | None
    state_value: str
    valid_from_order: int
    valid_until_order: int | None
    valid_from_label: str
    valid_until_label: str | None
    evidence_scene_id: UUID | None
    evidence_quote: str
    canon_status: str


class CanonProposalCreate(BaseModel):
    proposal_type: str = "entity_update"
    title: str = Field(min_length=1, max_length=240)
    payload: dict[str, Any] = Field(default_factory=dict)
    evidence_quote: str = ""
    source_scene_id: UUID | None = None


class CanonProposalRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    proposal_type: str
    title: str
    payload: dict[str, Any]
    evidence_quote: str
    source_scene_id: UUID | None
    status: str
    created_at: datetime


class CanonProposalDecision(BaseModel):
    decision: Literal["approve", "reject"]
    edited_payload: dict[str, Any] | None = None


class ContinuityFindingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    scene_id: UUID
    finding_type: str
    severity: str
    confidence: float
    conflicting_statement: str
    supporting_evidence: str
    source_reference: str
    possible_explanation: str
    resolution_status: str
    created_at: datetime


class ContinuityResolution(BaseModel):
    resolution_status: Literal[
        "confirmed_intentional",
        "explanation_added",
        "canon_updated",
        "marked_unresolved",
        "dismissed",
    ]
