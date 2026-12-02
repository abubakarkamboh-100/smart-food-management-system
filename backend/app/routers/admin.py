"""Admin router — user management, verifications, complaints, audit logs, stats."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import AuditLog, Complaint, ComplaintStatus, DonationRequest, DonationStatus, FoodItem, FoodStatus, OrganizationProfile, User, UserRole, VerificationStatus, DonorProfile
from app.schemas.schemas import AdminStatsResponse, AdminUserUpdate, ComplaintResponse, ComplaintUpdate, UserPublicResponse, VerificationDecision
from app.utils.dependencies import require_admin

router = APIRouter()


# ---------------------------------------------------------------------------
# System stats
# ---------------------------------------------------------------------------

@router.get("/stats", response_model=AdminStatsResponse)
def get_stats(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    total = db.query(User).count()
    providers = db.query(User).filter(User.role == UserRole.food_provider).count()
    ngos = db.query(User).filter(User.role == UserRole.ngo).count()
    volunteers = db.query(User).filter(User.role == UserRole.volunteer).count()
    active_food = db.query(FoodItem).filter(FoodItem.status != FoodStatus.expired).count()
    pending_ver = db.query(OrganizationProfile).filter(
        OrganizationProfile.verification_status == VerificationStatus.pending
    ).count() + db.query(DonorProfile).filter(
        DonorProfile.verification_status == VerificationStatus.pending
    ).count()
    total_dr = db.query(DonationRequest).count()
    completed = db.query(DonationRequest).filter(DonationRequest.status == DonationStatus.completed).count()
    return AdminStatsResponse(
        total_users=total,
        food_providers=providers,
        ngos=ngos,
        volunteers=volunteers,
        active_food_listings=active_food,
        pending_verifications=pending_ver,
        total_donation_requests=total_dr,
        completed_donations=completed,
    )


# ---------------------------------------------------------------------------
# User management
# ---------------------------------------------------------------------------

@router.get("/users", response_model=List[UserPublicResponse])
def list_users(
    search: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = Query(100, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    q = db.query(User)
    if search:
        q = q.filter(User.full_name.ilike(f"%{search}%") | User.email.ilike(f"%{search}%"))
    if role:
        q = q.filter(User.role == role)
    return q.order_by(User.created_at.desc()).offset(skip).limit(limit).all()


@router.patch("/users/{user_id}", response_model=UserPublicResponse)
def update_user(
    user_id: int,
    payload: AdminUserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user_id == current_user.id:
        raise HTTPException(status_code=403, detail="Admins cannot modify their own account status via this endpoint.")
    if payload.is_active is not None:
        user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    _log(db, current_user.id, "update_user", "User", user_id, f"is_active={user.is_active}")
    return user


# ---------------------------------------------------------------------------
# Verification management
# ---------------------------------------------------------------------------

@router.get("/verifications/orgs")
def pending_org_verifications(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    return db.query(OrganizationProfile).filter(
        OrganizationProfile.verification_status == VerificationStatus.pending
    ).all()


@router.patch("/verifications/orgs/{org_id}")
def decide_org_verification(
    org_id: int,
    payload: VerificationDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    org = db.query(OrganizationProfile).filter(OrganizationProfile.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    org.verification_status = VerificationStatus.verified if payload.action == "verify" else VerificationStatus.rejected
    db.commit()
    _log(db, current_user.id, "verify_org", "OrganizationProfile", org_id, payload.action)
    return {"id": org_id, "status": org.verification_status.value}


@router.patch("/verifications/providers/{donor_id}")
def decide_donor_verification(
    donor_id: int,
    payload: VerificationDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    donor = db.query(DonorProfile).filter(DonorProfile.id == donor_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail="Donor profile not found.")
    donor.verification_status = VerificationStatus.verified if payload.action == "verify" else VerificationStatus.rejected
    db.commit()
    _log(db, current_user.id, "verify_donor", "DonorProfile", donor_id, payload.action)
    return {"id": donor_id, "status": donor.verification_status.value}


# ---------------------------------------------------------------------------
# Food management
# ---------------------------------------------------------------------------

@router.get("/food", response_model=List)
def admin_list_food(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    from app.schemas.schemas import FoodItemResponse
    return db.query(FoodItem).order_by(FoodItem.expiry_datetime.asc()).all()


@router.delete("/food/{item_id}", status_code=204)
def admin_remove_food(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(FoodItem).filter(FoodItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Food item not found.")
    db.delete(item)
    db.commit()
    _log(db, current_user.id, "delete_food", "FoodItem", item_id, "Admin removal")


# ---------------------------------------------------------------------------
# Complaints
# ---------------------------------------------------------------------------

@router.get("/complaints", response_model=List[ComplaintResponse])
def list_complaints(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    return db.query(Complaint).order_by(Complaint.created_at.desc()).all()


@router.patch("/complaints/{complaint_id}", response_model=ComplaintResponse)
def update_complaint(
    complaint_id: int,
    payload: ComplaintUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    c = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    c.status = ComplaintStatus(payload.status)
    if payload.admin_notes:
        c.admin_notes = payload.admin_notes
    db.commit()
    db.refresh(c)
    return c


# ---------------------------------------------------------------------------
# Audit logs
# ---------------------------------------------------------------------------

@router.get("/audit-logs")
def audit_logs(
    skip: int = 0,
    limit: int = Query(100, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return db.query(AuditLog).order_by(AuditLog.created_at.desc()).offset(skip).limit(limit).all()


# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------

def _log(db, actor_id, action, resource_type, resource_id, detail):
    db.add(AuditLog(actor_id=actor_id, action=action, resource_type=resource_type, resource_id=resource_id, detail=detail))
    db.commit()
