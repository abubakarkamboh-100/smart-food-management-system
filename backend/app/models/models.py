"""SQLAlchemy ORM models — all 15 database tables."""
import enum
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean, Column, DateTime, Enum, ForeignKey, Index, Integer,
    Numeric, String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


def _now():
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class UserRole(str, enum.Enum):
    food_provider = "food_provider"
    ngo = "ngo"
    volunteer = "volunteer"
    admin = "admin"


class FoodStatus(str, enum.Enum):
    available = "available"
    expiring_soon = "expiring_soon"
    expired = "expired"
    surplus = "surplus"
    reserved = "reserved"
    donated = "donated"


class FoodCategory(str, enum.Enum):
    prepared_meals = "Prepared Meals"
    bakery = "Bakery"
    fruits = "Fruits"
    vegetables = "Vegetables"
    packaged_food = "Packaged Food"
    dairy = "Dairy"
    dry_grains = "Dry Grains & Staples"
    beverages = "Beverages"
    other = "Other"


class DonationStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"
    cancelled = "cancelled"
    completed = "completed"


class DeliveryStatus(str, enum.Enum):
    available = "available"
    assigned = "assigned"
    picked_up = "picked_up"
    in_transit = "in_transit"
    delivered = "delivered"
    cancelled = "cancelled"


class VerificationStatus(str, enum.Enum):
    pending = "pending"
    verified = "verified"
    rejected = "rejected"


class ComplaintStatus(str, enum.Enum):
    open = "open"
    in_review = "in_review"
    resolved = "resolved"


class TransactionType(str, enum.Enum):
    stock_in = "stock_in"
    stock_out = "stock_out"
    donation = "donation"
    wastage = "wastage"
    adjustment = "adjustment"


# ---------------------------------------------------------------------------
# 1. users
# ---------------------------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(255), nullable=False, unique=True, index=True)
    hashed_password = Column(String(255), nullable=False)
    phone = Column(String(30), nullable=True)
    role = Column(Enum(UserRole), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    # Relationships
    donor_profile = relationship("DonorProfile", back_populates="user", uselist=False)
    org_profile = relationship("OrganizationProfile", back_populates="user", uselist=False)
    volunteer_profile = relationship("VolunteerProfile", back_populates="user", uselist=False)
    food_items = relationship("FoodItem", back_populates="provider")
    donation_requests = relationship("DonationRequest", back_populates="requester")
    delivery_tasks = relationship("DeliveryTask", back_populates="volunteer")
    complaints_filed = relationship("Complaint", foreign_keys="Complaint.reporter_id", back_populates="reporter")
    notifications = relationship("Notification", back_populates="user")


# ---------------------------------------------------------------------------
# 2. donor_profiles
# ---------------------------------------------------------------------------
class DonorProfile(Base):
    __tablename__ = "donor_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    business_name = Column(String(200), nullable=False)
    business_type = Column(String(100), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    latitude = Column(Numeric(10, 8), nullable=True)
    longitude = Column(Numeric(11, 8), nullable=True)
    verification_status = Column(Enum(VerificationStatus), default=VerificationStatus.pending, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    user = relationship("User", back_populates="donor_profile")


# ---------------------------------------------------------------------------
# 3. organization_profiles (NGOs)
# ---------------------------------------------------------------------------
class OrganizationProfile(Base):
    __tablename__ = "organization_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    org_name = Column(String(200), nullable=False)
    registration_no = Column(String(100), nullable=True, unique=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    latitude = Column(Numeric(10, 8), nullable=True)
    longitude = Column(Numeric(11, 8), nullable=True)
    daily_capacity_meals = Column(Integer, nullable=True)
    verification_status = Column(Enum(VerificationStatus), default=VerificationStatus.pending, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    user = relationship("User", back_populates="org_profile")
    preferences = relationship("NgoPreference", back_populates="org", cascade="all, delete-orphan")
    donation_requests = relationship("DonationRequest", back_populates="ngo_org")


# ---------------------------------------------------------------------------
# 4. volunteer_profiles
# ---------------------------------------------------------------------------
class VolunteerProfile(Base):
    __tablename__ = "volunteer_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    city = Column(String(100), nullable=True)
    vehicle_type = Column(String(80), nullable=True)
    is_available = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    user = relationship("User", back_populates="volunteer_profile")


# ---------------------------------------------------------------------------
# 5. food_items
# ---------------------------------------------------------------------------
class FoodItem(Base):
    __tablename__ = "food_items"

    id = Column(Integer, primary_key=True, index=True)
    provider_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    category = Column(Enum(FoodCategory), nullable=False)
    description = Column(Text, nullable=True)
    quantity = Column(Numeric(12, 3), nullable=False)
    unit = Column(String(30), nullable=False)
    preparation_datetime = Column(DateTime(timezone=True), nullable=False)
    expiry_datetime = Column(DateTime(timezone=True), nullable=False)
    storage_condition = Column(String(300), nullable=True)
    allergen_info = Column(String(500), nullable=True)
    pickup_location = Column(Text, nullable=True)
    pickup_latitude = Column(Numeric(10, 8), nullable=True)
    pickup_longitude = Column(Numeric(11, 8), nullable=True)
    status = Column(Enum(FoodStatus), default=FoodStatus.available, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    __table_args__ = (
        Index("ix_food_items_provider_status", "provider_id", "status"),
        Index("ix_food_items_expiry", "expiry_datetime"),
    )

    provider = relationship("User", back_populates="food_items")
    transactions = relationship("InventoryTransaction", back_populates="food_item", cascade="all, delete-orphan")
    surplus_listings = relationship("SurplusFood", back_populates="food_item", cascade="all, delete-orphan")


# ---------------------------------------------------------------------------
# 6. inventory_transactions
# ---------------------------------------------------------------------------
class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id = Column(Integer, primary_key=True, index=True)
    food_item_id = Column(Integer, ForeignKey("food_items.id", ondelete="CASCADE"), nullable=False, index=True)
    transaction_type = Column(Enum(TransactionType), nullable=False)
    quantity_change = Column(Numeric(12, 3), nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    food_item = relationship("FoodItem", back_populates="transactions")


# ---------------------------------------------------------------------------
# 7. surplus_food
# ---------------------------------------------------------------------------
class SurplusFood(Base):
    __tablename__ = "surplus_food"

    id = Column(Integer, primary_key=True, index=True)
    food_item_id = Column(Integer, ForeignKey("food_items.id", ondelete="CASCADE"), nullable=False, index=True)
    surplus_quantity = Column(Numeric(12, 3), nullable=False)
    unit = Column(String(30), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False, index=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    food_item = relationship("FoodItem", back_populates="surplus_listings")
    donation_requests = relationship("DonationRequest", back_populates="surplus_food")


# ---------------------------------------------------------------------------
# 8. donation_requests
# ---------------------------------------------------------------------------
class DonationRequest(Base):
    __tablename__ = "donation_requests"

    id = Column(Integer, primary_key=True, index=True)
    surplus_food_id = Column(Integer, ForeignKey("surplus_food.id", ondelete="CASCADE"), nullable=False, index=True)
    requester_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ngo_org_id = Column(Integer, ForeignKey("organization_profiles.id"), nullable=True)
    requested_quantity = Column(Numeric(12, 3), nullable=False)
    unit = Column(String(30), nullable=False)
    status = Column(Enum(DonationStatus), default=DonationStatus.pending, nullable=False, index=True)
    rejection_reason = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    __table_args__ = (
        Index("ix_donation_requests_surplus_req", "surplus_food_id", "requester_id"),
    )

    surplus_food = relationship("SurplusFood", back_populates="donation_requests")
    requester = relationship("User", back_populates="donation_requests")
    ngo_org = relationship("OrganizationProfile", back_populates="donation_requests")
    pickup_schedule = relationship("PickupSchedule", back_populates="donation_request", uselist=False)


# ---------------------------------------------------------------------------
# 9. pickup_schedules
# ---------------------------------------------------------------------------
    @property
    def task_id(self):
        return self.pickup_schedule.delivery_task.id if self.pickup_schedule and self.pickup_schedule.delivery_task else None

    @property
    def confirmed(self):
        return bool(self.task_id and self.pickup_schedule.delivery_task.confirmation)

    @property
    def scheduled_at(self):
        return self.pickup_schedule.scheduled_at if self.pickup_schedule else None

class PickupSchedule(Base):
    __tablename__ = "pickup_schedules"

    id = Column(Integer, primary_key=True, index=True)
    donation_request_id = Column(Integer, ForeignKey("donation_requests.id", ondelete="CASCADE"), nullable=False, unique=True)
    scheduled_at = Column(DateTime(timezone=True), nullable=False)
    pickup_address = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    donation_request = relationship("DonationRequest", back_populates="pickup_schedule")
    delivery_task = relationship("DeliveryTask", back_populates="pickup_schedule", uselist=False)


# ---------------------------------------------------------------------------
# 10. delivery_tasks
# ---------------------------------------------------------------------------
class DeliveryTask(Base):
    __tablename__ = "delivery_tasks"

    id = Column(Integer, primary_key=True, index=True)
    pickup_schedule_id = Column(Integer, ForeignKey("pickup_schedules.id", ondelete="CASCADE"), nullable=False, unique=True)
    volunteer_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    status = Column(Enum(DeliveryStatus), default=DeliveryStatus.available, nullable=False, index=True)
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    picked_up_at = Column(DateTime(timezone=True), nullable=True)
    delivered_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    pickup_schedule = relationship("PickupSchedule", back_populates="delivery_task")
    volunteer = relationship("User", back_populates="delivery_tasks")
    confirmation = relationship("DeliveryConfirmation", back_populates="delivery_task", uselist=False)


# ---------------------------------------------------------------------------
# 11. delivery_confirmations
# ---------------------------------------------------------------------------
class DeliveryConfirmation(Base):
    __tablename__ = "delivery_confirmations"

    id = Column(Integer, primary_key=True, index=True)
    delivery_task_id = Column(Integer, ForeignKey("delivery_tasks.id", ondelete="CASCADE"), nullable=False, unique=True)
    confirmed_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    received_quantity = Column(Numeric(12, 3), nullable=False)
    unit = Column(String(30), nullable=False)
    notes = Column(Text, nullable=True)
    confirmed_at = Column(DateTime(timezone=True), default=_now, nullable=False)

    delivery_task = relationship("DeliveryTask", back_populates="confirmation")


# ---------------------------------------------------------------------------
# 12. ngo_preferences
# ---------------------------------------------------------------------------
class NgoPreference(Base):
    __tablename__ = "ngo_preferences"

    id = Column(Integer, primary_key=True, index=True)
    org_id = Column(Integer, ForeignKey("organization_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    preferred_category = Column(Enum(FoodCategory), nullable=False)

    __table_args__ = (
        UniqueConstraint("org_id", "preferred_category", name="uq_ngo_category_pref"),
    )

    org = relationship("OrganizationProfile", back_populates="preferences")


# ---------------------------------------------------------------------------
# 13. notifications
# ---------------------------------------------------------------------------
class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)

    user = relationship("User", back_populates="notifications")


# ---------------------------------------------------------------------------
# 14. complaints
# ---------------------------------------------------------------------------
class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    subject = Column(String(300), nullable=False)
    body = Column(Text, nullable=False)
    status = Column(Enum(ComplaintStatus), default=ComplaintStatus.open, nullable=False)
    admin_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)

    reporter = relationship("User", foreign_keys=[reporter_id], back_populates="complaints_filed")


# ---------------------------------------------------------------------------
# 15. audit_logs
# ---------------------------------------------------------------------------
class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False)
    resource_type = Column(String(80), nullable=True)
    resource_id = Column(Integer, nullable=True)
    detail = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)

    __table_args__ = (
        Index("ix_audit_logs_actor", "actor_id"),
        Index("ix_audit_logs_resource", "resource_type", "resource_id"),
    )
