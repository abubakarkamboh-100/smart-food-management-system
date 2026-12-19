"""Pydantic schemas — request/response models for all API endpoints."""
from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


# ---------------------------------------------------------------------------
# User / Auth schemas
# ---------------------------------------------------------------------------

class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=3, max_length=150)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=30)
    password: str = Field(..., min_length=8)
    role: str = Field(..., pattern="^(food_provider|ngo|volunteer)$")


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    full_name: str


class UserPublicResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    phone: Optional[str]
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=3, max_length=150)
    phone: Optional[str] = None


# ---------------------------------------------------------------------------
# Food Item schemas
# ---------------------------------------------------------------------------

class FoodItemCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    category: str
    description: Optional[str] = None
    quantity: Decimal = Field(..., gt=0)
    unit: str = Field(..., min_length=1, max_length=30)
    preparation_datetime: datetime
    expiry_datetime: datetime
    storage_condition: Optional[str] = None
    allergen_info: Optional[str] = None
    pickup_location: Optional[str] = None
    pickup_latitude: Optional[Decimal] = None
    pickup_longitude: Optional[Decimal] = None

    @field_validator("expiry_datetime")
    @classmethod
    def expiry_after_prep(cls, v, info):
        if "preparation_datetime" in info.data and v <= info.data["preparation_datetime"]:
            raise ValueError("expiry_datetime must be after preparation_datetime")
        return v


class FoodItemUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=200)
    category: Optional[str] = None
    description: Optional[str] = None
    quantity: Optional[Decimal] = Field(None, gt=0)
    unit: Optional[str] = None
    preparation_datetime: Optional[datetime] = None
    expiry_datetime: Optional[datetime] = None
    storage_condition: Optional[str] = None
    allergen_info: Optional[str] = None
    pickup_location: Optional[str] = None
    pickup_latitude: Optional[Decimal] = None
    pickup_longitude: Optional[Decimal] = None


class FoodItemResponse(BaseModel):
    id: int
    provider_id: int
    name: str
    category: str
    description: Optional[str]
    quantity: Decimal
    unit: str
    preparation_datetime: datetime
    expiry_datetime: datetime
    storage_condition: Optional[str]
    allergen_info: Optional[str]
    pickup_location: Optional[str]
    pickup_latitude: Optional[Decimal]
    pickup_longitude: Optional[Decimal]
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Inventory Transaction schemas
# ---------------------------------------------------------------------------

class InventoryTransactionCreate(BaseModel):
    food_item_id: int
    transaction_type: str = Field(..., pattern="^(stock_in|stock_out|donation|wastage|adjustment)$")
    quantity_change: Decimal
    notes: Optional[str] = None


class InventoryTransactionResponse(BaseModel):
    id: int
    food_item_id: int
    transaction_type: str
    quantity_change: Decimal
    notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Surplus Food schemas
# ---------------------------------------------------------------------------

class SurplusCreate(BaseModel):
    food_item_id: int
    surplus_quantity: Decimal = Field(..., gt=0)
    unit: str
    notes: Optional[str] = None


class SurplusResponse(BaseModel):
    score: Optional[float]=None
    distance: Optional[float]=None
    id: int
    food_item_id: int
    surplus_quantity: Decimal
    unit: str
    is_active: bool
    notes: Optional[str]
    created_at: datetime
    food_item: Optional[FoodItemResponse] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Donation Request schemas
# ---------------------------------------------------------------------------

class DonationRequestCreate(BaseModel):
    surplus_food_id: int
    requested_quantity: Decimal = Field(..., gt=0)
    unit: str
    notes: Optional[str] = None


class DonationRequestResponse(BaseModel):
    task_id: Optional[int]=None
    confirmed: bool=False
    scheduled_at: Optional[datetime]=None
    id: int
    surplus_food_id: int
    requester_id: int
    requested_quantity: Decimal
    unit: str
    status: str
    rejection_reason: Optional[str]
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DonationRequestDecision(BaseModel):
    action: str = Field(..., pattern="^(approve|reject)$")
    rejection_reason: Optional[str] = None


# ---------------------------------------------------------------------------
# Pickup & Delivery schemas
# ---------------------------------------------------------------------------

class PickupScheduleCreate(BaseModel):
    donation_request_id: int
    scheduled_at: datetime
    pickup_address: Optional[str] = None
    notes: Optional[str] = None


class PickupScheduleResponse(BaseModel):
    id: int
    donation_request_id: int
    scheduled_at: datetime
    pickup_address: Optional[str]
    notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class DeliveryTaskResponse(BaseModel):
    id: int
    pickup_schedule_id: int
    volunteer_id: Optional[int]
    status: str
    accepted_at: Optional[datetime]
    picked_up_at: Optional[datetime]
    delivered_at: Optional[datetime]
    notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class DeliveryStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(assigned|picked_up|in_transit|delivered|cancelled)$")
    notes: Optional[str] = None


class DeliveryConfirmationCreate(BaseModel):
    received_quantity: Decimal = Field(..., gt=0)
    unit: str
    notes: Optional[str] = None


class DeliveryConfirmationResponse(BaseModel):
    id: int
    delivery_task_id: int
    confirmed_by_id: int
    received_quantity: Decimal
    unit: str
    notes: Optional[str]
    confirmed_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# NGO Preference schemas
# ---------------------------------------------------------------------------

class NgoPreferenceCreate(BaseModel):
    preferred_category: str


class NgoPreferenceResponse(BaseModel):
    id: int
    org_id: int
    preferred_category: str

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Donor / Org Profile schemas
# ---------------------------------------------------------------------------

class DonorProfileUpdate(BaseModel):
    business_name: Optional[str] = None
    business_type: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None


class OrgProfileUpdate(BaseModel):
    org_name: Optional[str] = None
    registration_no: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None
    daily_capacity_meals: Optional[int] = None


# ---------------------------------------------------------------------------
# Complaint schemas
# ---------------------------------------------------------------------------

class ComplaintCreate(BaseModel):
    subject: str = Field(..., min_length=5, max_length=300)
    body: str = Field(..., min_length=10)


class ComplaintResponse(BaseModel):
    id: int
    reporter_id: int
    subject: str
    body: str
    status: str
    admin_notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class ComplaintUpdate(BaseModel):
    status: str = Field(..., pattern="^(open|in_review|resolved)$")
    admin_notes: Optional[str] = None


# ---------------------------------------------------------------------------
# Matching Algorithm schemas
# ---------------------------------------------------------------------------

class MatchingResult(BaseModel):
    ngo_user_id: int
    org_id: int
    org_name: str
    total_score: float
    distance_score: float
    urgency_score: float
    quantity_score: float
    preference_score: float
    distance_km: Optional[float]
    distance_note: str
    matching_reasons: List[str]


class MatchingResponse(BaseModel):
    surplus_food_id: int
    food_name: str
    matches: List[MatchingResult]
    algorithm_weights: dict
    generated_at: datetime


# ---------------------------------------------------------------------------
# Notification schemas
# ---------------------------------------------------------------------------

class NotificationResponse(BaseModel):
    id: int
    title: str
    body: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Admin schemas
# ---------------------------------------------------------------------------

class AdminUserUpdate(BaseModel):
    is_active: Optional[bool] = None


class VerificationDecision(BaseModel):
    action: str = Field(..., pattern="^(verify|reject)$")


class AdminStatsResponse(BaseModel):
    total_users: int
    food_providers: int
    ngos: int
    volunteers: int
    active_food_listings: int
    pending_verifications: int
    total_donation_requests: int
    completed_donations: int
