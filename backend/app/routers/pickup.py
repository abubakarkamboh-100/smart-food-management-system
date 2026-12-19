"""Pickup scheduling and delivery task router."""
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import DeliveryConfirmation, DeliveryStatus, DeliveryTask, DonationRequest, DonationStatus, PickupSchedule, User
from app.schemas.schemas import DeliveryConfirmationCreate, DeliveryConfirmationResponse, DeliveryStatusUpdate, DeliveryTaskResponse, PickupScheduleCreate, PickupScheduleResponse
from app.utils.dependencies import get_current_active_user, require_provider_or_admin, require_volunteer

router = APIRouter()

VALID_TRANSITIONS = {
    DeliveryStatus.available: [DeliveryStatus.assigned],
    DeliveryStatus.assigned: [DeliveryStatus.picked_up, DeliveryStatus.cancelled],
    DeliveryStatus.picked_up: [DeliveryStatus.in_transit],
    DeliveryStatus.in_transit: [DeliveryStatus.delivered],
}


@router.post("/schedules", response_model=PickupScheduleResponse, status_code=201)
def create_pickup_schedule(
    payload: PickupScheduleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider_or_admin),
):
    dr = db.query(DonationRequest).filter(DonationRequest.id == payload.donation_request_id).first()
    if not dr or dr.status != DonationStatus.approved:
        raise HTTPException(status_code=404, detail="Approved donation request not found.")
    fi = dr.surplus_food.food_item if dr.surplus_food else None
    if current_user.role.value != "admin" and (not fi or fi.provider_id != current_user.id):
        raise HTTPException(status_code=403, detail="You can only schedule pickups for your own donation requests.")
    if hasattr(dr, "pickup_schedule") and dr.pickup_schedule:
        raise HTTPException(status_code=409, detail="A pickup schedule already exists for this request.")

    schedule = PickupSchedule(
        donation_request_id=payload.donation_request_id,
        scheduled_at=payload.scheduled_at,
        pickup_address=payload.pickup_address,
        notes=payload.notes,
    )
    db.add(schedule)
    db.flush()

    task = DeliveryTask(pickup_schedule_id=schedule.id, status=DeliveryStatus.available)
    db.add(task)
    db.flush()

    from app.services.notification_service import notify_user
    from app.models.models import UserRole
    notify_user(
        db,
        user_id=dr.requester_id,
        title=f"Pickup Scheduled (#{schedule.id})",
        message=f"Pickup scheduled at {schedule.pickup_address or 'provider location'} for {schedule.scheduled_at.strftime('%Y-%m-%d %H:%M')}.",
        notification_type="info",
    )
    for vol in db.query(User).filter(User.role == UserRole.volunteer, User.is_active == True).limit(10).all():
        notify_user(
            db,
            user_id=vol.id,
            title=f"New Delivery Task Available (#{task.id})",
            message=f"A new food delivery task is ready for pickup at {schedule.pickup_address or 'provider location'}.",
            notification_type="info",
        )

    db.commit()
    db.refresh(schedule)
    return schedule


@router.get("/route-optimization")
def route_optimization(
    start_lat: float | None = None,
    start_lon: float | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if current_user.role.value not in ("volunteer", "admin"):
        raise HTTPException(status_code=403, detail="Only Volunteers and Admins can access route optimization.")
    from app.services.routing_service import optimize_delivery_routes
    return optimize_delivery_routes(db, user=current_user, start_lat=start_lat, start_lon=start_lon)


@router.get("/tasks", response_model=List[DeliveryTaskResponse])
def list_tasks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(DeliveryTask)
    if current_user.role.value == "volunteer":
        q = q.filter(
            (DeliveryTask.status == DeliveryStatus.available) |
            (DeliveryTask.volunteer_id == current_user.id)
        )
    return q.order_by(DeliveryTask.created_at.desc()).all()


@router.post("/tasks/{task_id}/accept", response_model=DeliveryTaskResponse)
def accept_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_volunteer),
):
    task = db.query(DeliveryTask).filter(DeliveryTask.id == task_id).with_for_update().first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task.status != DeliveryStatus.available:
        raise HTTPException(status_code=409, detail="Task is no longer available.")
    task.volunteer_id = current_user.id
    task.status = DeliveryStatus.assigned
    task.accepted_at = datetime.now(timezone.utc)
    db.flush()

    # Notify NGO and Provider
    sched = db.query(PickupSchedule).filter(PickupSchedule.id == task.pickup_schedule_id).first()
    dr = db.query(DonationRequest).filter(DonationRequest.id == sched.donation_request_id).first() if sched else None
    if dr:
        from app.services.notification_service import notify_user
        notify_user(
            db,
            user_id=dr.requester_id,
            title=f"Volunteer Assigned (Task #{task.id})",
            message=f"{current_user.full_name} accepted your delivery task.",
            notification_type="info",
        )
        if dr.surplus_food and dr.surplus_food.food_item:
            notify_user(
                db,
                user_id=dr.surplus_food.food_item.provider_id,
                title=f"Volunteer Assigned (Task #{task.id})",
                message=f"{current_user.full_name} will pick up donation request #{dr.id}.",
                notification_type="info",
            )

    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}/status", response_model=DeliveryTaskResponse)
def update_task_status(
    task_id: int,
    payload: DeliveryStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    task = db.query(DeliveryTask).filter(DeliveryTask.id == task_id).with_for_update().first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if current_user.role.value == "volunteer" and task.volunteer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your assigned task.")

    if current_user.role.value not in ("volunteer","admin"):
        raise HTTPException(403, "Only assigned volunteers or admins may update tasks")
    new_status = DeliveryStatus(payload.status)
    allowed = VALID_TRANSITIONS.get(task.status, [])
    if new_status not in allowed:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid status transition: {task.status.value} → {payload.status}. Allowed: {[s.value for s in allowed]}",
        )

    task.status = new_status
    if new_status == DeliveryStatus.picked_up:
        task.picked_up_at = datetime.now(timezone.utc)
    elif new_status == DeliveryStatus.delivered:
        task.delivered_at = datetime.now(timezone.utc)
    task.notes = payload.notes or task.notes

    sched = db.query(PickupSchedule).filter(PickupSchedule.id == task.pickup_schedule_id).first()
    dr = db.query(DonationRequest).filter(DonationRequest.id == sched.donation_request_id).first() if sched else None
    if dr:
        if new_status == DeliveryStatus.delivered and dr.status == DonationStatus.approved:
            dr.status = DonationStatus.completed
        from app.services.notification_service import notify_user
        notify_user(
            db,
            user_id=dr.requester_id,
            title=f"Delivery Status: {new_status.value.replace('_', ' ').title()} (Task #{task.id})",
            message=f"Delivery task #{task.id} is now {new_status.value.replace('_', ' ')}.",
            notification_type="success" if new_status == DeliveryStatus.delivered else "info",
        )
        if dr.surplus_food and dr.surplus_food.food_item:
            notify_user(
                db,
                user_id=dr.surplus_food.food_item.provider_id,
                title=f"Delivery Status: {new_status.value.replace('_', ' ').title()} (Task #{task.id})",
                message=f"Delivery task #{task.id} is now {new_status.value.replace('_', ' ')}.",
                notification_type="success" if new_status == DeliveryStatus.delivered else "info",
            )

    db.commit()
    db.refresh(task)
    return task


@router.post("/tasks/{task_id}/confirm", response_model=DeliveryConfirmationResponse, status_code=201)
def confirm_delivery(
    task_id: int,
    payload: DeliveryConfirmationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    task = db.query(DeliveryTask).filter(DeliveryTask.id == task_id).with_for_update().first()
    if not task or task.status != DeliveryStatus.delivered:
        raise HTTPException(status_code=404, detail="Delivered task not found.")
    dr=db.get(DonationRequest,db.get(PickupSchedule,task.pickup_schedule_id).donation_request_id)
    if current_user.id!=dr.requester_id and current_user.role.value!="admin": raise HTTPException(403,"Only recipient or admin may confirm")
    if payload.unit!=dr.unit or payload.received_quantity>dr.requested_quantity: raise HTTPException(422,"Invalid delivery quantity")
    if task.confirmation:
        raise HTTPException(status_code=409, detail="Delivery already confirmed.")

    conf = DeliveryConfirmation(
        delivery_task_id=task_id,
        confirmed_by_id=current_user.id,
        received_quantity=payload.received_quantity,
        unit=payload.unit,
        notes=payload.notes,
    )
    db.add(conf)
    db.commit()
    db.refresh(conf)
    return conf
