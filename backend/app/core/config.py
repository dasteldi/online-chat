from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Anon Wheel"
    frontend_origin: str = "http://localhost:5173"
    message_max_length: int = 1200
    message_min_interval_ms: int = 800
    message_burst_limit: int = 5
    message_burst_window_ms: int = 10_000

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


@lru_cache
def get_settings() -> Settings:
    return Settings()
