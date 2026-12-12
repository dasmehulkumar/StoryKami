from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import assistant, auth, health, manuscript, projects, story_bible
from app.core.config import settings
from app.db.seed import seed_dev_account
from app.db.session import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    await seed_dev_account()
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description=(
        "Human-in-the-Loop Collaborative Novel Architecture, Story Bible & "
        "Zero-Ghostwriting Socratic Intelligence API."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(projects.router, prefix=settings.api_v1_prefix)
app.include_router(manuscript.router, prefix=settings.api_v1_prefix)
app.include_router(story_bible.router, prefix=settings.api_v1_prefix)
app.include_router(assistant.router, prefix=settings.api_v1_prefix)
