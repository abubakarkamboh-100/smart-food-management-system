"""Application configuration loaded from environment variables via pydantic-settings."""
from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    database_url: str = "postgresql://postgres:postgres@localhost:5432/smart_food_db"

    # JWT / Security
    secret_key: str = "CHANGE-THIS-IN-PRODUCTION-USE-A-LONG-RANDOM-SECRET"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # CORS — comma-separated list of allowed frontend origins
    allowed_origins: str = "http://localhost:5173,http://localhost:3000"

    # First admin bootstrap (used only by create_admin CLI command)
    first_admin_email: str = "admin@smartfoodsystem.org"
    first_admin_password: str = ""

    # App
    app_env: str = "development"
    public_url: str = "http://localhost:5173"

    @property
    def allowed_origins_list(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if s.app_env.lower() == "production":
        sk = (s.secret_key or "").strip()
        if (
            not sk
            or sk == "CHANGE-THIS-IN-PRODUCTION-USE-A-LONG-RANDOM-SECRET"
            or len(sk) < 32
        ):
            raise RuntimeError(
                "SECRET_KEY must be set to a strong random value (at least 32 characters) when APP_ENV=production."
            )
    return s


settings = get_settings()
