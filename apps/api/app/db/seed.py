from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models.user import User

DEV_DEMO_EMAIL = "author@storykami.dev"
DEV_DEMO_PASSWORD = "StoryKami@2026"
DEV_DEMO_NAME = "StoryKami Author"


async def seed_dev_account() -> None:
    """Ensure a ready-to-use local development login exists when APP_ENV=development."""
    if settings.app_env != "development":
        return

    async with AsyncSessionLocal() as session:
        existing = await session.execute(select(User).where(User.email == DEV_DEMO_EMAIL))
        if existing.scalar_one_or_none() is not None:
            return

        session.add(
            User(
                email=DEV_DEMO_EMAIL,
                full_name=DEV_DEMO_NAME,
                hashed_password=hash_password(DEV_DEMO_PASSWORD),
                is_active=True,
            )
        )
        await session.commit()
