"""Authentication router — register, login, me."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    DonorProfile, OrganizationProfile, User, UserRole, VerificationStatus, VolunteerProfile,
)
from app.schemas.schemas import TokenResponse, UserPublicResponse, UserRegisterRequest
from app.utils.dependencies import get_current_active_user
from app.utils.security import session_version, create_access_token, hash_password, verify_password
from app.config import settings

router = APIRouter()


@router.post("/register", response_model=UserPublicResponse, status_code=201)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    role = UserRole(payload.role)
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        hashed_password=hash_password(payload.password),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.flush()  # get user.id

    # Create role-specific profile
    if role == UserRole.food_provider:
        db.add(DonorProfile(user_id=user.id, business_name=payload.full_name,
                            verification_status=VerificationStatus.pending))
    elif role == UserRole.ngo:
        db.add(OrganizationProfile(user_id=user.id, org_name=payload.full_name,
                                   verification_status=VerificationStatus.pending))
    elif role == UserRole.volunteer:
        db.add(VolunteerProfile(user_id=user.id))

    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username, User.is_active == True).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token(
        data={"sub": str(user.id), "role": user.role.value, "pv": session_version(user.hashed_password)},
        expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        role=user.role.value,
        user_id=user.id,
        full_name=user.full_name,
    )


@router.get("/me", response_model=UserPublicResponse)
def me(current_user: User = Depends(get_current_active_user)):
    return current_user
