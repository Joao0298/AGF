from datetime import date, datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_company, get_current_user
from app.models import (
    ChartOfAccount,
    Company,
    FinancialAccount,
    FinancialCategory,
    FinancialTransaction,
    User,
)

router = APIRouter(prefix="/api/finance", tags=["finance"])
Db = Annotated[Session, Depends(get_db)]
Tenant = Annotated[Company, Depends(get_current_company)]
Actor = Annotated[User, Depends(get_current_user)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    category_type: str = Field(pattern="^(income|expense)$")
    description: str | None = Field(default=None, max_length=500)
    color: str | None = Field(default=None, max_length=20)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color: str | None = Field(default=None, max_length=20)
    is_active: bool | None = None


class CategoryOut(ORMModel):
    id: UUID
    name: str
    category_type: str
    description: str | None
    color: str | None
    is_active: bool


class AccountCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    account_type: str = Field(default="checking", pattern="^(cash|checking|savings|investment|other)$")
    bank_name: str | None = Field(default=None, max_length=120)
    opening_balance: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)


class AccountUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    bank_name: str | None = Field(default=None, max_length=120)
    is_active: bool | None = None


class AccountOut(ORMModel):
    id: UUID
    name: str
    account_type: str
    bank_name: str | None
    opening_balance: Decimal
    is_active: bool


class TransactionCreate(BaseModel):
    description: str = Field(min_length=2, max_length=255)
    transaction_type: str = Field(pattern="^(income|expense)$")
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    transaction_date: date
    due_date: date | None = None
    status: str = Field(default="pending", pattern="^(pending|paid)$")
    financial_account_id: UUID | None = None
    category_id: UUID | None = None
    chart_account_id: UUID | None = None
    reference: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=1000)


class TransactionStatusUpdate(BaseModel):
    status: str = Field(pattern="^(pending|paid|cancelled)$")


class TransactionOut(ORMModel):
    id: UUID
    description: str
    transaction_type: str
    status: str
    amount: Decimal
    currency: str
    transaction_date: date
    due_date: date | None
    paid_at: datetime | None
    financial_account_id: UUID | None
    category_id: UUID | None
    chart_account_id: UUID | None
    reference: str | None
    notes: str | None


def _tenant_category(db: Session, tenant_id: UUID, category_id: UUID, expected_type: str | None = None) -> FinancialCategory:
    item = db.scalar(select(FinancialCategory).where(
        FinancialCategory.id == category_id,
        FinancialCategory.company_id == tenant_id,
    ))
    if item is None or not item.is_active or (expected_type and item.category_type != expected_type):
        raise HTTPException(status_code=422, detail="Categoria inválida para esta empresa ou operação.")
    return item


def _tenant_account(db: Session, tenant_id: UUID, account_id: UUID) -> FinancialAccount:
    item = db.scalar(select(FinancialAccount).where(
        FinancialAccount.id == account_id,
        FinancialAccount.company_id == tenant_id,
    ))
    if item is None or not item.is_active:
        raise HTTPException(status_code=422, detail="Conta financeira inválida para esta empresa.")
    return item


def _tenant_chart(db: Session, tenant_id: UUID, chart_id: UUID, expected_type: str) -> ChartOfAccount:
    item = db.scalar(select(ChartOfAccount).where(
        ChartOfAccount.id == chart_id,
        ChartOfAccount.company_id == tenant_id,
    ))
    if item is None or not item.is_active or item.account_type != expected_type:
        raise HTTPException(status_code=422, detail="Conta contábil inválida para esta empresa ou operação.")
    return item


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Db, tenant: Tenant, category_type: str | None = Query(default=None, pattern="^(income|expense)$")):
    stmt = select(FinancialCategory).where(FinancialCategory.company_id == tenant.id)
    if category_type:
        stmt = stmt.where(FinancialCategory.category_type == category_type)
    return list(db.scalars(stmt.order_by(FinancialCategory.name)).all())


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryCreate, db: Db, tenant: Tenant):
    item = FinancialCategory(company_id=tenant.id, **payload.model_dump())
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Já existe uma categoria com esse nome e tipo.") from None
    db.refresh(item)
    return item


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def update_category(category_id: UUID, payload: CategoryUpdate, db: Db, tenant: Tenant):
    item = db.scalar(select(FinancialCategory).where(
        FinancialCategory.id == category_id, FinancialCategory.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Categoria não encontrada.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_category(category_id: UUID, db: Db, tenant: Tenant):
    item = db.scalar(select(FinancialCategory).where(
        FinancialCategory.id == category_id, FinancialCategory.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Categoria não encontrada.")
    item.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/accounts", response_model=list[AccountOut])
def list_accounts(db: Db, tenant: Tenant):
    return list(db.scalars(select(FinancialAccount).where(
        FinancialAccount.company_id == tenant.id
    ).order_by(FinancialAccount.name)).all())


@router.post("/accounts", response_model=AccountOut, status_code=status.HTTP_201_CREATED)
def create_account(payload: AccountCreate, db: Db, tenant: Tenant):
    item = FinancialAccount(company_id=tenant.id, **payload.model_dump())
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Já existe uma conta com esse nome.") from None
    db.refresh(item)
    return item


@router.patch("/accounts/{account_id}", response_model=AccountOut)
def update_account(account_id: UUID, payload: AccountUpdate, db: Db, tenant: Tenant):
    item = db.scalar(select(FinancialAccount).where(
        FinancialAccount.id == account_id, FinancialAccount.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Conta financeira não encontrada.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/accounts/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_account(account_id: UUID, db: Db, tenant: Tenant):
    item = db.scalar(select(FinancialAccount).where(
        FinancialAccount.id == account_id, FinancialAccount.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Conta financeira não encontrada.")
    item.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/transactions", response_model=list[TransactionOut])
def list_transactions(
    db: Db,
    tenant: Tenant,
    transaction_type: str | None = Query(default=None, pattern="^(income|expense)$"),
    transaction_status: str | None = Query(default=None, alias="status", pattern="^(pending|paid|cancelled)$"),
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = Query(default=100, ge=1, le=500),
):
    stmt = select(FinancialTransaction).where(FinancialTransaction.company_id == tenant.id)
    if transaction_type:
        stmt = stmt.where(FinancialTransaction.transaction_type == transaction_type)
    if transaction_status:
        stmt = stmt.where(FinancialTransaction.status == transaction_status)
    if start_date:
        stmt = stmt.where(FinancialTransaction.transaction_date >= start_date)
    if end_date:
        stmt = stmt.where(FinancialTransaction.transaction_date <= end_date)
    return list(db.scalars(stmt.order_by(FinancialTransaction.transaction_date.desc()).limit(limit)).all())


@router.post("/transactions", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(payload: TransactionCreate, db: Db, tenant: Tenant, actor: Actor):
    data = payload.model_dump()
    if data["category_id"]:
        _tenant_category(db, tenant.id, data["category_id"], data["transaction_type"])
    if data["financial_account_id"]:
        _tenant_account(db, tenant.id, data["financial_account_id"])
    if data["chart_account_id"]:
        expected = "revenue" if data["transaction_type"] == "income" else "expense"
        _tenant_chart(db, tenant.id, data["chart_account_id"], expected)
    if data["status"] == "paid":
        from app.models import utc_now
        data["paid_at"] = utc_now()
    item = FinancialTransaction(
        company_id=tenant.id,
        created_by_user_id=actor.id,
        **data,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/transactions/{transaction_id}/status", response_model=TransactionOut)
def update_transaction_status(transaction_id: UUID, payload: TransactionStatusUpdate, db: Db, tenant: Tenant):
    item = db.scalar(select(FinancialTransaction).where(
        FinancialTransaction.id == transaction_id, FinancialTransaction.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Lançamento não encontrado.")
    if item.status == "cancelled":
        raise HTTPException(status_code=409, detail="Lançamento cancelado não pode ser alterado.")
    item.status = payload.status
    if payload.status == "paid":
        from app.models import utc_now
        item.paid_at = utc_now()
    else:
        item.paid_at = None
    db.commit()
    db.refresh(item)
    return item
