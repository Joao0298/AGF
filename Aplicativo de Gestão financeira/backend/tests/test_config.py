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


def test_demo_account_is_opt_in_by_default() -> None:
    settings = Settings(_env_file=None)
    assert settings.enable_demo_account is False
    assert settings.demo_password.get_secret_value() == ""


def test_demo_account_requires_a_local_password_when_enabled() -> None:
    with pytest.raises(ValidationError, match="DEMO_PASSWORD"):
        Settings(
            _env_file=None,
            app_env="development",
            enable_demo_account=True,
            demo_password="",
        )

    configured = Settings(
        _env_file=None,
        app_env="development",
        enable_demo_account=True,
        demo_password="LocalOnly-Synthetic-2026!",
    )
    assert configured.enable_demo_account is True
