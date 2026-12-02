"""Expiry and food status computation service."""
from datetime import datetime, timedelta, timezone

from app.models.models import FoodItem, FoodStatus, Notification

EXPIRY_WARNING_HOURS = 24  # flag as "expiring_soon" within this many hours


def compute_food_status(item: FoodItem) -> FoodStatus:
    """
    Determine the correct FoodStatus for a food item based on expiry_datetime.
    Does NOT auto-mark surplus — that is a provider action.
    """
    now = datetime.now(timezone.utc)

    # Normalize to UTC-aware if naive
    expiry = item.expiry_datetime
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)

    if now >= expiry:
        return FoodStatus.expired
    if now >= expiry - timedelta(hours=EXPIRY_WARNING_HOURS):
        return FoodStatus.expiring_soon

    # Preserve surplus/reserved/donated statuses set by business logic
    if item.status in (FoodStatus.surplus, FoodStatus.reserved, FoodStatus.donated):
        return item.status

    return FoodStatus.available


def get_expiring_soon_items(db, provider_id: int | None = None):
    """Return food items that are expiring within EXPIRY_WARNING_HOURS."""
    from app.models.models import FoodItem
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(hours=EXPIRY_WARNING_HOURS)

    q = db.query(FoodItem).filter(
        FoodItem.expiry_datetime > now,
        FoodItem.expiry_datetime <= cutoff,
        FoodItem.status != FoodStatus.donated,
    )
    if provider_id:
        q = q.filter(FoodItem.provider_id == provider_id)
    return q.order_by(FoodItem.expiry_datetime.asc()).all()


def _expiry_notification_title(item: FoodItem, status: FoodStatus) -> str:
    prefix = "Expired" if status == FoodStatus.expired else "Expiring Soon"
    return f"{prefix}: {item.name} (#{item.id})"


def create_expiry_notification(db, item: FoodItem, status: FoodStatus) -> Notification | None:
    """
    Create a Notification for the food provider when an item is expiring_soon or expired.
    Avoids duplicate notifications for the same food item and status event.
    """
    if status not in (FoodStatus.expiring_soon, FoodStatus.expired):
        return None

    prefix = "Expired" if status == FoodStatus.expired else "Expiring Soon"
    tag = f"(#{item.id})"
    existing = (
        db.query(Notification)
        .filter(
            Notification.user_id == item.provider_id,
            Notification.title.like(f"{prefix}:%{tag}"),
        )
        .first()
    )
    if existing:
        return None

    expiry_str = item.expiry_datetime.strftime("%Y-%m-%d %H:%M UTC") if item.expiry_datetime else "N/A"
    if status == FoodStatus.expired:
        body = (
            f"Your food item '{item.name}' ({item.quantity} {item.unit}) expired at {expiry_str} "
            f"and can no longer be listed or requested for donation."
        )
    else:
        body = (
            f"Your food item '{item.name}' ({item.quantity} {item.unit}) is expiring soon "
            f"(deadline: {expiry_str}). Consider marking it as surplus for immediate redistribution."
        )

    notif = Notification(
        user_id=item.provider_id,
        title=_expiry_notification_title(item, status),
        body=body,
        is_read=False,
    )
    db.add(notif)
    return notif


def sync_expiry_notifications(db, provider_id: int | None = None) -> int:
    """
    Check active food items, update status if expiring_soon/expired, and create
    deduplicated notifications. Returns number of new notifications created.
    """
    q = db.query(FoodItem).filter(FoodItem.status != FoodStatus.donated)
    if provider_id is not None:
        q = q.filter(FoodItem.provider_id == provider_id)
    items = q.all()

    created = 0
    changed = False
    for item in items:
        new_status = compute_food_status(item)
        if new_status != item.status:
            item.status = new_status
            changed = True
        if new_status in (FoodStatus.expiring_soon, FoodStatus.expired):
            if create_expiry_notification(db, item, new_status) is not None:
                created += 1
                changed = True

    if changed:
        db.commit()
    return created


def mark_expired_items(db) -> int:
    """
    Scan all active food items, mark those past expiry as expired,
    and create expiry notifications without duplicates.
    Returns count of items updated.
    """
    now = datetime.now(timezone.utc)
    items = db.query(FoodItem).filter(
        FoodItem.expiry_datetime <= now,
        FoodItem.status.notin_([FoodStatus.expired, FoodStatus.donated]),
    ).all()
    for item in items:
        item.status = FoodStatus.expired
        create_expiry_notification(db, item, FoodStatus.expired)
    db.commit()
    return len(items)
