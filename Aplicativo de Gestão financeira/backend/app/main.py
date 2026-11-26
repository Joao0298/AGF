import hmac

import jwt
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select, text

from app.auth import router as auth_router
from app.finance import router as finance_router
from app.dre import router as dre_router
from app.dre_calculation import router as dre_calculation_router
from app.config import settings
from app.database import SessionLocal
from app.models import Company, User
from app.security import decode_access_token, hash_password
from app.seed import seed_demo_financial_data


def initialize_database() -> None:
    if settings.app_env.lower() != "development" or not settings.enable_demo_account:
        return

    with SessionLocal() as db:
        demo_user = db.scalar(select(User).where(User.email == settings.demo_email.lower()))
        company = db.get(Company, demo_user.company_id) if demo_user is not None else None
        if company is None:
            company = db.scalar(select(Company).where(Company.cnpj == "12345678000195"))
        if company is None:
            company = Company(name="Empresa de Demonstração", cnpj="12345678000195")
            db.add(company)
            db.flush()
        if demo_user is None:
            db.add(
                User(
                    company=company,
                    name="Usuario Demo",
                    email=settings.demo_email.lower(),
                    password_hash=hash_password(settings.demo_password.get_secret_value()),
                    role="admin",
                )
            )
        seed_demo_financial_data(db, company)
        db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    initialize_database()
    yield


app = FastAPI(title="AGF API", version="0.3.0", lifespan=lifespan)


@app.middleware("http")
async def protect_cookie_authenticated_mutations(request: Request, call_next):
    unsafe_methods = {"POST", "PUT", "PATCH", "DELETE"}
    has_bearer = request.headers.get("authorization", "").lower().startswith("bearer ")
    session_cookie = request.cookies.get("agf_session")
    auth_bootstrap = request.url.path in {"/api/auth/login", "/api/auth/register"}
    if request.method in unsafe_methods and session_cookie and not has_bearer and not auth_bootstrap:
        csrf_cookie = request.cookies.get("agf_csrf", "")
        csrf_header = request.headers.get("x-csrf-token", "")
        try:
            csrf_claim = decode_access_token(session_cookie).get("csrf", "")
        except jwt.InvalidTokenError:
            csrf_claim = ""
        valid_csrf = bool(csrf_claim and csrf_cookie and csrf_header)
        if valid_csrf:
            valid_csrf = hmac.compare_digest(csrf_claim, csrf_cookie) and hmac.compare_digest(csrf_claim, csrf_header)
        if not valid_csrf:
            return JSONResponse(status_code=403, content={"detail": "Token CSRF ausente ou inválido."})
    return await call_next(request)


app.include_router(auth_router)
app.include_router(finance_router)
app.include_router(dre_router)
app.include_router(dre_calculation_router)


@app.get("/api/health", tags=["health"])
def health() -> dict[str, str]:
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok"}
