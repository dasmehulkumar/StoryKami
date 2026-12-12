from typing import Any
from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import JSON, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import TypeDecorator

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class EmbeddingVector(TypeDecorator):
    """Uses pgvector Vector(dim) on PostgreSQL and JSON array on SQLite tests."""

    impl = JSON
    cache_ok = True

    def __init__(self, dim: int = 1536) -> None:
        super().__init__()
        self.dim = dim

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(Vector(self.dim))
        return dialect.type_descriptor(JSON())


class MemoryChunk(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Indexed manuscript passage supporting hybrid semantic + keyword retrieval."""

    __tablename__ = "memory_chunks"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    scene_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="CASCADE"), index=True, nullable=False
    )
    story_order: Mapped[int] = mapped_column(Integer, default=100, index=True, nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    chunk_text: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    metadata_tags: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(EmbeddingVector(1536), nullable=True)


class CanonProposal(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Human-in-the-Loop staging queue so AI never silently modifies confirmed canon."""

    __tablename__ = "canon_proposals"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    proposal_type: Mapped[str] = mapped_column(String(48), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    evidence_quote: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_scene_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(32), default="pending", index=True, nullable=False)


class ContinuityFinding(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Evidence-backed continuity conflict detected against Story Bible or manuscript text."""

    __tablename__ = "continuity_findings"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    scene_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="CASCADE"), index=True, nullable=False
    )
    finding_type: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(24), default="warning", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.85, nullable=False)
    conflicting_statement: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_evidence: Mapped[str] = mapped_column(Text, nullable=False)
    source_reference: Mapped[str] = mapped_column(String(240), default="", nullable=False)
    possible_explanation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    resolution_status: Mapped[str] = mapped_column(String(32), default="open", nullable=False)


class AIInteraction(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Audit trail of AI assistance, policy checks, and model usage."""

    __tablename__ = "ai_interactions"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    task_mode: Mapped[str] = mapped_column(String(64), nullable=False)
    model_used: Mapped[str] = mapped_column(String(120), nullable=False)
    prompt_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    policy_status: Mapped[str] = mapped_column(String(48), nullable=False)
    response_payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
