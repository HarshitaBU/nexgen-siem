from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    mongo_url: str = "mongodb://localhost:27017"
    mongo_db: str = "nexgen_siem"
    redis_url: str = "redis://localhost:6379"
    jwt_secret: str = "super-secret-jwt-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440
    admin_email: str = "admin@siem.local"
    admin_password: str = "Admin@123"
    user_email: str = "analyst@siem.local"
    user_password: str = "Analyst@123"
    anthropic_api_key: Optional[str] = None
    gemini_api_key: Optional[str] = None
    frontend_url: str = "http://localhost:5173"
    threat_intel_api_key: str = "mock-key"
    smtp_email: Optional[str] = None
    smtp_password: Optional[str] = None

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
