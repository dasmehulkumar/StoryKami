from collections.abc import AsyncGenerator
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app import models  # noqa: F401
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app as fastapi_app


@pytest.fixture()
async def test_client(tmp_path: Path) -> AsyncGenerator[AsyncClient]:
    """Provide an isolated FastAPI AsyncClient backed by a fresh SQLite test database."""
    db_file = tmp_path / "test_storykami.db"
    test_engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}", echo=False)
    TestSession = async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_db() -> AsyncGenerator[AsyncSession]:
        async with TestSession() as session:
            yield session

    # Ensure tests never call external paid LLM endpoints unexpectedly.
    settings.gemini_api_key = None
    settings.openai_api_key = None
    settings.anthropic_api_key = None
    settings.ollama_api_base = None

    fastapi_app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=fastapi_app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
    fastapi_app.dependency_overrides.clear()
    await test_engine.dispose()
