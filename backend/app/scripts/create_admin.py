"""
Admin bootstrap script — creates the initial admin account securely from env vars.

Usage (from the backend/ directory):
    python -m app.scripts.create_admin

Requirements: DATABASE_URL, FIRST_ADMIN_EMAIL, FIRST_ADMIN_PASSWORD in .env
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from app.database import SessionLocal
from app.models.models import User, UserRole
from app.utils.security import hash_password
from app.config import settings


def create_admin():
    if not settings.first_admin_password:
        print("[ERROR] FIRST_ADMIN_PASSWORD is not set in your .env file. Aborting.")
        sys.exit(1)

    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == settings.first_admin_email).first()
        if existing:
            print(f"[INFO] Admin account already exists: {settings.first_admin_email}")
            return

        admin = User(
            full_name="System Administrator",
            email=settings.first_admin_email,
            hashed_password=hash_password(settings.first_admin_password),
            role=UserRole.admin,
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"[OK] Admin account created: {settings.first_admin_email}")
    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
