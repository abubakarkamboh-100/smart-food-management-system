"""
Centralized Notification Service — Part 4.
Creates role-based notifications with duplicate prevention.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.models.models import Notification


def notify_user(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "info",
    dedupe_minutes: int = 60,
    commit: bool = False,
) -> Optional[Notification]:
    """
    Create a Notification for user_id unless an identical (user_id, title)
    was already created within the last `dedupe_minutes` minutes.
    """
    if dedupe_minutes > 0:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=dedupe_minutes)
        existing = (
            db.query(Notification)
            .filter(
                Notification.user_id == user_id,
                Notification.title == title,
                Notification.created_at >= cutoff,
            )
            .first()
        )
        if existing:
            return None

    notif = Notification(
        user_id=user_id,
        title=title,
        body=message,
        is_read=False,
    )
    db.add(notif)
    if commit:
        db.commit()
        db.refresh(notif)
    return notif
