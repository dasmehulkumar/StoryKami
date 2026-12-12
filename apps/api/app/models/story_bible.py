from typing import Any
from uuid import UUID

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class StoryEntity(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Persistent Story Bible entity (character, location, faction, object, event, rule, theme)."""

    __tablename__ = "story_entities"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    entity_type: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    aliases: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    attributes: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    canon_status: Mapped[str] = mapped_column(
        String(32), default="confirmed", index=True, nullable=False
    )
    first_appearance_order: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_appearance_order: Mapped[int | None] = mapped_column(Integer, nullable=True)

    project = relationship("Project", back_populates="entities")


class EntityRelationship(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Explicit Story Bible relationship edge rendered in React Flow."""

    __tablename__ = "entity_relationships"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    source_entity_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("story_entities.id", ondelete="CASCADE"), nullable=False
    )
    target_entity_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("story_entities.id", ondelete="CASCADE"), nullable=False
    )
    relation_type: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    canon_status: Mapped[str] = mapped_column(String(32), default="confirmed", nullable=False)


class TemporalState(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Historical state transition preserving timeline sequence (not just latest state)."""

    __tablename__ = "temporal_states"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    subject_entity_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("story_entities.id", ondelete="CASCADE"), nullable=False
    )
    predicate: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    object_entity_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("story_entities.id", ondelete="SET NULL"), nullable=True
    )
    state_value: Mapped[str] = mapped_column(Text, default="", nullable=False)
    valid_from_order: Mapped[int] = mapped_column(Integer, default=0, index=True, nullable=False)
    valid_until_order: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    valid_from_label: Mapped[str] = mapped_column(String(120), default="Opening", nullable=False)
    valid_until_label: Mapped[str | None] = mapped_column(String(120), nullable=True)
    evidence_scene_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="SET NULL"), nullable=True
    )
    evidence_quote: Mapped[str] = mapped_column(Text, default="", nullable=False)
    canon_status: Mapped[str] = mapped_column(String(32), default="confirmed", nullable=False)


class NarrativePromise(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Chekhov's Guns and unresolved plot promises tracked across the manuscript."""

    __tablename__ = "narrative_promises"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    planted_scene_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="SET NULL"), nullable=True
    )
    payoff_scene_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(32), default="open", nullable=False)
