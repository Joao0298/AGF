from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_company
from app.models import Company, DREAccount, DREModel

router = APIRouter(prefix="/api/dre", tags=["dre"])
Db = Annotated[Session, Depends(get_db)]
Tenant = Annotated[Company, Depends(get_current_company)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class DREModelCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=500)


class DREModelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class DREModelOut(ORMModel):
    id: UUID
    name: str
    description: str | None
    is_active: bool


class DREAccountCreate(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=180)
    parent_id: UUID | None = None
    value_type: str = Field(default="INPUT", pattern="^(INPUT|CALCULATED_SUM|CALCULATED_FORMULA)$")
    classification: str = Field(default="NONE", pattern="^(NONE|REVENUE|DEDUCTIONS|COSTS|OPERATING_EXPENSES|FINANCIAL_INCOME|FINANCIAL_EXPENSES|OTHER_INCOME|OTHER_EXPENSES|TAXES)$")
    formula: str | None = Field(default=None, max_length=1000)
    sort_order: int = Field(default=0, ge=0, le=100000)
    metadata: dict | None = None


class DREAccountUpdate(BaseModel):
    code: str | None = Field(default=None, min_length=1, max_length=40)
    name: str | None = Field(default=None, min_length=1, max_length=180)
    parent_id: UUID | None = None
    value_type: str | None = Field(default=None, pattern="^(INPUT|CALCULATED_SUM|CALCULATED_FORMULA)$")
    classification: str | None = Field(default=None, pattern="^(NONE|REVENUE|DEDUCTIONS|COSTS|OPERATING_EXPENSES|FINANCIAL_INCOME|FINANCIAL_EXPENSES|OTHER_INCOME|OTHER_EXPENSES|TAXES)$")
    formula: str | None = Field(default=None, max_length=1000)
    sort_order: int | None = Field(default=None, ge=0, le=100000)
    metadata: dict | None = None
    is_active: bool | None = None


class DREAccountOut(ORMModel):
    id: UUID
    model_id: UUID
    parent_id: UUID | None
    code: str
    name: str
    value_type: str
    classification: str
    formula: str | None
    sort_order: int
    metadata: dict | None = Field(validation_alias="metadata_json")
    is_active: bool


def _get_model(db: Session, tenant_id: UUID, model_id: UUID) -> DREModel:
    item = db.scalar(select(DREModel).where(
        DREModel.id == model_id, DREModel.company_id == tenant_id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Modelo de DRE não encontrado.")
    return item


def _validate_parent(db: Session, tenant_id: UUID, model_id: UUID, parent_id: UUID | None, account_id: UUID | None = None) -> None:
    if parent_id is None:
        return
    if account_id is not None and parent_id == account_id:
        raise HTTPException(status_code=422, detail="Uma conta não pode ser pai de si mesma.")
    parent = db.scalar(select(DREAccount).where(
        DREAccount.id == parent_id,
        DREAccount.company_id == tenant_id,
        DREAccount.model_id == model_id,
        DREAccount.is_active.is_(True),
    ))
    if parent is None:
        raise HTTPException(status_code=422, detail="Conta pai inválida para este modelo e empresa.")
    if account_id is not None:
        current = parent
        visited: set[UUID] = set()
        while current is not None and current.id not in visited:
            if current.id == account_id:
                raise HTTPException(status_code=422, detail="A hierarquia não pode criar ciclos.")
            visited.add(current.id)
            if current.parent_id is None:
                break
            current = db.get(DREAccount, current.parent_id)


@router.get("/models", response_model=list[DREModelOut])
def list_models(
    db: Db,
    tenant: Tenant,
    include_inactive: bool = Query(default=False),
):
    stmt = select(DREModel).where(DREModel.company_id == tenant.id)
    if not include_inactive:
        stmt = stmt.where(DREModel.is_active.is_(True))
    return list(db.scalars(stmt.order_by(DREModel.name)).all())


@router.post("/models", response_model=DREModelOut, status_code=status.HTTP_201_CREATED)
def create_model(payload: DREModelCreate, db: Db, tenant: Tenant):
    item = DREModel(company_id=tenant.id, **payload.model_dump())
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Já existe um modelo de DRE com esse nome.") from None
    db.refresh(item)
    return item


@router.get("/models/{model_id}", response_model=DREModelOut)
def get_model(model_id: UUID, db: Db, tenant: Tenant):
    return _get_model(db, tenant.id, model_id)


@router.patch("/models/{model_id}", response_model=DREModelOut)
def update_model(model_id: UUID, payload: DREModelUpdate, db: Db, tenant: Tenant):
    item = _get_model(db, tenant.id, model_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Já existe um modelo de DRE com esse nome.") from None
    db.refresh(item)
    return item


@router.delete("/models/{model_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_model(model_id: UUID, db: Db, tenant: Tenant):
    item = _get_model(db, tenant.id, model_id)
    item.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/models/{model_id}/accounts", response_model=list[DREAccountOut])
def list_accounts(model_id: UUID, db: Db, tenant: Tenant):
    _get_model(db, tenant.id, model_id)
    stmt = select(DREAccount).where(
        DREAccount.company_id == tenant.id,
        DREAccount.model_id == model_id,
    ).order_by(DREAccount.sort_order, DREAccount.code)
    return list(db.scalars(stmt).all())


@router.post("/models/{model_id}/accounts", response_model=DREAccountOut, status_code=status.HTTP_201_CREATED)
def create_account(model_id: UUID, payload: DREAccountCreate, db: Db, tenant: Tenant):
    model = _get_model(db, tenant.id, model_id)
    if not model.is_active:
        raise HTTPException(status_code=409, detail="Não é possível alterar um modelo inativo.")
    data = payload.model_dump()
    _validate_parent(db, tenant.id, model_id, data["parent_id"])
    if data["parent_id"] is not None:
        parent = db.get(DREAccount, data["parent_id"])
        if parent is not None and parent.classification != "NONE":
            raise HTTPException(status_code=422, detail="Uma conta classificada não pode receber contas filhas.")
    if data["value_type"] == "CALCULATED_FORMULA" and not data["formula"]:
        raise HTTPException(status_code=422, detail="Contas calculadas por fórmula precisam informar uma fórmula.")
    if data["value_type"] != "INPUT" and data["classification"] != "NONE":
        raise HTTPException(status_code=422, detail="Classifique apenas contas de entrada manual (INPUT).")
    item = DREAccount(
        company_id=tenant.id,
        model_id=model_id,
        metadata_json=data.pop("metadata"),
        **data,
    )
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Já existe uma conta com esse código neste modelo.") from None
    db.refresh(item)
    return item


@router.patch("/accounts/{account_id}", response_model=DREAccountOut)
def update_account(account_id: UUID, payload: DREAccountUpdate, db: Db, tenant: Tenant):
    item = db.scalar(select(DREAccount).where(
        DREAccount.id == account_id, DREAccount.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Conta de DRE não encontrada.")
    if not _get_model(db, tenant.id, item.model_id).is_active:
        raise HTTPException(status_code=409, detail="Não é possível alterar contas de um modelo inativo.")
    data = payload.model_dump(exclude_unset=True)
    if "parent_id" in data:
        _validate_parent(db, tenant.id, item.model_id, data["parent_id"], item.id)
        if data["parent_id"] is not None:
            parent = db.get(DREAccount, data["parent_id"])
            if parent is not None and parent.classification != "NONE":
                raise HTTPException(status_code=422, detail="Uma conta classificada não pode receber contas filhas.")
    if "classification" in data and data["classification"] is None:
        raise HTTPException(status_code=422, detail="A classificação não pode ser nula; use NONE para remover a classificação.")
    value_type = data.get("value_type", item.value_type)
    formula = data.get("formula", item.formula)
    if value_type == "CALCULATED_FORMULA" and not formula:
        raise HTTPException(status_code=422, detail="Contas calculadas por fórmula precisam informar uma fórmula.")
    classification = data.get("classification", item.classification)
    if value_type != "INPUT" and classification != "NONE":
        raise HTTPException(status_code=422, detail="Classifique apenas contas de entrada manual (INPUT).")
    if classification != "NONE":
        has_children = db.scalar(select(DREAccount.id).where(
            DREAccount.parent_id == item.id, DREAccount.is_active.is_(True)
        ).limit(1))
        if has_children is not None:
            raise HTTPException(status_code=422, detail="Classifique apenas contas de entrada sem contas filhas para evitar dupla contagem.")
    if "metadata" in data:
        item.metadata_json = data.pop("metadata")
    for key, value in data.items():
        setattr(item, key, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Já existe uma conta com esse código neste modelo.") from None
    db.refresh(item)
    return item


@router.delete("/accounts/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_account(account_id: UUID, db: Db, tenant: Tenant):
    item = db.scalar(select(DREAccount).where(
        DREAccount.id == account_id, DREAccount.company_id == tenant.id
    ))
    if item is None:
        raise HTTPException(status_code=404, detail="Conta de DRE não encontrada.")
    item.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
