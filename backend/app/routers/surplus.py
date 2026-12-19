"""Surplus food router."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import FoodItem, FoodStatus, SurplusFood, User
from app.schemas.schemas import MatchingResponse, SurplusCreate, SurplusResponse
from app.utils.dependencies import get_current_active_user, require_provider, require_ngo_or_admin

router = APIRouter()


@router.post("/", response_model=SurplusResponse, status_code=201)
def create_surplus(
    payload: SurplusCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    food = db.query(FoodItem).filter(FoodItem.id == payload.food_item_id, FoodItem.provider_id == current_user.id).with_for_update().first()
    if not food:
        raise HTTPException(status_code=404, detail="Food item not found or not yours.")
    from app.services.expiry_service import compute_food_status
    if payload.unit != food.unit:raise HTTPException(422,"Use stock unit")
    if db.query(SurplusFood).filter_by(food_item_id=food.id).first():raise HTTPException(409,"This batch has already been listed")
    if compute_food_status(food) == FoodStatus.expired:
        raise HTTPException(status_code=422, detail="Cannot create surplus from expired food.")
    if payload.surplus_quantity > food.quantity:
        raise HTTPException(status_code=422, detail="Surplus quantity exceeds available stock.")

    surplus = SurplusFood(
        food_item_id=payload.food_item_id,
        surplus_quantity=payload.surplus_quantity,
        unit=payload.unit,
        notes=payload.notes,
        is_active=True,
    )
    food.status = FoodStatus.surplus
    db.add(surplus)
    db.commit()
    db.refresh(surplus)

    # Notify top matched verified NGOs about new surplus opportunity
    try:
        from app.services.matching_service import run_weighted_matching
        from app.services.notification_service import notify_user
        matches = run_weighted_matching(surplus.id, db).matches[:3]
        for m in matches:
            notify_user(
                db,
                user_id=m.ngo_user_id,
                title=f"New Matching Surplus: {food.name} (#{surplus.id})",
                message=(
                    f"{surplus.surplus_quantity} {surplus.unit} of {food.name} ({food.category.value}) "
                    f"is available (Match Score: {m.total_score}/100)."
                ),
                notification_type="info",
            )
        db.commit()
    except Exception:
        pass

    return surplus


@router.get("/", response_model=List[SurplusResponse])
def list_surplus(
    is_active: Optional[bool] = Query(True),
    skip: int = 0,
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(SurplusFood)
    if is_active is not None:
        q = q.filter(SurplusFood.is_active == is_active)
    if is_active:
        from datetime import datetime,timezone
        q=q.join(FoodItem).filter(FoodItem.expiry_datetime>datetime.now(timezone.utc),SurplusFood.surplus_quantity>0)
    records=q.offset(skip).limit(limit).all()
    if current_user.role.value=='ngo' and is_active:
        from app.services.matching_service import run_weighted_matching
        for listing in records:
            try:
                result=run_weighted_matching(listing.id,db)
            except ValueError:
                continue
            match=next((m for m in result.matches if m.ngo_user_id==current_user.id),None)
            if match:
                listing.score=match.total_score
                listing.distance=match.distance_km
    return records


@router.get("/{surplus_id}", response_model=SurplusResponse)
def get_surplus(
    surplus_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    s = db.query(SurplusFood).filter(SurplusFood.id == surplus_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Surplus listing not found.")
    return s


@router.get("/{surplus_id}/match", response_model=MatchingResponse)
def match_surplus(
    surplus_id: int,
    algorithm: str = Query("weighted", pattern="^(weighted|nearest)$"),
    weight_distance: float = Query(0.30),
    weight_urgency: float = Query(0.30),
    weight_quantity: float = Query(0.25),
    weight_preference: float = Query(0.15),
    max_km: float = Query(50.0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    from app.services.matching_service import run_weighted_matching, nearest_ngo_match
    try:
        if algorithm == "nearest":
            return nearest_ngo_match(surplus_id, db, max_km=max_km)
        weights = {
            "distance": weight_distance,
            "urgency": weight_urgency,
            "quantity": weight_quantity,
            "preference": weight_preference,
        }
        return run_weighted_matching(surplus_id, db, weights=weights, max_km=max_km)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
