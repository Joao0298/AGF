from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.database import Base, get_db
from app.main import app
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    original_app_env = settings.app_env
    settings.app_env = "test"
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db() -> Generator[Session, None, None]:
        with testing_session() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    settings.app_env = original_app_env


def test_session_cookie_is_secure_in_production(client: TestClient) -> None:
    payload = {
        "name": "Pessoa Segura",
        "email": "secure@example.com",
        "password": "Financeiro123!",
        "passwordConfirmation": "Financeiro123!",
        "companyName": "Empresa Segura",
        "cnpj": "11.222.333/0001-81",
    }
    registered = client.post("/api/auth/register", json=payload)
    assert registered.status_code == 201

    original_app_env = settings.app_env
    settings.app_env = "production"
    try:
        response = client.post(
            "/api/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
    finally:
        settings.app_env = original_app_env

    assert response.status_code == 200
    cookies = response.headers.get_list("set-cookie")
    session_cookie = next(item for item in cookies if item.startswith("agf_session="))
    csrf_cookie = next(item for item in cookies if item.startswith("agf_csrf="))
    assert "secure" in session_cookie.lower()
    assert "httponly" in session_cookie.lower()
    assert "samesite=lax" in session_cookie.lower()
    assert "secure" in csrf_cookie.lower()
    assert "samesite=lax" in csrf_cookie.lower()
