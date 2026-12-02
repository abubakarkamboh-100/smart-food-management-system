"""Food inventory CRUD router."""
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import FoodItem, FoodStatus, User
from app.schemas.schemas import FoodItemCreate, FoodItemResponse, FoodItemUpdate, InventoryTransactionCreate, InventoryTransactionResponse
from app.utils.dependencies import get_current_active_user, require_provider, require_provider_or_admin
from app.services.expiry_service import compute_food_status, create_expiry_notification, sync_expiry_notifications

router = APIRouter()


def _get_own_item_or_404(item_id: int, provider: User, db: Session) -> FoodItem:
    item = db.query(FoodItem).filter(FoodItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Food item not found.")
    if item.provider_id != provider.id and provider.role.value != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to modify this food item.")
    return item


@router.post("/", response_model=FoodItemResponse, status_code=201)
def create_food_item(
    payload: FoodItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    if payload.quantity <= 0:
        raise HTTPException(status_code=422, detail="Quantity must be greater than zero.")

    item = FoodItem(
        provider_id=current_user.id,
        **payload.model_dump(),
    )
    item.status = compute_food_status(item)
    db.add(item)
    db.flush()
    create_expiry_notification(db, item, item.status)
    db.commit()
    db.refresh(item)
    return item


@router.get("/", response_model=List[FoodItemResponse])
def list_food_items(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    food_status: Optional[str] = Query(None, alias="status"),
    expiry_before: Optional[datetime] = Query(None),
    provider_id: Optional[int] = Query(None),
    skip: int = 0,
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(FoodItem)
    if search:
        q = q.filter(FoodItem.name.ilike(f"%{search}%"))
    if category:
        q = q.filter(FoodItem.category == category)
    if food_status:
        q = q.filter(FoodItem.status == food_status)
    if expiry_before:
        q = q.filter(FoodItem.expiry_datetime <= expiry_before)
    if provider_id:
        q = q.filter(FoodItem.provider_id == provider_id)
    # Non-admins only see their own or public available items
    if current_user.role.value == "food_provider":
        q = q.filter(FoodItem.provider_id == current_user.id)
    elif current_user.role.value in ("ngo", "volunteer"):
        q = q.filter(FoodItem.status.in_([FoodStatus.available, FoodStatus.surplus]))
    return q.order_by(FoodItem.expiry_datetime.asc()).offset(skip).limit(limit).all()


@router.get("/my", response_model=List[FoodItemResponse])
def my_food_items(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    sync_expiry_notifications(db, provider_id=current_user.id)
    return db.query(FoodItem).filter(FoodItem.provider_id == current_user.id).order_by(FoodItem.expiry_datetime.asc()).all()


@router.get("/{item_id}", response_model=FoodItemResponse)
def get_food_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = db.query(FoodItem).filter(FoodItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Food item not found.")
    return item


@router.put("/{item_id}", response_model=FoodItemResponse)
def update_food_item(
    item_id: int,
    payload: FoodItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    item = _get_own_item_or_404(item_id, current_user, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    item.status = compute_food_status(item)
    create_expiry_notification(db, item, item.status)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=204)
def delete_food_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    item = _get_own_item_or_404(item_id, current_user, db)
    db.delete(item)
    db.commit()


@router.post("/{item_id}/transactions", response_model=InventoryTransactionResponse, status_code=201)
def add_transaction(
    item_id: int,
    payload: InventoryTransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    from app.models.models import InventoryTransaction
    item = _get_own_item_or_404(item_id, current_user, db)

    if payload.transaction_type in ("stock_out", "donation", "wastage"):
        if abs(payload.quantity_change) > item.quantity:
            raise HTTPException(status_code=422, detail="Quantity change exceeds available stock.")
        item.quantity -= abs(payload.quantity_change)
    else:
        item.quantity += abs(payload.quantity_change)

    tx = InventoryTransaction(
        food_item_id=item_id,
        transaction_type=payload.transaction_type,
        quantity_change=payload.quantity_change,
        notes=payload.notes,
        created_by_id=current_user.id,
    )
    item.status = compute_food_status(item)
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx
