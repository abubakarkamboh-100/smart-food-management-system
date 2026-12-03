"""Vercel Python Functions entrypoint for the FastAPI application."""
import os
import sys

# Ensure backend/ is on sys.path when invoked from api/
BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)

from app.main import app  # noqa: E402, F401
