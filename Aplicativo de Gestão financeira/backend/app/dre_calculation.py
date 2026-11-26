import ast
import re
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile
from xml.sax.saxutils import escape
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_company
from app.models import Company, DREAccount, DREAccountValue, DREModel

router = APIRouter(prefix="/api/dre", tags=["dre-calculation"])
Db = Annotated[Session, Depends(get_db)]
Tenant = Annotated[Company, Depends(get_current_company)]
CENT = Decimal("0.01")
REFERENCE = re.compile(r"\{([A-Za-z0-9_.-]{1,40})\}")


class DREValueInput(BaseModel):
    value: Decimal = Field(ge=0, max_digits=14, decimal_places=2)


class DREValueOut(BaseModel):
    account_id: UUID
    period: str
    value: Decimal


class DRECalculatedLine(BaseModel):
    account_id: UUID
    code: str
    name: str
    parent_id: UUID | None
    value_type: str
    classification: str
    value: Decimal
    is_input: bool
    formula: str | None


class DRECalculationOut(BaseModel):
    model_id: UUID
    model_name: str
    period: str
    lines: list[DRECalculatedLine]
    total_inputs: int


def _validate_period(period: str) -> str:
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", period):
        raise HTTPException(status_code=422, detail="Período inválido. Use o formato AAAA-MM.")
    return period


def _get_active_model(db: Session, tenant_id: UUID, model_id: UUID) -> DREModel:
    model = db.scalar(select(DREModel).where(
        DREModel.id == model_id, DREModel.company_id == tenant_id
    ))
    if model is None:
        raise HTTPException(status_code=404, detail="Modelo de DRE não encontrado.")
    if not model.is_active:
        raise HTTPException(status_code=409, detail="O modelo de DRE está inativo.")
    return model


@router.put(
    "/models/{model_id}/accounts/{account_id}/values/{period}",
    response_model=DREValueOut,
)
def save_input_value(
    model_id: UUID,
    account_id: UUID,
    period: str,
    payload: DREValueInput,
    db: Db,
    tenant: Tenant,
):
    period = _validate_period(period)
    _get_active_model(db, tenant.id, model_id)
    account = db.scalar(select(DREAccount).where(
        DREAccount.id == account_id,
        DREAccount.model_id == model_id,
        DREAccount.company_id == tenant.id,
        DREAccount.is_active.is_(True),
    ))
    if account is None:
        raise HTTPException(status_code=404, detail="Conta ativa não encontrada neste modelo.")
    if account.value_type != "INPUT":
        raise HTTPException(status_code=422, detail="Valores manuais só podem ser lançados em contas do tipo INPUT.")

    item = db.scalar(select(DREAccountValue).where(
        DREAccountValue.company_id == tenant.id,
        DREAccountValue.model_id == model_id,
        DREAccountValue.account_id == account_id,
        DREAccountValue.period == period,
    ))
    if item is None:
        item = DREAccountValue(
            company_id=tenant.id,
            model_id=model_id,
            account_id=account_id,
            period=period,
            value=payload.value,
        )
        db.add(item)
    else:
        item.value = payload.value

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Conflito ao salvar o valor da conta.") from None
    db.refresh(item)
    return DREValueOut(account_id=item.account_id, period=item.period, value=item.value)


@router.get("/models/{model_id}/calculate/{period}", response_model=DRECalculationOut)
def calculate_dre(model_id: UUID, period: str, db: Db, tenant: Tenant):
    period = _validate_period(period)
    model = _get_active_model(db, tenant.id, model_id)
    accounts = list(db.scalars(select(DREAccount).where(
        DREAccount.company_id == tenant.id,
        DREAccount.model_id == model_id,
        DREAccount.is_active.is_(True),
    ).order_by(DREAccount.sort_order, DREAccount.code)).all())
    values = list(db.scalars(select(DREAccountValue).where(
        DREAccountValue.company_id == tenant.id,
        DREAccountValue.model_id == model_id,
        DREAccountValue.period == period,
    )).all())

    by_id = {account.id: account for account in accounts}
    by_code = {account.code: account for account in accounts}
    input_values = {item.account_id: item.value for item in values}
    children: dict[UUID, list[DREAccount]] = {}
    for account in accounts:
        if account.parent_id in by_id:
            children.setdefault(account.parent_id, []).append(account)

    calculated: dict[UUID, Decimal] = {}
    visiting: set[UUID] = set()

    def evaluate(account: DREAccount) -> Decimal:
        if account.id in calculated:
            return calculated[account.id]
        if account.id in visiting:
            raise HTTPException(status_code=422, detail="Dependência circular detectada na DRE.")
        visiting.add(account.id)
        if account.value_type == "INPUT":
            result = input_values.get(account.id, Decimal("0.00"))
        elif account.value_type == "CALCULATED_SUM":
            result = sum((evaluate(child) for child in children.get(account.id, [])), Decimal("0.00"))
        elif account.value_type == "CALCULATED_FORMULA":
            formula = account.formula or ""
            references: dict[str, Decimal] = {}

            def replace_reference(match: re.Match[str]) -> str:
                code = match.group(1)
                target = by_code.get(code)
                if target is None:
                    raise HTTPException(status_code=422, detail=f"Fórmula da conta {account.code}: código {code} não encontrado.")
                key = f"REF{len(references)}"
                references[key] = evaluate(target)
                return key

            expression = REFERENCE.sub(replace_reference, formula)
            if "{" in expression or "}" in expression:
                raise HTTPException(status_code=422, detail=f"Referência inválida na fórmula da conta {account.code}.")
            try:
                tree = ast.parse(expression, mode="eval")
                result = _safe_math(tree, references)
            except (SyntaxError, ArithmeticError):
                raise HTTPException(status_code=422, detail=f"Fórmula inválida ou divisão por zero na conta {account.code}.") from None
        else:
            raise HTTPException(status_code=422, detail=f"Tipo de valor não suportado na conta {account.code}.")

        try:
            result = result.quantize(CENT, rounding=ROUND_HALF_UP)
        except InvalidOperation:
            raise HTTPException(status_code=422, detail=f"Resultado excede a precisão permitida na conta {account.code}.") from None
        if not result.is_finite() or abs(result) >= Decimal("1000000000000"):
            raise HTTPException(status_code=422, detail=f"Resultado excede o limite numérico na conta {account.code}.")
        visiting.remove(account.id)
        calculated[account.id] = result
        return result

    lines = [
        DRECalculatedLine(
            account_id=account.id,
            code=account.code,
            name=account.name,
            parent_id=account.parent_id,
            value_type=account.value_type,
            classification=account.classification,
            value=evaluate(account),
            is_input=account.value_type == "INPUT",
            formula=account.formula,
        )
        for account in accounts
    ]
    return DRECalculationOut(
        model_id=model.id,
        model_name=model.name,
        period=period,
        lines=lines,
        total_inputs=sum(1 for account in accounts if account.value_type == "INPUT"),
    )


class DREComparisonLine(BaseModel):
    account_id: UUID
    code: str
    name: str
    parent_id: UUID | None
    value_type: str
    previous_value: Decimal
    current_value: Decimal
    variance: Decimal
    variance_percent: Decimal | None


class DREComparisonOut(BaseModel):
    model_id: UUID
    model_name: str
    previous_period: str
    current_period: str
    lines: list[DREComparisonLine]


@router.get("/models/{model_id}/compare/{previous_period}/{current_period}", response_model=DREComparisonOut)
def compare_dre_periods(
    model_id: UUID,
    previous_period: str,
    current_period: str,
    db: Db,
    tenant: Tenant,
):
    previous_period = _validate_period(previous_period)
    current_period = _validate_period(current_period)
    if previous_period == current_period:
        raise HTTPException(status_code=422, detail="Selecione competências diferentes para comparação.")

    previous = calculate_dre(model_id, previous_period, db, tenant)
    current = calculate_dre(model_id, current_period, db, tenant)
    previous_by_id = {line.account_id: line for line in previous.lines}
    current_by_id = {line.account_id: line for line in current.lines}
    if previous_by_id.keys() != current_by_id.keys():
        raise HTTPException(
            status_code=409,
            detail="A estrutura de contas mudou entre as competências. Compare períodos com a mesma estrutura.",
        )

    lines: list[DREComparisonLine] = []
    for current_line in current.lines:
        previous_line = previous_by_id[current_line.account_id]
        variance = (current_line.value - previous_line.value).quantize(CENT)
        percent = None
        if previous_line.value != 0:
            percent = ((variance / abs(previous_line.value)) * Decimal("100")).quantize(
                CENT, rounding=ROUND_HALF_UP
            )
        lines.append(DREComparisonLine(
            account_id=current_line.account_id,
            code=current_line.code,
            name=current_line.name,
            parent_id=current_line.parent_id,
            value_type=current_line.value_type,
            previous_value=previous_line.value,
            current_value=current_line.value,
            variance=variance,
            variance_percent=percent,
        ))

    return DREComparisonOut(
        model_id=current.model_id,
        model_name=current.model_name,
        previous_period=previous_period,
        current_period=current_period,
        lines=lines,
    )



@router.get("/models/{model_id}/export/{period}.xlsx")
def export_dre_xlsx(model_id: UUID, period: str, db: Db, tenant: Tenant):
    report = calculate_dre(model_id, period, db, tenant)
    headers = ["Código", "Conta", "Tipo", "Classificação", "Competência", "Valor (BRL)"]
    rows = [headers] + [[
        line.code,
        line.name,
        line.value_type,
        line.classification,
        report.period,
        line.value,
    ] for line in report.lines]

    def column_name(index: int) -> str:
        result = ""
        while index:
            index, remainder = divmod(index - 1, 26)
            result = chr(65 + remainder) + result
        return result

    sheet_rows: list[str] = []
    for row_number, row in enumerate(rows, start=1):
        cells: list[str] = []
        for column_number, value in enumerate(row, start=1):
            reference = f"{column_name(column_number)}{row_number}"
            if isinstance(value, Decimal):
                cells.append(f'<c r="{reference}" t="n"><v>{value}</v></c>')
            else:
                text_value = escape(str(value))
                cells.append(f'<c r="{reference}" t="inlineStr"><is><t xml:space="preserve">{text_value}</t></is></c>')
        sheet_rows.append(f'<row r="{row_number}">{"".join(cells)}</row>')

    worksheet = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<dimension ref="A1:F{len(rows)}"/><sheetData>{"".join(sheet_rows)}</sheetData>'
        '</worksheet>'
    )
    workbook = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="DRE" sheetId="1" r:id="rId1"/></sheets></workbook>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '</Types>'
    )
    root_relationships = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        '</Relationships>'
    )
    workbook_relationships = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        '</Relationships>'
    )
    output = BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", content_types)
        archive.writestr("_rels/.rels", root_relationships)
        archive.writestr("xl/workbook.xml", workbook)
        archive.writestr("xl/_rels/workbook.xml.rels", workbook_relationships)
        archive.writestr("xl/worksheets/sheet1.xml", worksheet)
    return Response(
        content=output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="DRE-{report.period}.xlsx"'},
    )


class DREMonthlyTrend(BaseModel):
    period: str
    revenue: Decimal
    net_revenue: Decimal
    gross_profit: Decimal
    operating_result: Decimal
    net_result: Decimal


class DREIndicatorsOut(BaseModel):
    model_id: UUID
    model_name: str
    period: str
    classified_input_count: int
    revenue: Decimal
    deductions: Decimal
    net_revenue: Decimal
    costs: Decimal
    gross_profit: Decimal
    operating_expenses: Decimal
    operating_result: Decimal
    financial_income: Decimal
    financial_expenses: Decimal
    other_income: Decimal
    other_expenses: Decimal
    taxes: Decimal
    net_result: Decimal
    gross_margin_percent: Decimal | None
    operating_margin_percent: Decimal | None
    net_margin_percent: Decimal | None
    monthly_trend: list[DREMonthlyTrend]


def _indicator_totals(report: DRECalculationOut) -> dict[str, Decimal | int]:
    totals: dict[str, Decimal | int] = {
        "REVENUE": Decimal("0.00"),
        "DEDUCTIONS": Decimal("0.00"),
        "COSTS": Decimal("0.00"),
        "OPERATING_EXPENSES": Decimal("0.00"),
        "FINANCIAL_INCOME": Decimal("0.00"),
        "FINANCIAL_EXPENSES": Decimal("0.00"),
        "OTHER_INCOME": Decimal("0.00"),
        "OTHER_EXPENSES": Decimal("0.00"),
        "TAXES": Decimal("0.00"),
        "count": 0,
    }
    for line in report.lines:
        if line.is_input and line.classification != "NONE":
            totals[line.classification] = Decimal(totals[line.classification]) + line.value
            totals["count"] = int(totals["count"]) + 1
    return totals


def _percent(numerator: Decimal, denominator: Decimal) -> Decimal | None:
    if denominator == 0:
        return None
    return (numerator / denominator * Decimal("100")).quantize(CENT, rounding=ROUND_HALF_UP)


@router.get("/models/{model_id}/indicators/{period}", response_model=DREIndicatorsOut)
def get_dre_indicators(model_id: UUID, period: str, db: Db, tenant: Tenant):
    period = _validate_period(period)
    report = calculate_dre(model_id, period, db, tenant)
    totals = _indicator_totals(report)
    revenue = Decimal(totals["REVENUE"])
    deductions = Decimal(totals["DEDUCTIONS"])
    net_revenue = revenue - deductions
    costs = Decimal(totals["COSTS"])
    gross_profit = net_revenue - costs
    operating_expenses = Decimal(totals["OPERATING_EXPENSES"])
    operating_result = gross_profit - operating_expenses
    financial_income = Decimal(totals["FINANCIAL_INCOME"])
    financial_expenses = Decimal(totals["FINANCIAL_EXPENSES"])
    other_income = Decimal(totals["OTHER_INCOME"])
    other_expenses = Decimal(totals["OTHER_EXPENSES"])
    taxes = Decimal(totals["TAXES"])
    net_result = operating_result + financial_income - financial_expenses + other_income - other_expenses - taxes

    year, month = (int(part) for part in period.split("-"))
    trend: list[DREMonthlyTrend] = []
    for offset in range(11, -1, -1):
        month_index = year * 12 + (month - 1) - offset
        trend_year, month_zero = divmod(month_index, 12)
        trend_period = f"{trend_year:04d}-{month_zero + 1:02d}"
        month_report = calculate_dre(model_id, trend_period, db, tenant)
        month_totals = _indicator_totals(month_report)
        month_revenue = Decimal(month_totals["REVENUE"])
        month_net_revenue = month_revenue - Decimal(month_totals["DEDUCTIONS"])
        month_gross_profit = month_net_revenue - Decimal(month_totals["COSTS"])
        month_operating = month_gross_profit - Decimal(month_totals["OPERATING_EXPENSES"])
        month_net = (
            month_operating
            + Decimal(month_totals["FINANCIAL_INCOME"])
            - Decimal(month_totals["FINANCIAL_EXPENSES"])
            + Decimal(month_totals["OTHER_INCOME"])
            - Decimal(month_totals["OTHER_EXPENSES"])
            - Decimal(month_totals["TAXES"])
        )
        trend.append(DREMonthlyTrend(
            period=trend_period,
            revenue=month_revenue,
            net_revenue=month_net_revenue,
            gross_profit=month_gross_profit,
            operating_result=month_operating,
            net_result=month_net,
        ))

    return DREIndicatorsOut(
        model_id=report.model_id,
        model_name=report.model_name,
        period=period,
        classified_input_count=int(totals["count"]),
        revenue=revenue,
        deductions=deductions,
        net_revenue=net_revenue,
        costs=costs,
        gross_profit=gross_profit,
        operating_expenses=operating_expenses,
        operating_result=operating_result,
        financial_income=financial_income,
        financial_expenses=financial_expenses,
        other_income=other_income,
        other_expenses=other_expenses,
        taxes=taxes,
        net_result=net_result,
        gross_margin_percent=_percent(gross_profit, net_revenue),
        operating_margin_percent=_percent(operating_result, net_revenue),
        net_margin_percent=_percent(net_result, net_revenue),
        monthly_trend=trend,
    )


def _safe_math(node: ast.AST, references: dict[str, Decimal]) -> Decimal:
    if isinstance(node, ast.Expression):
        return _safe_math(node.body, references)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
        return Decimal(str(node.value))
    if isinstance(node, ast.Name) and node.id in references:
        return references[node.id]
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        value = _safe_math(node.operand, references)
        return value if isinstance(node.op, ast.UAdd) else -value
    if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub, ast.Mult, ast.Div)):
        left = _safe_math(node.left, references)
        right = _safe_math(node.right, references)
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult):
            return left * right
        if right == 0:
            raise ZeroDivisionError
        return left / right
    raise InvalidOperation("Operação não permitida na fórmula.")
