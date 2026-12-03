from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CareMind AI API"
    app_env: str = "development"
    database_url: str = "sqlite:///./caremind.db"
    frontend_origin: str = "http://localhost:3000"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_embedding_model: str = "gemini-embedding-001"
    gemini_timeout_seconds: float = 30.0
    auth_secret_key: str = "dev-only-change-in-production"
    access_token_expire_minutes: int = 60
    require_auth: bool = False
    ai_rate_limit_per_minute: int = 30
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
