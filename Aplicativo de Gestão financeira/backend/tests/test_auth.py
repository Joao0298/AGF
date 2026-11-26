from collections.abc import Generator

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.database import Base, get_db
from app.main import app


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    original_app_env = settings.app_env
    settings.app_env = "test"
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db() -> Generator[Session, None, None]:
        with TestingSessionLocal() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()
    settings.app_env = original_app_env


def _session_token(response) -> str:
    token = response.cookies.get("agf_session")
    assert token, "A resposta de autenticação deve definir o cookie de sessão."
    return token


def registration_payload() -> dict[str, str]:
    return {
        "name": "Pessoa Teste",
        "email": "teste@example.com",
        "password": "Financeiro123!",
        "passwordConfirmation": "Financeiro123!",
        "companyName": "Empresa Teste",
        "cnpj": "11.222.333/0001-81",
    }


def test_register_login_and_get_current_user(client: TestClient) -> None:
    registration = client.post("/api/auth/register", json=registration_payload())
    assert registration.status_code == 201
    result = registration.json()
    assert result["email"] == "teste@example.com"
    assert result["companyId"]
    assert "token" not in result

    headers = {"Authorization": f"Bearer {_session_token(registration)}"}
    current_user = client.get("/api/auth/me", headers=headers)
    assert current_user.status_code == 200
    assert current_user.json()["name"] == "Pessoa Teste"

    login = client.post(
        "/api/auth/login",
        json={"email": "TESTE@example.com", "password": "Financeiro123!"},
    )
    assert login.status_code == 200
    assert login.json()["id"] == result["id"]


def test_registration_rejects_mismatched_password_and_invalid_cnpj(client: TestClient) -> None:
    payload = registration_payload()
    payload["passwordConfirmation"] = "DifferentPassword123!"
    assert client.post("/api/auth/register", json=payload).status_code == 422

    payload = registration_payload()
    payload["cnpj"] = "00.000.000/0000-00"
    assert client.post("/api/auth/register", json=payload).status_code == 422


def test_duplicate_registration_and_invalid_login_are_rejected(client: TestClient) -> None:
    payload = registration_payload()
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 409
    assert client.post(
        "/api/auth/login",
        json={"email": payload["email"], "password": "wrong-password"},
    ).status_code == 401


def test_me_requires_a_valid_token(client: TestClient) -> None:
    assert client.get("/api/auth/me").status_code == 401
    assert client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer not-a-token"},
    ).status_code == 401


def test_company_tenants_receive_distinct_identities_and_tokens(client: TestClient) -> None:
    first = client.post("/api/auth/register", json=registration_payload())
    assert first.status_code == 201

    second_payload = registration_payload()
    second_payload.update(
        {
            "name": "Outra Pessoa",
            "email": "outra@example.com",
            "companyName": "Outra Empresa",
            "cnpj": "12.345.678/0001-95",
        }
    )
    second = client.post("/api/auth/register", json=second_payload)
    assert second.status_code == 201

    first_user = first.json()
    second_user = second.json()
    assert first_user["id"] != second_user["id"]
    assert first_user["companyId"] != second_user["companyId"]
    assert "password_hash" not in first_user
    assert "password" not in first_user

    first_me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {_session_token(first)}"},
    )
    second_me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {_session_token(second)}"},
    )
    assert first_me.status_code == second_me.status_code == 200
    assert first_me.json()["companyId"] == first_user["companyId"]
    assert second_me.json()["companyId"] == second_user["companyId"]

    first_company = client.get(
        "/api/auth/company",
        headers={"Authorization": f"Bearer {_session_token(first)}"},
    )
    second_company = client.get(
        "/api/auth/company",
        headers={"Authorization": f"Bearer {_session_token(second)}"},
    )
    assert first_company.status_code == second_company.status_code == 200
    assert first_company.json()["id"] == first_user["companyId"]
    assert second_company.json()["id"] == second_user["companyId"]
    assert first_company.json()["name"] == "Empresa Teste"
    assert second_company.json()["name"] == "Outra Empresa"
    assert client.get("/api/auth/company", headers={"Cookie": ""}).status_code == 401

    # Even a validly signed token with a forged tenant claim cannot switch tenants.
    claims = jwt.decode(
        _session_token(first),
        settings.jwt_secret_key.get_secret_value(),
        algorithms=["HS256"],
    )
    claims["company_id"] = second_user["companyId"]
    forged_tenant_token = jwt.encode(
        claims,
        settings.jwt_secret_key.get_secret_value(),
        algorithm="HS256",
    )
    forged_tenant_response = client.get(
        "/api/auth/company",
        headers={"Authorization": f"Bearer {forged_tenant_token}"},
    )
    assert forged_tenant_response.status_code == 200
    assert forged_tenant_response.json()["id"] == first_user["companyId"]


def test_duplicate_cnpj_is_rejected_even_with_another_email(client: TestClient) -> None:
    first = registration_payload()
    assert client.post("/api/auth/register", json=first).status_code == 201

    duplicate_company = registration_payload()
    duplicate_company["email"] = "novo@example.com"
    assert client.post("/api/auth/register", json=duplicate_company).status_code == 409


def test_finance_api_enforces_company_tenant_on_reads_writes_and_references(client: TestClient) -> None:
    first = client.post("/api/auth/register", json=registration_payload())
    assert first.status_code == 201
    second_payload = registration_payload()
    second_payload.update(
        {
            "name": "Outra Pessoa",
            "email": "financeiro.outra@example.com",
            "companyName": "Outra Empresa",
            "cnpj": "12.345.678/0001-95",
        }
    )
    second = client.post("/api/auth/register", json=second_payload)
    assert second.status_code == 201
    first_headers = {"Authorization": f"Bearer {_session_token(first)}"}
    second_headers = {"Authorization": f"Bearer {_session_token(second)}"}

    category_a = client.post(
        "/api/finance/categories",
        headers=first_headers,
        json={"name": "Vendas", "category_type": "income"},
    )
    category_b = client.post(
        "/api/finance/categories",
        headers=second_headers,
        json={"name": "Vendas", "category_type": "income"},
    )
    assert category_a.status_code == category_b.status_code == 201

    account_a = client.post(
        "/api/finance/accounts",
        headers=first_headers,
        json={"name": "Banco A", "account_type": "checking", "opening_balance": "100.00"},
    )
    account_b = client.post(
        "/api/finance/accounts",
        headers=second_headers,
        json={"name": "Banco B", "account_type": "checking", "opening_balance": "200.00"},
    )
    assert account_a.status_code == account_b.status_code == 201

    own_transaction = client.post(
        "/api/finance/transactions",
        headers=first_headers,
        json={
            "description": "Receita da empresa A",
            "transaction_type": "income",
            "amount": "125.50",
            "transaction_date": "2026-11-26",
            "category_id": category_a.json()["id"],
            "financial_account_id": account_a.json()["id"],
        },
    )
    assert own_transaction.status_code == 201

    foreign_reference = client.post(
        "/api/finance/transactions",
        headers=first_headers,
        json={
            "description": "Tentativa com categoria alheia",
            "transaction_type": "income",
            "amount": "10.00",
            "transaction_date": "2026-11-26",
            "category_id": category_b.json()["id"],
        },
    )
    assert foreign_reference.status_code == 422

    foreign_account_reference = client.post(
        "/api/finance/transactions",
        headers=first_headers,
        json={
            "description": "Tentativa com conta alheia",
            "transaction_type": "income",
            "amount": "10.00",
            "transaction_date": "2026-11-26",
            "financial_account_id": account_b.json()["id"],
        },
    )
    assert foreign_account_reference.status_code == 422

    first_list = client.get("/api/finance/transactions", headers=first_headers)
    second_list = client.get("/api/finance/transactions", headers=second_headers)
    assert first_list.status_code == second_list.status_code == 200
    assert len(first_list.json()) == 1
    assert second_list.json() == []

    assert client.patch(
        f"/api/finance/categories/{category_b.json()['id']}",
        headers=first_headers,
        json={"name": "Tentativa de invasão"},
    ).status_code == 404
    assert client.patch(
        f"/api/finance/accounts/{account_b.json()['id']}",
        headers=first_headers,
        json={"name": "Tentativa de invasão"},
    ).status_code == 404

    assert client.get("/api/finance/categories", headers=first_headers).json()[0]["id"] == category_a.json()["id"]
    assert client.get("/api/finance/accounts", headers=first_headers).json()[0]["id"] == account_a.json()["id"]
    assert client.get("/api/finance/transactions", headers={"Cookie": ""}).status_code == 401



def test_dre_models_and_hierarchical_accounts_are_company_scoped(client: TestClient) -> None:
    first = client.post("/api/auth/register", json=registration_payload())
    second_payload = registration_payload()
    second_payload.update({
        "name": "Outra Pessoa",
        "email": "dre.outra@example.com",
        "companyName": "Outra Empresa",
        "cnpj": "12.345.678/0001-95",
    })
    second = client.post("/api/auth/register", json=second_payload)
    first_headers = {"Authorization": f"Bearer {_session_token(first)}"}
    second_headers = {"Authorization": f"Bearer {_session_token(second)}"}

    model = client.post(
        "/api/dre/models",
        headers=first_headers,
        json={"name": "DRE Gerencial", "description": "Modelo de demonstração"},
    )
    assert model.status_code == 201
    model_id = model.json()["id"]

    parent = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=first_headers,
        json={"code": "3", "name": "Receita Bruta", "value_type": "CALCULATED_SUM", "sort_order": 1},
    )
    assert parent.status_code == 201
    child = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=first_headers,
        json={
            "code": "3.1",
            "name": "Receita de Vendas",
            "parent_id": parent.json()["id"],
            "value_type": "INPUT",
            "sort_order": 1,
            "metadata": {"source": "manual"},
        },
    )
    assert child.status_code == 201
    assert child.json()["parent_id"] == parent.json()["id"]
    assert child.json()["metadata"] == {"source": "manual"}

    listed = client.get(f"/api/dre/models/{model_id}/accounts", headers=first_headers)
    assert listed.status_code == 200
    assert [item["code"] for item in listed.json()] == ["3", "3.1"]

    # Other companies cannot discover, read, or attach accounts to this model.
    assert client.get("/api/dre/models", headers=second_headers).json() == []
    assert client.get(f"/api/dre/models/{model_id}", headers=second_headers).status_code == 404
    assert client.get(f"/api/dre/models/{model_id}/accounts", headers=second_headers).status_code == 404

    foreign_parent = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=second_headers,
        json={"code": "9", "name": "Tentativa", "parent_id": parent.json()["id"]},
    )
    assert foreign_parent.status_code == 404


def test_dre_rejects_invalid_parent_formula_and_duplicate_codes(client: TestClient) -> None:
    registration = client.post("/api/auth/register", json=registration_payload())
    headers = {"Authorization": f"Bearer {_session_token(registration)}"}
    model = client.post("/api/dre/models", headers=headers, json={"name": "DRE Teste"})
    model_id = model.json()["id"]

    invalid_formula = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers,
        json={"code": "4", "name": "Resultado", "value_type": "CALCULATED_FORMULA"},
    )
    assert invalid_formula.status_code == 422

    account = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers,
        json={"code": "4", "name": "Receitas"},
    )
    assert account.status_code == 201

    duplicate = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers,
        json={"code": "4", "name": "Duplicada"},
    )
    assert duplicate.status_code == 409

    self_parent = client.patch(
        f"/api/dre/accounts/{account.json()['id']}",
        headers=headers,
        json={"parent_id": account.json()["id"]},
    )
    assert self_parent.status_code == 422

    child = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers,
        json={"code": "4.1", "name": "Conta filha", "parent_id": account.json()["id"]},
    )
    assert child.status_code == 201
    cycle = client.patch(
        f"/api/dre/accounts/{account.json()['id']}",
        headers=headers,
        json={"parent_id": child.json()["id"]},
    )
    assert cycle.status_code == 422

    updated = client.patch(
        f"/api/dre/accounts/{child.json()['id']}",
        headers=headers,
        json={"name": "Conta filha atualizada", "metadata": {"reviewed": True}},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Conta filha atualizada"
    assert updated.json()["metadata"] == {"reviewed": True}
    assert client.delete(f"/api/dre/accounts/{child.json()['id']}", headers=headers).status_code == 204


def test_cookie_session_is_httponly_and_csrf_protected(client: TestClient) -> None:
    registration = client.post("/api/auth/register", json=registration_payload())
    assert registration.status_code == 201
    assert "token" not in registration.json()
    session_cookie = registration.cookies.get("agf_session")
    csrf_cookie = registration.cookies.get("agf_csrf")
    assert session_cookie
    assert csrf_cookie
    claims = jwt.decode(session_cookie, settings.jwt_secret_key.get_secret_value(), algorithms=["HS256"])
    assert claims["csrf"] == csrf_cookie
    set_cookie = registration.headers.get_list("set-cookie")
    assert any("agf_session=" in item and "httponly" in item.lower() for item in set_cookie)
    assert any("agf_session=" in item and "samesite=lax" in item.lower() for item in set_cookie)

    current = client.get("/api/auth/me")
    assert current.status_code == 200
    assert current.json()["email"] == "teste@example.com"

    blocked = client.post("/api/auth/logout")
    assert blocked.status_code == 403
    mismatched = client.post("/api/auth/logout", headers={"X-CSRF-Token": "incorrect-token"})
    assert mismatched.status_code == 403
    logout = client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf_cookie})
    assert logout.status_code == 204
    assert client.get("/api/auth/me").status_code == 401
