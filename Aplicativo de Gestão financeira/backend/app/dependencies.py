from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Company, User
from app.security import decode_access_token, parse_user_id

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Sessão inválida ou expirada.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    # Bearer remains supported for trusted integrations and automated tests.
    # Browser sessions use the HttpOnly cookie and never expose the JWT to JS.
    token = credentials.credentials if credentials is not None else request.cookies.get("agf_session")
    if not token:
        raise unauthorized

    try:
        user_id = parse_user_id(decode_access_token(token)["sub"])
    except (jwt.InvalidTokenError, ValueError, KeyError):
        raise unauthorized from None

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise unauthorized
    return user


def get_current_company(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Company:
    # The tenant is always derived from the authenticated database user.
    # Never accept company_id from request parameters or trust the JWT claim.
    company = db.get(Company, user.company_id)
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Empresa vinculada ao usuário não encontrada.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return company
