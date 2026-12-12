from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db

router = APIRouter(tags=["Health"])


@router.get("/health")
async def healthcheck(db: AsyncSession = Depends(get_db)) -> dict[str, object]:
    """Verify API readiness and database connectivity."""
    await db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "app": settings.app_name,
        "database_dialect": "postgresql" if settings.is_postgres else "sqlite-dev",
        "llm_configured": settings.has_configured_llm_key,
        "primary_model": settings.litellm_primary_model,
    }
