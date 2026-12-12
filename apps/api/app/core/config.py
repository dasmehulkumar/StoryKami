from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    """Application settings loaded from environment variables and root .env."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "StoryKami"
    api_v1_prefix: str = "/api/v1"
    secret_key: str = "dev-secret-change-in-production-min-32-chars"
    access_token_expire_minutes: int = 1440
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    database_url: str = "sqlite+aiosqlite:///./storykami_dev.db"

    # Model-agnostic LiteLLM configuration
    litellm_primary_model: str = "gemini/gemini-2.5-pro"
    litellm_fast_model: str = "gemini/gemini-2.5-flash"
    litellm_embedding_model: str = "text-embedding-3-small"
    gemini_api_key: str | None = Field(default=None)
    openai_api_key: str | None = Field(default=None)
    anthropic_api_key: str | None = Field(default=None)
    ollama_api_base: str | None = Field(default=None)

    storage_backend: str = "local"
    local_storage_path: str = "./storage"

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def has_configured_llm_key(self) -> bool:
        return any(
            [
                self.gemini_api_key,
                self.openai_api_key,
                self.anthropic_api_key,
                self.ollama_api_base,
            ]
        )


settings = Settings()
