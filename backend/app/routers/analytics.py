"""Analytics, Impact, Demand Prediction, Matching Research & Map Data router — Part 4."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import User, UserRole
from app.services.analytics_service import get_admin_analytics, get_food_impact, get_map_data
from app.services.matching_service import compare_matching_algorithms
from app.services.prediction_service import forecast_food_demand
from app.utils.dependencies import get_current_active_user, require_admin, require_provider_or_admin

router = APIRouter()


@router.get("/overview")
def analytics_overview(
    period: str = Query("all", pattern="^(daily|weekly|monthly|yearly|custom|all)$"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return get_admin_analytics(db, period=period, start_date=start_date, end_date=end_date)


@router.get("/impact")
def food_impact(
    period: str = Query("all", pattern="^(daily|weekly|monthly|yearly|custom|all)$"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return get_food_impact(db, period=period, start_date=start_date, end_date=end_date, user=current_user)


@router.get("/demand-prediction")
def demand_prediction(
    ngo_user_id: Optional[int] = Query(None),
    category: Optional[str] = Query(None),
    horizon_days: int = Query(7, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if current_user.role not in (UserRole.admin, UserRole.ngo):
        raise HTTPException(status_code=403, detail="Only Admin and NGO users can access demand predictions.")
    target_ngo_id = current_user.id if current_user.role == UserRole.ngo else ngo_user_id
    return forecast_food_demand(
        db,
        ngo_user_id=target_ngo_id,
        category=category,
        horizon_days=horizon_days,
    )


@router.get("/matching-comparison")
def matching_comparison(
    max_km: float = Query(50.0, ge=1.0, le=500.0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    return compare_matching_algorithms(db, max_km=max_km)


@router.get("/map-data")
def map_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return get_map_data(db)
