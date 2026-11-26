import pytest
from pydantic import ValidationError

from app.config import Settings


def test_production_requires_strong_jwt_secret() -> None:
    with pytest.raises(ValidationError, match="32 caracteres"):
        Settings(
            app_env="production",
            database_url="postgresql+psycopg://user:pass@localhost/db",
            jwt_secret_key="too-short",
            enable_demo_account=False,
        )


def test_production_requires_postgresql() -> None:
    with pytest.raises(ValidationError, match="PostgreSQL"):
        Settings(
            app_env="production",
            database_url="sqlite:///./agf.db",
            jwt_secret_key="a" * 48,
            enable_demo_account=False,
        )


def test_production_disallows_demo_account() -> None:
    with pytest.raises(ValidationError, match="demonstrativa"):
        Settings(
            app_env="production",
            database_url="postgresql+psycopg://user:pass@localhost/db",
            jwt_secret_key="a" * 48,
            enable_demo_account=True,
        )


def test_production_accepts_strong_secret_and_postgresql() -> None:
    settings = Settings(
        app_env="production",
        database_url="postgresql+psycopg://user:pass@localhost/db",
        jwt_secret_key="a" * 48,
        enable_demo_account=False,
        access_token_expire_minutes=30,
    )
    assert settings.app_env == "production"
