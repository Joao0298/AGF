from collections.abc import Generator

from io import BytesIO
from zipfile import ZipFile
from xml.etree import ElementTree as ET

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


def _register(client: TestClient, email: str, cnpj: str) -> dict[str, str]:
    response = client.post("/api/auth/register", json={
        "name": "Pessoa Teste",
        "email": email,
        "password": "Financeiro123!",
        "passwordConfirmation": "Financeiro123!",
        "companyName": "Empresa " + email,
        "cnpj": cnpj,
    })
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.cookies.get('agf_session')}"}


def test_dre_monthly_values_sum_formula_and_tenant_isolation(client: TestClient) -> None:
    headers_a = _register(client, "dre-a@example.com", "11.222.333/0001-81")
    headers_b = _register(client, "dre-b@example.com", "12.345.678/0001-95")

    model_response = client.post("/api/dre/models", headers=headers_a, json={"name": "DRE mensal"})
    assert model_response.status_code == 201
    model_id = model_response.json()["id"]

    revenue = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers_a,
        json={"code": "3.1", "name": "Receita", "value_type": "INPUT", "classification": "REVENUE"},
    )
    costs = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers_a,
        json={"code": "3.2", "name": "Custos", "value_type": "INPUT", "classification": "COSTS"},
    )
    total = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers_a,
        json={"code": "3", "name": "Receita operacional", "value_type": "CALCULATED_SUM"},
    )
    result = client.post(
        f"/api/dre/models/{model_id}/accounts",
        headers=headers_a,
        json={"code": "4", "name": "Resultado", "value_type": "CALCULATED_FORMULA", "formula": "{3.1} - {3.2}"},
    )
    assert all(item.status_code == 201 for item in (revenue, costs, total, result))

    # Attach input lines below the calculated sum after creation.
    assert client.patch(
        f"/api/dre/accounts/{revenue.json()['id']}", headers=headers_a,
        json={"parent_id": total.json()["id"]},
    ).status_code == 200
    assert client.patch(
        f"/api/dre/accounts/{costs.json()['id']}", headers=headers_a,
        json={"parent_id": total.json()["id"]},
    ).status_code == 200

    for account_id, value in ((revenue.json()["id"], "1000.00"), (costs.json()["id"], "250.00")):
        saved = client.put(
            f"/api/dre/models/{model_id}/accounts/{account_id}/values/2026-11",
            headers=headers_a,
            json={"value": value},
        )
        assert saved.status_code == 200

    # Re-saving the same key updates instead of duplicating.
    updated = client.put(
        f"/api/dre/models/{model_id}/accounts/{costs.json()['id']}/values/2026-11",
        headers=headers_a,
        json={"value": "300.00"},
    )
    assert updated.status_code == 200
    assert updated.json()["value"] == "300.00"

    calculated = client.get(f"/api/dre/models/{model_id}/calculate/2026-11", headers=headers_a)
    assert calculated.status_code == 200
    by_code = {line["code"]: line["value"] for line in calculated.json()["lines"]}
    assert by_code["3.1"] == "1000.00"
    assert by_code["3.2"] == "300.00"
    assert by_code["3"] == "1300.00"
    assert by_code["4"] == "700.00"

    indicators = client.get(
        f"/api/dre/models/{model_id}/indicators/2026-11", headers=headers_a
    )
    assert indicators.status_code == 200
    metrics = indicators.json()
    assert metrics["classified_input_count"] == 2
    assert metrics["revenue"] == "1000.00"
    assert metrics["costs"] == "300.00"
    assert metrics["net_revenue"] == "1000.00"
    assert metrics["gross_profit"] == "700.00"
    assert metrics["operating_result"] == "700.00"
    assert metrics["net_result"] == "700.00"
    assert metrics["gross_margin_percent"] == "70.00"
    assert len(metrics["monthly_trend"]) == 12
    assert metrics["monthly_trend"][-1]["period"] == "2026-11"
    assert client.get(
        f"/api/dre/models/{model_id}/indicators/2026-11", headers=headers_b
    ).status_code == 404

    comparison = client.get(
        f"/api/dre/models/{model_id}/compare/2026-10/2026-11", headers=headers_a
    )
    assert comparison.status_code == 200
    comparison_by_code = {line["code"]: line for line in comparison.json()["lines"]}
    assert comparison_by_code["3.1"]["previous_value"] == "0.00"
    assert comparison_by_code["3.1"]["current_value"] == "1000.00"
    assert comparison_by_code["3.1"]["variance"] == "1000.00"
    assert comparison_by_code["3.1"]["variance_percent"] is None
    assert comparison_by_code["4"]["current_value"] == "700.00"
    assert client.get(
        f"/api/dre/models/{model_id}/compare/2026-11/2026-11", headers=headers_a
    ).status_code == 422

    workbook_response = client.get(
        f"/api/dre/models/{model_id}/export/2026-11.xlsx", headers=headers_a
    )
    assert workbook_response.status_code == 200
    assert workbook_response.headers["content-type"].startswith(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    with ZipFile(BytesIO(workbook_response.content)) as workbook:
        assert "xl/worksheets/sheet1.xml" in workbook.namelist()
        for name in workbook.namelist():
            if name.endswith(".xml"):
                ET.fromstring(workbook.read(name))
        worksheet = workbook.read("xl/worksheets/sheet1.xml").decode("utf-8")
        assert "Receita" in worksheet
        assert "REVENUE" in worksheet
        assert "1000.00" in worksheet

    # A different tenant cannot read or write values using the first tenant's model.
    assert client.get(
        f"/api/dre/models/{model_id}/calculate/2026-11", headers=headers_b
    ).status_code == 404
    assert client.get(
        f"/api/dre/models/{model_id}/compare/2026-10/2026-11", headers=headers_b
    ).status_code == 404
    assert client.put(
        f"/api/dre/models/{model_id}/accounts/{revenue.json()['id']}/values/2026-11",
        headers=headers_b, json={"value": "999.00"},
    ).status_code == 404


def test_dre_values_validate_period_type_and_safe_formula(client: TestClient) -> None:
    headers = _register(client, "dre-safe@example.com", "11.222.333/0001-81")
    model = client.post("/api/dre/models", headers=headers, json={"name": "DRE segura"}).json()
    model_id = model["id"]
    input_account = client.post(
        f"/api/dre/models/{model_id}/accounts", headers=headers,
        json={"code": "1", "name": "Entrada", "value_type": "INPUT"},
    ).json()
    calculated = client.post(
        f"/api/dre/models/{model_id}/accounts", headers=headers,
        json={"code": "2", "name": "Calculada", "value_type": "CALCULATED_FORMULA", "formula": "__import__('os').system('whoami')"},
    )
    assert calculated.status_code == 201
    assert client.patch(
        f"/api/dre/accounts/{calculated.json()['id']}", headers=headers,
        json={"classification": "REVENUE"},
    ).status_code == 422

    assert client.put(
        f"/api/dre/models/{model_id}/accounts/{input_account['id']}/values/2026-13",
        headers=headers, json={"value": "10.00"},
    ).status_code == 422
    assert client.put(
        f"/api/dre/models/{model_id}/accounts/{calculated.json()['id']}/values/2026-11",
        headers=headers, json={"value": "10.00"},
    ).status_code == 422

    response = client.get(f"/api/dre/models/{model_id}/calculate/2026-11", headers=headers)
    assert response.status_code == 422
    assert "Fórmula inválida" in response.json()["detail"]
