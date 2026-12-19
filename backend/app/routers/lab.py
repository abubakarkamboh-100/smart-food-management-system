"""Surplus directory, operations analytics and device ingestion."""

import os, json, io, secrets, hmac, hashlib, smtplib, ssl
from email.message import EmailMessage
from datetime import datetime, timezone, timedelta
from collections import Counter
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Header,
    UploadFile,
    Response,
    BackgroundTasks,
)
from PIL import Image
from pydantic import BaseModel, Field, EmailStr
from sqlalchemy import Column, Integer, Float, DateTime, String
from app.models.models import (
    DonationRequest,
    DonationStatus,
    FoodItem,
    FoodStatus,
    SurplusFood,
    User,
    DeliveryTask,
    PickupSchedule,
)
from app.database import Base, get_db
from app.config import settings
from app.utils.dependencies import (
    get_current_user,
    require_admin,
    require_provider_or_admin,
)
from app.utils.security import hash_password
from app.services.matching_service import run_weighted_matching
from app.services.vision import MODELS, classify
from app.services.intelligence import comparison, rank

router = APIRouter(prefix="/api/lab")


def now():
    return datetime.now(timezone.utc)


class Reading(Base):
    __tablename__ = "storage_readings"
    id = Column(Integer, primary_key=True)
    recorded = Column(DateTime(timezone=True), default=now)
    temperature = Column(Float)
    humidity = Column(Float)
    kg = Column(Float)
    source = Column(String(30))


class ResetToken(Base):
    __tablename__ = "password_resets"
    digest = Column(String(64), primary_key=True)
    uid = Column(Integer, index=True)
    expiry = Column(DateTime(timezone=True))


@router.get("/directory")
def directory(db=Depends(get_db)):
    items = (
        db.query(SurplusFood, FoodItem)
        .join(FoodItem, SurplusFood.food_item_id == FoodItem.id)
        .filter(
            SurplusFood.is_active.is_(True),
            SurplusFood.surplus_quantity > 0,
            FoodItem.expiry_datetime > now(),
            FoodItem.status.notin_(
                [FoodStatus.expired, FoodStatus.donated, FoodStatus.reserved]
            ),
        )
        .order_by(FoodItem.expiry_datetime)
        .all()
    )
    return [
        dict(
            id=s.id,
            name=f.name,
            category=f.category.value,
            quantity=float(s.surplus_quantity),
            unit=s.unit,
            expires=f.expiry_datetime,
            storage=f.storage_condition,
            allergens=f.allergen_info,
        )
        for s, f in items
    ]


@router.get("/benchmark")
def example():
    return json.loads((MODELS / "bread.json").read_text())


@router.get("/demand")
def demand(
    category: str = "",
    unit: str = "kg",
    db=Depends(get_db),
    user=Depends(require_admin),
):
    end = now().date() - timedelta(days=1)
    rows = (
        db.query(DonationRequest, FoodItem)
        .join(SurplusFood, DonationRequest.surplus_food_id == SurplusFood.id)
        .join(FoodItem, SurplusFood.food_item_id == FoodItem.id)
        .filter(
            DonationRequest.unit == unit,
            DonationRequest.status != DonationStatus.cancelled,
        )
        .all()
    )
    days = Counter()
    for r, f in rows:
        if (
            not category or f.category.value == category
        ) and r.created_at.date() <= end:
            days[r.created_at.date()] += float(r.requested_quantity)
    if len(days) < 10:
        return {
            "notice": "Collect at least 10 distinct request days for this category and unit."
        }
    start = max(min(days), end - timedelta(days=364))
    return comparison(
        [days[start + timedelta(days=i)] for i in range((end - start).days + 1)], start
    )


@router.get("/partners/{listing}")
def partners(listing: int, user=Depends(require_provider_or_admin), db=Depends(get_db)):
    item = db.get(SurplusFood, listing)
    if not item or (
        user.role.value != "admin" and item.food_item.provider_id != user.id
    ):
        raise HTTPException(404, "Select one of your listings.")
    try:
        base = run_weighted_matching(listing, db)
    except ValueError as e:
        raise HTTPException(422, str(e))
    rows = (
        db.query(DonationRequest)
        .filter(
            DonationRequest.unit == item.unit,
            DonationRequest.status.in_(
                [DonationStatus.completed, DonationStatus.rejected]
            ),
        )
        .order_by(DonationRequest.updated_at, DonationRequest.id)
        .all()
    )
    return rank(
        base.matches,
        [
            (
                r.requester_id,
                float(r.requested_quantity),
                r.status == DonationStatus.completed,
            )
            for r in rows
        ],
        float(item.surplus_quantity),
    )


@router.post("/photo")
def photo(file: UploadFile, user=Depends(get_current_user)):
    if file.size is None or file.size > 5000000:
        raise HTTPException(413, "Maximum 5 MB")
    try:
        with Image.open(file.file, formats=["JPEG", "PNG", "WEBP"]) as img:
            return classify(img)
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Use a JPEG, PNG or WebP below 16 MP.")


class Sample(BaseModel):
    temperature: float = Field(ge=-50, le=100)
    humidity: float = Field(ge=0, le=100)
    kg: float = Field(ge=0, le=1000)


def ensure_serverless_table(db, model):
    """On Vercel only, provision the two additive tables if migrations have not run."""
    if os.getenv("VERCEL") == "1" and db.bind.dialect.name == "postgresql":
        from sqlalchemy import inspect, text
        conn = db.connection()
        table = model.__table__
        if not inspect(conn).has_table(table.name):
            conn.execute(text("SELECT pg_advisory_xact_lock(70177391)"))
            table.create(conn, checkfirst=True)
            db.commit()


def save(sample, source, db):
    ensure_serverless_table(db, Reading)
    row = Reading(**sample.model_dump(), source=source)
    db.add(row)
    if sample.temperature > 5 or sample.temperature < 0:
        from app.services.notification_service import notify_user

        for u in db.query(User).filter(User.role == "admin", User.is_active.is_(True)):
            notify_user(
                db,
                u.id,
                source + " • chiller inspection",
                f"{sample.temperature} °C outside demo range. Inspect storage.",
            )
    db.commit()
    return {"id": row.id}


@router.post("/device")
def ingest(sample: Sample, x_device_key: str = Header(""), db=Depends(get_db)):
    key = os.getenv("DEVICE_KEY", "")
    if len(key) < 24 or not secrets.compare_digest(x_device_key, key):
        raise HTTPException(403, "Unrecognized device")
    return save(sample, "ESP32", db)


@router.post("/simulate")
def simulate(sample: Sample, db=Depends(get_db), user=Depends(require_admin)):
    return save(sample, "Simulator", db)


@router.get("/readings")
def readings(db=Depends(get_db), user=Depends(require_admin)):
    ensure_serverless_table(db, Reading)
    return db.query(Reading).order_by(Reading.id.desc()).limit(30).all()


def digest(value):
    return hmac.new(settings.secret_key.encode(), value.encode(), "sha256").hexdigest()


@router.get("/qr/{task_id}")
def qr(task_id: int, db=Depends(get_db), user=Depends(get_current_user)):
    import qrcode

    task = db.get(DeliveryTask, task_id)
    if not task:
        raise HTTPException(404)
    r = db.get(
        DonationRequest,
        db.get(PickupSchedule, task.pickup_schedule_id).donation_request_id,
    )
    if user.role.value != "admin" and user.id not in [
        task.volunteer_id,
        r.requester_id,
        r.surplus_food.food_item.provider_id,
    ]:
        raise HTTPException(403)
    link = (
        settings.public_url.rstrip("/")
        + "/track/"
        + str(task_id)
        + "/"
        + digest("track/" + str(task_id))
    )
    buf = io.BytesIO()
    qrcode.make(link).save(buf, format="PNG")
    return Response(
        buf.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"}
    )


@router.get("/track/{task_id}/{signature}")
def track(task_id: int, signature: str, db=Depends(get_db)):
    if not secrets.compare_digest(digest("track/" + str(task_id)), signature):
        raise HTTPException(404)
    task = db.get(DeliveryTask, task_id)
    if not task:
        raise HTTPException(404)
    return {"task": task.id, "status": task.status.value}


class Email(BaseModel):
    email: EmailStr


class Change(BaseModel):
    token: str = Field(min_length=30, max_length=100)
    password: str = Field(min_length=10, max_length=72)


def deliver(address, token):
    msg = EmailMessage()
    msg["Subject"] = "Smart Food password reset"
    msg["From"] = os.environ["SMTP_FROM"]
    msg["To"] = address
    msg.set_content(
        "This link expires in 15 minutes.\n"
        + settings.public_url.rstrip("/")
        + "/reset#"
        + token
    )
    with smtplib.SMTP(
        os.environ["SMTP_HOST"], int(os.getenv("SMTP_PORT", "587")), timeout=12
    ) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        if os.getenv("SMTP_USER"):
            smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        smtp.send_message(msg)


@router.post("/forgot")
def forgot(payload: Email, bg: BackgroundTasks, db=Depends(get_db)):
    ensure_serverless_table(db, ResetToken)
    if not os.getenv("SMTP_HOST") or not os.getenv("SMTP_FROM"):
        raise HTTPException(503, "Email delivery is not configured.")
    u = db.query(User).filter_by(email=str(payload.email), is_active=True).first()
    if u:
        token = secrets.token_urlsafe(36)
        db.query(ResetToken).filter_by(uid=u.id).delete()
        db.add(
            ResetToken(
                uid=u.id, digest=digest(token), expiry=now() + timedelta(minutes=15)
            )
        )
        db.commit()
        bg.add_task(deliver, u.email, token)
    return {"message": "If registered, check your inbox."}


@router.post("/reset")
def reset(payload: Change, db=Depends(get_db)):
    ensure_serverless_table(db, ResetToken)
    row = (
        db.query(ResetToken)
        .filter(ResetToken.digest == digest(payload.token), ResetToken.expiry > now())
        .with_for_update()
        .first()
    )
    if not row or len(payload.password.encode()) > 72:
        raise HTTPException(422, "Invalid link or password length.")
    db.get(User, row.uid).hashed_password = hash_password(payload.password)
    db.delete(row)
    db.commit()
    return {"message": "Password changed. Sign in again."}


@router.post("/import")
def context_forecast(file: UploadFile, user=Depends(require_admin)):
    """One dated row per day, one city/category/unit per file. Never store uploads."""
    import csv, math
    from datetime import date

    if not file.size or file.size > 200000:
        raise HTTPException(413, "CSV must be smaller than 200 KB")
    try:
        records = list(
            csv.DictReader(io.StringIO(file.file.read().decode("utf-8-sig")))
        )
        if not 49 <= len(records) <= 737:
            raise ValueError
        start = date.fromisoformat(records[0]["date"])
        keys = ("city", "category", "unit")
        context = []
        y = []
        for i, r in enumerate(records):
            if r["date"] != str(start + timedelta(days=i)) or any(
                not r[k] or r[k] != records[0][k] for k in keys
            ):
                raise ValueError
            if i < len(records) - 7:
                value = float(r["quantity"])
                if not 0 <= value <= 1e8:
                    raise ValueError
                y.append(value)
            elif r["quantity"]:
                raise ValueError
            fields = [
                float(r[k])
                for k in (
                    "temperature",
                    "ramadan",
                    "eid",
                    "capacity",
                    "previous_donations",
                )
            ]
            if any(not math.isfinite(x) or abs(x) > 1e8 for x in fields) or not set(
                fields[1:3]
            ) <= {0, 1}:
                raise ValueError
            context.append(fields)
    except (ValueError, TypeError, KeyError, csv.Error):
        raise HTTPException(
            422,
            "Check column names, dates, single city/category/unit and seven empty future quantities.",
        )
    return comparison(y, start, context)


@router.get("/guide")
def guide(q: str):
    from sklearn.feature_extraction.text import TfidfVectorizer

    if len(q) > 300:
        raise HTTPException(422, "Question too long")
    docs = [
        "request donation food khana available surplus listing donations meals ngo کھانا درخواست خوراک فلاحی",
        "pickup delivery volunteer rider task accept assignment transport delivery tracking رضاکار ترسیل",
        "storage expired expiry safety temperature fruit banana chiller sensor خراب درجہ حرارت",
        "forecast prediction demand model xgboost random forest مانگ پیشگوئی",
    ]
    v = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
    matrix = v.fit_transform(docs)
    scores = (matrix @ v.transform([q]).T).toarray().ravel()
    return {"topic": int(scores.argmax()) if scores.max() > 0.14 else -1}

@router.get('/impact')
def public_counts(db=Depends(get_db)):
    from app.models.models import OrganizationProfile,VerificationStatus,DeliveryConfirmation
    return [len(directory(db)),db.query(OrganizationProfile).filter_by(verification_status=VerificationStatus.verified).count(),
        db.query(DonationRequest).filter_by(status=DonationStatus.completed).count(),db.query(DeliveryConfirmation).count()]
