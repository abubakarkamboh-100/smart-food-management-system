"""Users router — profile management."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import DonorProfile, OrganizationProfile, User
from app.schemas.schemas import DonorProfileUpdate, NgoPreferenceCreate, NgoPreferenceResponse, OrgProfileUpdate, UserPublicResponse, UserUpdateRequest
from app.utils.dependencies import get_current_active_user, require_provider, require_ngo

router = APIRouter()


@router.get("/me", response_model=UserPublicResponse)
def get_my_profile(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.patch("/me", response_model=UserPublicResponse)
def update_my_profile(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/me/provider-profile")
def get_provider_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    profile = db.query(DonorProfile).filter(DonorProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Provider profile not found.")
    return profile


@router.patch("/me/provider-profile")
def update_provider_profile(
    payload: DonorProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    profile = db.query(DonorProfile).filter(DonorProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Provider profile not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/me/ngo-profile")
def get_ngo_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_ngo),
):
    profile = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="NGO profile not found.")
    return profile


@router.patch("/me/ngo-profile")
def update_ngo_profile(
    payload: OrgProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_ngo),
):
    profile = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="NGO profile not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/me/ngo-preferences", response_model=List[NgoPreferenceResponse])
def get_ngo_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_ngo),
):
    from app.models.models import NgoPreference
    org = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == current_user.id).first()
    if not org:
        raise HTTPException(status_code=404, detail="NGO profile not found.")
    return db.query(NgoPreference).filter(NgoPreference.org_id == org.id).all()


@router.post("/me/ngo-preferences", response_model=NgoPreferenceResponse, status_code=201)
def add_ngo_preference(
    payload: NgoPreferenceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_ngo),
):
    from app.models.models import NgoPreference, FoodCategory
    org = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == current_user.id).first()
    if not org:
        raise HTTPException(status_code=404, detail="NGO profile not found.")
    pref = NgoPreference(org_id=org.id, preferred_category=payload.preferred_category)
    db.add(pref)
    db.commit()
    db.refresh(pref)
    return pref
