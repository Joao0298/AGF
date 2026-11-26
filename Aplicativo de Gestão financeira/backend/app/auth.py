import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_company, get_current_user
from app.models import Company, User
from app.schemas import CompanyResponse, LoginRequest, RegisterRequest, UserResponse
from app.security import create_access_token, hash_password, verify_password


router = APIRouter(prefix="/api/auth", tags=["authentication"])
DatabaseSession = Annotated[Session, Depends(get_db)]
AuthenticatedUser = Annotated[User, Depends(get_current_user)]
AuthenticatedCompany = Annotated[Company, Depends(get_current_company)]

SESSION_COOKIE = "agf_session"
CSRF_COOKIE = "agf_csrf"


def _set_session(response: Response, user: User) -> None:
    secure = settings.app_env.lower() == "production"
    max_age = settings.access_token_expire_minutes * 60
    csrf_token = secrets.token_urlsafe(32)
    response.set_cookie(
        key=SESSION_COOKIE,
        value=create_access_token(user, csrf_token=csrf_token),
        max_age=max_age,
        httponly=True,
        secure=secure,
        samesite="lax",
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE,
        value=csrf_token,
        max_age=max_age,
        httponly=False,
        secure=secure,
        samesite="lax",
        path="/",
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response, db: DatabaseSession) -> UserResponse:
    if db.scalar(select(User.id).where(User.email == payload.email)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este e-mail já está cadastrado.")
    if db.scalar(select(Company.id).where(Company.cnpj == payload.cnpj)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Este CNPJ já está cadastrado.")

    company = Company(name=payload.company_name.strip(), cnpj=payload.cnpj)
    user = User(
        company=company,
        name=payload.name.strip(),
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="admin",
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="E-mail ou CNPJ já cadastrado.",
        ) from None
    db.refresh(user)
    _set_session(response, user)
    return UserResponse.model_validate(user)


@router.post("/login", response_model=UserResponse)
def login(payload: LoginRequest, response: Response, db: DatabaseSession) -> UserResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou senha inválidos.",
        )
    _set_session(response, user)
    return UserResponse.model_validate(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> Response:
    secure = settings.app_env.lower() == "production"
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, secure=secure, samesite="lax")
    response.delete_cookie(CSRF_COOKIE, path="/", httponly=False, secure=secure, samesite="lax")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserResponse)
def current_user(user: AuthenticatedUser) -> UserResponse:
    return UserResponse.model_validate(user)


@router.get("/company", response_model=CompanyResponse)
def current_company(company: AuthenticatedCompany) -> CompanyResponse:
    """Return only the company linked to the authenticated user."""
    return CompanyResponse.model_validate(company)
