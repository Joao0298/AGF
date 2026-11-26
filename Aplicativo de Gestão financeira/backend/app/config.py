from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    database_url: str = f"sqlite:///{Path(__file__).resolve().parents[1] / 'agf.db'}"
    jwt_secret_key: SecretStr = SecretStr("development-only-change-this-secret")
    access_token_expire_minutes: int = 30
    enable_demo_account: bool = True
    demo_email: str = "demo@example.com"
    demo_password: SecretStr = SecretStr("Demo12345678!")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @model_validator(mode="after")
    def validate_production_settings(self):
        if self.app_env.lower() == "production":
            secret = self.jwt_secret_key.get_secret_value()
            if len(secret) < 32 or secret == "development-only-change-this-secret":
                raise ValueError("JWT_SECRET_KEY deve ter pelo menos 32 caracteres aleatórios em produção.")
            if not self.database_url.startswith(("postgresql://", "postgresql+")):
                raise ValueError("DATABASE_URL deve apontar para PostgreSQL em produção.")
            if self.enable_demo_account:
                raise ValueError("A conta demonstrativa deve ser desativada em produção.")
            if self.access_token_expire_minutes > 60:
                raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES não pode exceder 60 em produção.")
        if self.access_token_expire_minutes < 1:
            raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES deve ser maior que zero.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
