from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    ChartOfAccount,
    Company,
    FinancialAccount,
    FinancialCategory,
    FinancialTransaction,
)


def seed_demo_financial_data(db: Session, company: Company) -> None:
    """Create a small, repeatable sample ledger for the demo company only."""
    if db.scalar(select(FinancialCategory.id).where(FinancialCategory.company_id == company.id)):
        return

    income = FinancialCategory(company_id=company.id, name="Vendas e serviços", category_type="income", color="#16A34A")
    other_income = FinancialCategory(company_id=company.id, name="Outras receitas", category_type="income", color="#0D9488")
    operating = FinancialCategory(company_id=company.id, name="Despesas operacionais", category_type="expense", color="#EA580C")
    payroll = FinancialCategory(company_id=company.id, name="Pessoal", category_type="expense", color="#DC2626")
    db.add_all([income, other_income, operating, payroll])
    db.flush()

    revenue_account = ChartOfAccount(company_id=company.id, code="3.01", name="Receita de vendas e serviços", account_type="revenue")
    expense_account = ChartOfAccount(company_id=company.id, code="4.01", name="Despesas operacionais", account_type="expense")
    db.add_all([revenue_account, expense_account])

    bank = FinancialAccount(
        company_id=company.id,
        name="Conta corrente principal",
        account_type="checking",
        bank_name="Banco demonstrativo",
        opening_balance=Decimal("10000.00"),
    )
    db.add(bank)
    db.flush()

    today = date.today()
    db.add_all([
        FinancialTransaction(
            company_id=company.id,
            financial_account_id=bank.id,
            category_id=income.id,
            chart_account_id=revenue_account.id,
            description="Recebimento de vendas - demonstração",
            transaction_type="income",
            status="paid",
            amount=Decimal("18000.00"),
            transaction_date=today,
            due_date=today,
        ),
        FinancialTransaction(
            company_id=company.id,
            financial_account_id=bank.id,
            category_id=operating.id,
            chart_account_id=expense_account.id,
            description="Despesas operacionais - demonstração",
            transaction_type="expense",
            status="paid",
            amount=Decimal("4500.00"),
            transaction_date=today,
            due_date=today,
        ),
        FinancialTransaction(
            company_id=company.id,
            category_id=payroll.id,
            chart_account_id=expense_account.id,
            description="Folha de pagamento - demonstração",
            transaction_type="expense",
            status="pending",
            amount=Decimal("3200.00"),
            transaction_date=today,
            due_date=today,
        ),
    ])
    db.flush()
