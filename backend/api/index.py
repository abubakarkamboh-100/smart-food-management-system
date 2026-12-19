"""Vercel Python Functions entrypoint for the FastAPI application."""
import os
import sys

# Ensure backend/ is on sys.path when invoked from api/
BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)

if os.getenv("VERCEL"):
    os.environ.setdefault("APP_ENV", "production")
    os.environ.setdefault("PUBLIC_URL", "https://smart-food-management-frontend.vercel.app")

from app.main import app  # noqa: E402, F401
