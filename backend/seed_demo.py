"""Explicitly seed a new, isolated demo database."""

import os
from datetime import datetime, timezone, timedelta
from app.database import SessionLocal
from app.models.models import (
    User,
    DonorProfile,
    OrganizationProfile,
    VolunteerProfile,
    FoodItem,
    FoodCategory,
    SurplusFood,
)
from app.utils.security import hash_password


def seed():
    password = os.environ["DEMO_PASSWORD"]
    if len(password) < 12:
        raise ValueError("Set a demo password of at least 12 characters")
    with SessionLocal() as db:
        if db.query(User).count():
            raise ValueError("Seed only an empty demo database")
        for name, role in [
            ("admin", "admin"),
            ("provider", "food_provider"),
            ("ngo", "ngo"),
            ("volunteer", "volunteer"),
        ]:
            u = User(
                full_name="Demo " + name,
                email=name + "@example.com",
                role=role,
                hashed_password=hash_password(password),
            )
            db.add(u)
            db.flush()
            if name == "provider":
                provider = u.id
                db.add(
                    DonorProfile(
                        user_id=u.id,
                        business_name="Demo Bakery",
                        verification_status="verified",
                        latitude=31.51,
                        longitude=74.31,
                    )
                )
            if name == "ngo":
                db.add(
                    OrganizationProfile(
                        user_id=u.id,
                        org_name="Demo Community Kitchen",
                        verification_status="verified",
                        daily_capacity_meals=120,
                        latitude=31.52,
                        longitude=74.32,
                    )
                )
            if name == "volunteer":
                db.add(VolunteerProfile(user_id=u.id))
        now = datetime.now(timezone.utc)
        for i, (name, cat, unit) in enumerate(
            [
                ("Bread • demo", FoodCategory.bakery, "pieces"),
                ("Bananas • demo", FoodCategory.fruits, "kg"),
                ("Rice • demo", FoodCategory.dry_grains, "kg"),
            ]
        ):
            f = FoodItem(
                provider_id=provider,
                name=name,
                category=cat,
                quantity=20,
                unit=unit,
                preparation_datetime=now,
                expiry_datetime=now + timedelta(days=7 + i),
                pickup_latitude=31.51,
                pickup_longitude=74.31,
                status="surplus",
            )
            db.add(f)
            db.flush()
            db.add(SurplusFood(food_item_id=f.id, surplus_quantity=20, unit=unit))
        db.commit()


if __name__ == "__main__":
    seed()
