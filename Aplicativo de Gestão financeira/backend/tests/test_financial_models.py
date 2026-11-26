from datetime import date
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import (
    ChartOfAccount,
    Company,
    FinancialAccount,
    FinancialCategory,
    FinancialTransaction,
)


@pytest.fixture
def db() -> Session:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    session = Session(engine, expire_on_commit=False)
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def test_financial_schema_contains_company_scoped_tables(db: Session) -> None:
    inspector = inspect(db.bind)
    expected = {
        "companies",
        "users",
        "chart_of_accounts",
        "financial_categories",
        "financial_accounts",
        "financial_transactions",
    }
    assert expected.issubset(set(inspector.get_table_names()))
    for table in expected - {"companies", "users"}:
        assert "company_id" in {column["name"] for column in inspector.get_columns(table)}


def test_financial_records_persist_with_decimal_amounts_and_company_scope(db: Session) -> None:
    company_a = Company(name="Empresa A", cnpj="11111111000191")
    company_b = Company(name="Empresa B", cnpj="22222222000191")
    db.add_all([company_a, company_b])
    db.flush()

    category = FinancialCategory(company_id=company_a.id, name="Serviços", category_type="income")
    account = FinancialAccount(company_id=company_a.id, name="Conta principal", account_type="checking")
    chart = ChartOfAccount(company_id=company_a.id, code="3.01", name="Receitas", account_type="revenue")
    db.add_all([category, account, chart])
    db.flush()

    movement = FinancialTransaction(
        company_id=company_a.id,
        category_id=category.id,
        financial_account_id=account.id,
        chart_account_id=chart.id,
        description="Receita de teste",
        transaction_type="income",
        status="paid",
        amount=Decimal("1250.75"),
        transaction_date=date(2026, 1, 15),
    )
    db.add(movement)
    db.commit()

    stored = db.scalar(
        select(FinancialTransaction).where(
            FinancialTransaction.company_id == company_a.id,
            FinancialTransaction.id == movement.id,
        )
    )
    assert stored is not None
    assert stored.amount == Decimal("1250.75")
    assert db.scalar(select(FinancialTransaction).where(FinancialTransaction.company_id == company_b.id)) is None


def test_financial_constraints_reject_invalid_types_and_non_positive_amounts(db: Session) -> None:
    company = Company(name="Empresa Teste", cnpj="33333333000191")
    db.add(company)
    db.flush()

    db.add(FinancialCategory(company_id=company.id, name="Tipo inválido", category_type="other"))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()

    db.add(
        FinancialTransaction(
            company_id=company.id,
            description="Valor inválido",
            transaction_type="expense",
            status="pending",
            amount=Decimal("0.00"),
            transaction_date=date(2026, 1, 15),
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
