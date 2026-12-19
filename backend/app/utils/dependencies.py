"""FastAPI dependencies — current user extraction and role guards."""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import User, UserRole
from app.utils.security import session_version, decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(token)
        user_id: int = int(payload.get("sub", 0))
        if not user_id:
            raise credentials_exc
    except (JWTError, ValueError):
        raise credentials_exc

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user or payload.get("pv") != session_version(user.hashed_password):
        raise credentials_exc
    return user


def get_current_active_user(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive account")
    return current_user


def _require_role(*roles: UserRole):
    def guard(current_user: User = Depends(get_current_active_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access restricted. Required role(s): {[r.value for r in roles]}",
            )
        return current_user
    return guard


require_provider = _require_role(UserRole.food_provider)
require_ngo = _require_role(UserRole.ngo)
require_volunteer = _require_role(UserRole.volunteer)
require_admin = _require_role(UserRole.admin)
require_provider_or_admin = _require_role(UserRole.food_provider, UserRole.admin)
require_ngo_or_admin = _require_role(UserRole.ngo, UserRole.admin)
