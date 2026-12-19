"""Donation requests router."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import DonationRequest, DonationStatus, FoodStatus, OrganizationProfile, SurplusFood, User, VerificationStatus
from app.schemas.schemas import DonationRequestCreate, DonationRequestDecision, DonationRequestResponse
from app.utils.dependencies import get_current_active_user, require_ngo, require_provider_or_admin

router = APIRouter()


@router.post("/", response_model=DonationRequestResponse, status_code=201)
def create_request(
    payload: DonationRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_ngo),
):
    # Verify NGO is verified
    org = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == current_user.id).first()
    if not org or org.verification_status != VerificationStatus.verified:
        raise HTTPException(status_code=403, detail="Only verified NGOs can request food donations.")

    surplus = db.query(SurplusFood).filter(
        SurplusFood.id == payload.surplus_food_id,
        SurplusFood.is_active == True,
    ).first()
    if not surplus:
        raise HTTPException(status_code=404, detail="Surplus listing not found or inactive.")

    # Check food not expired
    from app.services.expiry_service import compute_food_status
    if compute_food_status(surplus.food_item) == FoodStatus.expired:
        raise HTTPException(status_code=422, detail="This food has expired and cannot be requested.")

    # Prevent duplicate active requests from same NGO
    existing = db.query(DonationRequest).filter(
        DonationRequest.surplus_food_id == payload.surplus_food_id,
        DonationRequest.requester_id == current_user.id,
        DonationRequest.status.in_([DonationStatus.pending, DonationStatus.approved]),
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="You already have an active request for this surplus listing.")

    if payload.unit != surplus.unit: raise HTTPException(422,"Unit mismatch")
    if payload.requested_quantity > surplus.surplus_quantity:
        raise HTTPException(status_code=422, detail="Requested quantity exceeds available surplus quantity.")

    dr = DonationRequest(
        surplus_food_id=payload.surplus_food_id,
        requester_id=current_user.id,
        ngo_org_id=org.id,
        requested_quantity=payload.requested_quantity,
        unit=payload.unit,
        notes=payload.notes,
        status=DonationStatus.pending,
    )
    db.add(dr)
    db.commit()
    db.refresh(dr)

    # Notify Food Provider of new donation request
    if surplus.food_item:
        from app.services.notification_service import notify_user
        notify_user(
            db,
            user_id=surplus.food_item.provider_id,
            title=f"New Donation Request (#{dr.id})",
            message=f"{org.org_name} requested {dr.requested_quantity} {dr.unit} of {surplus.food_item.name}.",
            notification_type="info",
            commit=True,
        )
    return dr


@router.get("/my", response_model=List[DonationRequestResponse])
def my_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return db.query(DonationRequest).filter(DonationRequest.requester_id == current_user.id).order_by(DonationRequest.created_at.desc()).all()


@router.get("/incoming", response_model=List[DonationRequestResponse])
def incoming_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    """Food providers see requests targeting their surplus listings."""
    from app.models.models import FoodItem
    if current_user.role.value == "admin":
        return db.query(DonationRequest).order_by(DonationRequest.created_at.desc()).all()
    # Join through surplus_food → food_item → provider
    return (
        db.query(DonationRequest)
        .join(SurplusFood, DonationRequest.surplus_food_id == SurplusFood.id)
        .join(FoodItem, SurplusFood.food_item_id == FoodItem.id)
        .filter(FoodItem.provider_id == current_user.id)
        .order_by(DonationRequest.created_at.desc())
        .all()
    )


@router.post("/{request_id}/decision", response_model=DonationRequestResponse)
def decide_request(
    request_id: int,
    payload: DonationRequestDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    dr = db.query(DonationRequest).filter(DonationRequest.id == request_id).with_for_update().first()
    if not dr:
        raise HTTPException(status_code=404, detail="Donation request not found.")
    surplus_obj = db.query(SurplusFood).filter(SurplusFood.id == dr.surplus_food_id).with_for_update().first()
    food_obj = surplus_obj.food_item if surplus_obj else None
    if current_user.role.value != "admin" and (not food_obj or food_obj.provider_id != current_user.id):
        raise HTTPException(status_code=403, detail="You can only decide on donation requests for your own food listings.")
    if payload.action=="approve" and food_obj:
        from app.services.expiry_service import compute_food_status
        if compute_food_status(food_obj)==FoodStatus.expired: raise HTTPException(422,"Food expired")
    if dr.status != DonationStatus.pending:
        raise HTTPException(status_code=409, detail="Request has already been decided.")

    if payload.action == "approve":
        dr.status = DonationStatus.approved
        # Deduct from surplus quantity (use DB transaction to prevent double-booking)
        surplus = db.query(SurplusFood).filter(SurplusFood.id == dr.surplus_food_id).with_for_update().first()
        if dr.requested_quantity > surplus.surplus_quantity:
            raise HTTPException(status_code=409, detail="Insufficient surplus quantity — may have been reserved by another request.")
        surplus.surplus_quantity -= dr.requested_quantity
        if surplus.surplus_quantity <= 0:
            surplus.is_active = False
    else:
        dr.status = DonationStatus.rejected
        dr.rejection_reason = payload.rejection_reason

    from app.services.notification_service import notify_user
    food_label = food_obj.name if food_obj else f"Surplus #{dr.surplus_food_id}"
    if payload.action == "approve":
        notify_user(
            db,
            user_id=dr.requester_id,
            title=f"Donation Request Approved (#{dr.id})",
            message=f"Your request for {dr.requested_quantity} {dr.unit} of {food_label} has been approved.",
            notification_type="success",
        )
    else:
        notify_user(
            db,
            user_id=dr.requester_id,
            title=f"Donation Request Rejected (#{dr.id})",
            message=f"Your request for {food_label} was rejected. {dr.rejection_reason or ''}".strip(),
            notification_type="warning",
        )

    db.commit()
    db.refresh(dr)
    return dr


@router.post("/{request_id}/cancel", response_model=DonationRequestResponse)
def cancel_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    dr = db.query(DonationRequest).filter(DonationRequest.id == request_id, DonationRequest.requester_id == current_user.id).first()
    if not dr:
        raise HTTPException(status_code=404, detail="Request not found or not yours.")
    if dr.status not in (DonationStatus.pending,):
        raise HTTPException(status_code=409, detail="Only pending requests can be cancelled.")
    dr.status = DonationStatus.cancelled
    db.commit()
    db.refresh(dr)
    return dr
