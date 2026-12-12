from typing import Any
from uuid import UUID

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Project(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Top-level novel workspace isolated per user."""

    __tablename__ = "projects"

    owner_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    subtitle: Mapped[str | None] = mapped_column(String(240), nullable=True)
    genre: Mapped[str] = mapped_column(String(120), default="Speculative Fiction", nullable=False)
    subgenres: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    target_audience: Mapped[str] = mapped_column(String(120), default="Adult", nullable=False)
    target_word_count: Mapped[int] = mapped_column(Integer, default=80000, nullable=False)
    premise: Mapped[str] = mapped_column(Text, default="", nullable=False)
    current_phase: Mapped[str] = mapped_column(String(40), default="ideation", nullable=False)
    voice_profile: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    phase_seed_data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    owner = relationship("User", back_populates="projects")
    chapters = relationship(
        "Chapter",
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="Chapter.sort_order",
    )
    entities = relationship("StoryEntity", back_populates="project", cascade="all, delete-orphan")
    beats = relationship(
        "SceneBeat",
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="SceneBeat.sort_order",
    )


class Chapter(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Narrative chapter grouping ordered scenes within an act."""

    __tablename__ = "chapters"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    act_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    summary_stale: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    project = relationship("Project", back_populates="chapters")
    scenes = relationship(
        "Scene",
        back_populates="chapter",
        cascade="all, delete-orphan",
        order_by="Scene.sort_order",
    )


class Scene(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Primary manuscript unit authored strictly by the human writer."""

    __tablename__ = "scenes"

    chapter_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("chapters.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    sort_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    story_order: Mapped[int] = mapped_column(Integer, default=100, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    content_markdown: Mapped[str] = mapped_column(Text, default="", nullable=False)
    content_json: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    word_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_locked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    pov_character: Mapped[str | None] = mapped_column(String(160), nullable=True)
    location_name: Mapped[str | None] = mapped_column(String(160), nullable=True)

    chapter = relationship("Chapter", back_populates="scenes")
    versions = relationship(
        "SceneVersion",
        back_populates="scene",
        cascade="all, delete-orphan",
        order_by="SceneVersion.version_number.desc()",
    )


class SceneVersion(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Immutable snapshot of scene prose for reliable history and restoration."""

    __tablename__ = "scene_versions"

    scene_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="CASCADE"), index=True, nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    word_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    note: Mapped[str] = mapped_column(String(240), default="Autosave snapshot", nullable=False)

    scene = relationship("Scene", back_populates="versions")


class SceneBeat(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Macro-to-micro scene outline card (Phase 4) linked optionally to a drafted scene."""

    __tablename__ = "scene_beats"

    project_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    chapter_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True
    )
    scene_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("scenes.id", ondelete="SET NULL"), nullable=True
    )
    framework: Mapped[str] = mapped_column(String(80), default="Three-Act", nullable=False)
    act_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    pov_character: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    location_name: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    objective: Mapped[str] = mapped_column(Text, default="", nullable=False)
    character_goal: Mapped[str] = mapped_column(Text, default="", nullable=False)
    conflict: Mapped[str] = mapped_column(Text, default="", nullable=False)
    stakes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    emotional_intention: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    outcome: Mapped[str] = mapped_column(Text, default="", nullable=False)
    pacing_intention: Mapped[str] = mapped_column(String(80), default="Rising", nullable=False)
    canon_status: Mapped[str] = mapped_column(String(32), default="confirmed", nullable=False)

    project = relationship("Project", back_populates="beats")
