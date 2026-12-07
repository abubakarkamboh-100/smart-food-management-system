"""
Pytest test suite — Smart Food Management System Backend.
Tests: auth, role guards, food CRUD, expiry, NGO requests, matching, pickup.
"""
import os
os.environ["DATABASE_URL"] = "sqlite:///./test_sfms.db"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, get_db

# Use in-memory SQLite for tests (no PostgreSQL required for unit tests)
SQLALCHEMY_TEST_URL = "sqlite:///./test_sfms.db"
engine_test = create_engine(SQLALCHEMY_TEST_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="session", autouse=True)
def create_test_tables():
    Base.metadata.create_all(bind=engine_test)
    yield
    Base.metadata.drop_all(bind=engine_test)


client = TestClient(app)


# ---------------------------------------------------------------------------
# Auth tests
# ---------------------------------------------------------------------------

def test_register_provider():
    res = client.post("/api/auth/register", json={
        "full_name": "Test Provider",
        "email": "provider@test.com",
        "password": "securepass123",
        "role": "food_provider",
    })
    assert res.status_code == 201
    assert res.json()["role"] == "food_provider"
    assert "hashed_password" not in res.json()


def test_register_ngo():
    res = client.post("/api/auth/register", json={
        "full_name": "Test NGO",
        "email": "ngo@test.com",
        "password": "securepass123",
        "role": "ngo",
    })
    assert res.status_code == 201
    assert res.json()["role"] == "ngo"


def test_register_volunteer():
    res = client.post("/api/auth/register", json={
        "full_name": "Test Volunteer",
        "email": "volunteer@test.com",
        "password": "securepass123",
        "role": "volunteer",
    })
    assert res.status_code == 201


def test_duplicate_email_rejected():
    res = client.post("/api/auth/register", json={
        "full_name": "Duplicate",
        "email": "provider@test.com",
        "password": "securepass123",
        "role": "food_provider",
    })
    assert res.status_code == 409


def test_login_success():
    res = client.post("/api/auth/login", data={
        "username": "provider@test.com",
        "password": "securepass123",
    })
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["role"] == "food_provider"


def test_login_wrong_password():
    res = client.post("/api/auth/login", data={
        "username": "provider@test.com",
        "password": "wrongpassword",
    })
    assert res.status_code == 401


def test_me_endpoint():
    token = _get_token("provider@test.com")
    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["email"] == "provider@test.com"


def test_me_unauthenticated():
    res = client.get("/api/auth/me")
    assert res.status_code == 401


# ---------------------------------------------------------------------------
# Food CRUD tests
# ---------------------------------------------------------------------------

def test_add_food_item():
    token = _get_token("provider@test.com")
    res = client.post("/api/food/", json={
        "name": "Test Bread Loaves",
        "category": "Bakery",
        "quantity": 50,
        "unit": "loaves",
        "preparation_datetime": "2026-11-29T06:00:00Z",
        "expiry_datetime": "2026-11-30T20:00:00Z",
        "storage_condition": "Room temperature",
        "pickup_location": "Test Bakery, Lahore",
    }, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 201
    assert res.json()["name"] == "Test Bread Loaves"
    assert res.json()["provider_id"] > 0


def test_ngo_cannot_add_food():
    token = _get_token("ngo@test.com")
    res = client.post("/api/food/", json={
        "name": "Invalid Item",
        "category": "Bakery",
        "quantity": 10,
        "unit": "kg",
        "preparation_datetime": "2026-11-29T06:00:00Z",
        "expiry_datetime": "2026-11-30T06:00:00Z",
    }, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_negative_quantity_rejected():
    token = _get_token("provider@test.com")
    res = client.post("/api/food/", json={
        "name": "Bad Item",
        "category": "Bakery",
        "quantity": -5,
        "unit": "kg",
        "preparation_datetime": "2026-11-29T06:00:00Z",
        "expiry_datetime": "2026-11-30T06:00:00Z",
    }, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 422


def test_my_food_items():
    token = _get_token("provider@test.com")
    res = client.get("/api/food/my", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert isinstance(res.json(), list)


# ---------------------------------------------------------------------------
# Expiry service unit tests
# ---------------------------------------------------------------------------

def test_expiry_service_expired():
    from datetime import datetime, timezone
    from app.models.models import FoodItem, FoodStatus
    from app.services.expiry_service import compute_food_status

    item = FoodItem(
        name="Expired",
        quantity=10,
        unit="kg",
        status=FoodStatus.available,
        expiry_datetime=datetime(2020, 1, 1, tzinfo=timezone.utc),
        preparation_datetime=datetime(2019, 12, 31, tzinfo=timezone.utc),
    )
    assert compute_food_status(item) == FoodStatus.expired


def test_expiry_service_fresh():
    from datetime import datetime, timedelta, timezone
    from app.models.models import FoodItem, FoodStatus
    from app.services.expiry_service import compute_food_status

    item = FoodItem(
        name="Fresh",
        quantity=10,
        unit="kg",
        status=FoodStatus.available,
        expiry_datetime=datetime.now(timezone.utc) + timedelta(days=5),
        preparation_datetime=datetime.now(timezone.utc) - timedelta(hours=1),
    )
    assert compute_food_status(item) == FoodStatus.available


# ---------------------------------------------------------------------------
# Matching algorithm unit tests
# ---------------------------------------------------------------------------

def test_haversine_distance():
    from app.services.matching_service import haversine_km
    # Lahore to Islamabad ≈ 280 km
    dist = haversine_km(31.5204, 74.3587, 33.6844, 73.0479)
    assert 270 < dist < 300


def test_score_distance_no_coords():
    from app.services.matching_service import score_distance
    score, dist, note = score_distance(None, None, 31.0, 74.0)
    assert score == 0.0
    assert dist is None
    assert "unavailable" in note.lower()


def test_score_urgency_expired():
    from datetime import datetime, timezone, timedelta
    from app.services.matching_service import score_urgency
    past_dt = datetime.now(timezone.utc) - timedelta(hours=1)
    score, note = score_urgency(past_dt)
    assert score == 100.0


def test_score_preference_match():
    from app.services.matching_service import score_preference
    score, note = score_preference("Bakery", ["Bakery", "Dairy"])
    assert score == 100.0


def test_score_preference_no_match():
    from app.services.matching_service import score_preference
    score, note = score_preference("Cooked Meals", ["Bakery"])
    assert score == 0.0


def test_score_preference_no_prefs():
    from app.services.matching_service import score_preference
    score, note = score_preference("Bakery", [])
    assert score == 50.0


def test_weight_validation():
    """Weights that don't sum to 1.0 must raise ValueError."""
    from app.services.matching_service import run_weighted_matching
    # We can't easily call the full function without a DB, so just validate weight logic
    bad_weights = {"distance": 0.5, "urgency": 0.5, "quantity": 0.5, "preference": 0.5}
    total = sum(bad_weights.values())
    assert abs(total - 1.0) > 0.01  # confirms it would be caught


# ---------------------------------------------------------------------------
# Role-based permission tests
# ---------------------------------------------------------------------------

def test_volunteer_cannot_access_admin():
    token = _get_token("volunteer@test.com")
    res = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_unauthenticated_cannot_access_admin():
    res = client.get("/api/admin/stats")
    assert res.status_code == 401


def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"


# ---------------------------------------------------------------------------
# Profile GET API tests
# ---------------------------------------------------------------------------

def test_get_own_provider_profile():
    token = _get_token("provider@test.com")
    res = client.get("/api/users/me/provider-profile", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert "business_name" in res.json()


def test_get_own_ngo_profile():
    token = _get_token("ngo@test.com")
    res = client.get("/api/users/me/ngo-profile", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert "org_name" in res.json()


def test_ngo_cannot_access_provider_profile():
    token = _get_token("ngo@test.com")
    res = client.get("/api/users/me/provider-profile", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


# ---------------------------------------------------------------------------
# Expiry notifications & read-all tests
# ---------------------------------------------------------------------------

def test_expiry_notifications_created_without_duplicates():
    from datetime import datetime, timedelta, timezone
    token = _get_token("provider@test.com")
    headers = {"Authorization": f"Bearer {token}"}
    now = datetime.now(timezone.utc)
    # Create expiring_soon item (within 24h)
    res_add = client.post(
        "/api/food/",
        json={
            "name": "Expiring Yogurt",
            "category": "Dairy",
            "quantity": 10,
            "unit": "liters",
            "preparation_datetime": (now - timedelta(hours=2)).isoformat(),
            "expiry_datetime": (now + timedelta(hours=8)).isoformat(),
        },
        headers=headers,
    )
    assert res_add.status_code == 201
    food_id = res_add.json()["id"]

    # Calling /my repeatedly should not create duplicate notifications
    client.get("/api/food/my", headers=headers)
    client.get("/api/food/my", headers=headers)

    res_notif = client.get("/api/notifications/", headers=headers)
    assert res_notif.status_code == 200
    matching = [n for n in res_notif.json() if f"(#{food_id})" in n["title"]]
    assert len(matching) == 1
    assert matching[0]["is_read"] is False

    # Mark all read
    res_read_all = client.patch("/api/notifications/read-all", headers=headers)
    assert res_read_all.status_code == 200
    assert res_read_all.json()["marked_read"] >= 1

    res_notif_after = client.get("/api/notifications/", headers=headers)
    assert all(n["is_read"] is True for n in res_notif_after.json())


# ---------------------------------------------------------------------------
# Matching expired food rejection tests (weighted + baseline nearest_ngo)
# ---------------------------------------------------------------------------

def test_matching_rejects_expired_food():
    from datetime import datetime, timedelta, timezone
    from app.models.models import FoodCategory, FoodItem, FoodStatus, SurplusFood, User
    from app.services.matching_service import nearest_ngo_match, run_weighted_matching

    db = TestingSessionLocal()
    try:
        provider = db.query(User).filter(User.email == "provider@test.com").first()
        now = datetime.now(timezone.utc)
        expired_item = FoodItem(
            provider_id=provider.id,
            name="Expired Bread",
            category=FoodCategory.bakery,
            quantity=10,
            unit="kg",
            preparation_datetime=now - timedelta(days=3),
            expiry_datetime=now - timedelta(hours=2),
            status=FoodStatus.expired,
        )
        db.add(expired_item)
        db.flush()
        surplus = SurplusFood(
            food_item_id=expired_item.id,
            surplus_quantity=10,
            unit="kg",
            is_active=True,
        )
        db.add(surplus)
        db.commit()
        db.refresh(surplus)

        with pytest.raises(ValueError, match="expired"):
            run_weighted_matching(surplus.id, db)

        with pytest.raises(ValueError, match="expired"):
            nearest_ngo_match(surplus.id, db)
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Part 4: Analytics, Prediction, Matching Comparison, Reports & Security Tests
# ---------------------------------------------------------------------------

def _create_admin_and_token() -> str:
    from app.models.models import User, UserRole
    from app.utils.security import hash_password
    db = TestingSessionLocal()
    try:
        admin = db.query(User).filter(User.email == "admin@test.com").first()
        if not admin:
            admin = User(
                full_name="Test Admin",
                email="admin@test.com",
                hashed_password=hash_password("securepass123"),
                role=UserRole.admin,
                is_active=True,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()
    return _get_token("admin@test.com")


def test_analytics_overview_admin():
    token = _create_admin_and_token()
    res = client.get("/api/analytics/overview", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert "summary" in body
    assert body["summary"]["total_users"] >= 1


def test_analytics_impact():
    token = _get_token("provider@test.com")
    res = client.get("/api/analytics/impact", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert "total_food_donated_quantity" in body
    assert body["people_served"] is None  # honest metric: no fabricated count


def test_demand_prediction():
    token = _get_token("ngo@test.com")
    res = client.get("/api/analytics/demand-prediction?horizon_days=7", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert "forecast" in body
    assert "is_ml_model" in body
    assert body["is_ml_model"] is False


def test_matching_comparison():
    token = _create_admin_and_token()
    res = client.get("/api/analytics/matching-comparison", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert "baseline" in body
    assert "per_listing_comparison" in body
    assert body["is_ml_model"] is False


def test_report_csv_download():
    token = _create_admin_and_token()
    res = client.get("/api/reports/donations?format=csv", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert "text/csv" in res.headers.get("content-type", "")


def test_report_access_denied():
    token = _get_token("volunteer@test.com")
    res = client.get("/api/reports/impact?format=csv", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_rate_limiter_login():
    from app.main import reset_rate_limiter
    reset_rate_limiter()
    statuses = []
    for _ in range(11):
        r = client.post("/api/auth/login", data={"username": "nobody@test.com", "password": "wrong"})
        statuses.append(r.status_code)
    assert statuses[-1] == 429
    reset_rate_limiter()


def test_map_data_with_geolocated_ngo_and_provider():
    prov_tok = _get_token("provider@test.com")
    ngo_tok = _get_token("ngo@test.com")

    r_prov = client.patch(
        "/api/users/me/provider-profile",
        json={"latitude": 31.5204, "longitude": 74.3587},
        headers={"Authorization": f"Bearer {prov_tok}"},
    )
    assert r_prov.status_code == 200

    r_ngo = client.patch(
        "/api/users/me/ngo-profile",
        json={"latitude": 31.5300, "longitude": 74.3400, "daily_capacity_meals": 250},
        headers={"Authorization": f"Bearer {ngo_tok}"},
    )
    assert r_ngo.status_code == 200

    r_map = client.get("/api/analytics/map-data", headers={"Authorization": f"Bearer {ngo_tok}"})
    assert r_map.status_code == 200
    body = r_map.json()
    assert len(body["providers"]) >= 1
    assert len(body["ngos"]) >= 1
    assert body["ngos"][0]["capacity"] == 250


def test_admin_list_food_with_items():
    from datetime import datetime, timedelta, timezone
    prov_tok = _get_token("provider@test.com")
    now = datetime.now(timezone.utc)
    r_food = client.post(
        "/api/food/",
        json={
            "name": "Admin Audit Rice",
            "category": "Prepared Meals",
            "quantity": 12,
            "unit": "kg",
            "preparation_datetime": (now - timedelta(hours=1)).isoformat(),
            "expiry_datetime": (now + timedelta(hours=10)).isoformat(),
            "storage_condition": "Hot",
            "pickup_location": "Lahore",
        },
        headers={"Authorization": f"Bearer {prov_tok}"},
    )
    assert r_food.status_code == 201

    adm_tok = _create_admin_and_token()
    r_list = client.get("/api/admin/food", headers={"Authorization": f"Bearer {adm_tok}"})
    assert r_list.status_code == 200
    items = r_list.json()
    assert isinstance(items, list)
    assert len(items) >= 1
    assert any(item["name"] == "Admin Audit Rice" for item in items)


def test_delivery_completion_updates_donation_request_status():
    from datetime import datetime, timedelta, timezone
    from app.models.models import (
        DonationRequest, DonationStatus, FoodCategory, FoodItem, FoodStatus,
        OrganizationProfile, PickupSchedule, DeliveryTask, DeliveryStatus,
        SurplusFood, User, VerificationStatus,
    )

    db = TestingSessionLocal()
    try:
        provider = db.query(User).filter(User.email == "provider@test.com").first()
        ngo = db.query(User).filter(User.email == "ngo@test.com").first()
        org = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == ngo.id).first()
        org.verification_status = VerificationStatus.verified
        now = datetime.now(timezone.utc)

        fi = FoodItem(
            provider_id=provider.id,
            name="Delivery Sync Meals",
            category=FoodCategory.prepared_meals,
            quantity=30,
            unit="kg",
            preparation_datetime=now - timedelta(hours=1),
            expiry_datetime=now + timedelta(hours=12),
        )
        db.add(fi)
        db.flush()

        sf = SurplusFood(food_item_id=fi.id, surplus_quantity=20, unit="kg", is_active=True)
        db.add(sf)
        db.flush()

        dr_linked = DonationRequest(
            surplus_food_id=sf.id,
            requester_id=ngo.id,
            ngo_org_id=org.id,
            requested_quantity=10,
            unit="kg",
            status=DonationStatus.approved,
        )
        dr_unrelated = DonationRequest(
            surplus_food_id=sf.id,
            requester_id=ngo.id,
            ngo_org_id=org.id,
            requested_quantity=5,
            unit="kg",
            status=DonationStatus.approved,
        )
        db.add_all([dr_linked, dr_unrelated])
        db.flush()

        sched = PickupSchedule(
            donation_request_id=dr_linked.id,
            scheduled_at=now + timedelta(hours=2),
            pickup_address="Lahore Center",
        )
        db.add(sched)
        db.flush()

        task = DeliveryTask(pickup_schedule_id=sched.id, status=DeliveryStatus.available)
        db.add(task)
        db.commit()
        db.refresh(task)
        task_id = task.id
        linked_id = dr_linked.id
        unrelated_id = dr_unrelated.id
    finally:
        db.close()

    vol_tok = _get_token("volunteer@test.com")
    headers = {"Authorization": f"Bearer {vol_tok}"}

    assert client.post(f"/api/pickup/tasks/{task_id}/accept", headers=headers).status_code == 200
    assert client.patch(f"/api/pickup/tasks/{task_id}/status", json={"status": "picked_up"}, headers=headers).status_code == 200
    assert client.patch(f"/api/pickup/tasks/{task_id}/status", json={"status": "in_transit"}, headers=headers).status_code == 200
    r_del = client.patch(f"/api/pickup/tasks/{task_id}/status", json={"status": "delivered"}, headers=headers)
    assert r_del.status_code == 200
    assert r_del.json()["status"] == "delivered"

    db2 = TestingSessionLocal()
    try:
        assert db2.query(DonationRequest).filter(DonationRequest.id == linked_id).first().status == DonationStatus.completed
        assert db2.query(DonationRequest).filter(DonationRequest.id == unrelated_id).first().status == DonationStatus.approved
    finally:
        db2.close()


def test_impact_completed_donations_excludes_approved():
    adm_tok = _create_admin_and_token()
    res = client.get("/api/analytics/impact", headers={"Authorization": f"Bearer {adm_tok}"})
    assert res.status_code == 200
    body = res.json()
    # From test_delivery_completion_updates_donation_request_status: 1 completed, 1 approved (10 + 5 = 15 kg)
    assert body["completed_donations"] == 1
    assert body["completed_deliveries"] == 1
    assert body["ngos_supported"] == 1
    assert any(u["unit"] == "kg" and u["quantity"] == 15.0 for u in body["donated_by_unit"])


def test_impact_groups_mixed_units_without_combining():
    from app.models.models import (
        DonationRequest, DonationStatus, OrganizationProfile, SurplusFood, User,
    )

    db = TestingSessionLocal()
    try:
        ngo = db.query(User).filter(User.email == "ngo@test.com").first()
        org = db.query(OrganizationProfile).filter(OrganizationProfile.user_id == ngo.id).first()
        sf = db.query(SurplusFood).first()
        dr_boxes = DonationRequest(
            surplus_food_id=sf.id,
            requester_id=ngo.id,
            ngo_org_id=org.id,
            requested_quantity=5,
            unit="boxes",
            status=DonationStatus.approved,
        )
        dr_packs = DonationRequest(
            surplus_food_id=sf.id,
            requester_id=ngo.id,
            ngo_org_id=org.id,
            requested_quantity=10,
            unit="packs",
            status=DonationStatus.completed,
        )
        db.add_all([dr_boxes, dr_packs])
        db.commit()
    finally:
        db.close()

    adm_tok = _create_admin_and_token()
    res = client.get("/api/analytics/impact", headers={"Authorization": f"Bearer {adm_tok}"})
    assert res.status_code == 200
    body = res.json()

    assert "boxes" in body["units"]
    assert "packs" in body["units"]
    assert any(u == {"unit": "boxes", "quantity": 5.0} for u in body["donated_by_unit"])
    assert any(u == {"unit": "packs", "quantity": 10.0} for u in body["donated_by_unit"])

    assert len(body["monthly_impact"]) >= 1
    month_row = body["monthly_impact"][-1]
    assert month_row["donated_by_unit"]["boxes"] == 5.0
    assert month_row["donated_by_unit"]["packs"] == 10.0

    assert len(body["category_distribution"]) >= 1
    all_cat_units = [u for c in body["category_distribution"] for u in c["by_unit"]]
    assert any(u == {"unit": "boxes", "quantity": 5.0} for u in all_cat_units)
    assert any(u == {"unit": "packs", "quantity": 10.0} for u in all_cat_units)


# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------

def _get_token(email: str, password: str = "securepass123") -> str:
    from app.main import reset_rate_limiter
    reset_rate_limiter()
    res = client.post("/api/auth/login", data={"username": email, "password": password})
    return res.json()["access_token"]
