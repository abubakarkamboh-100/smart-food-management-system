"""Smart Food Management System — FastAPI Application Entry Point (Part 4)."""
import time
from collections import defaultdict
from typing import Callable

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.routers import lab
from app.database import engine, Base
from app.routers import (
    auth, users, food_items, surplus, donation_requests,
    pickup, admin, notifications, analytics, reports,
)

# Create all tables in development only (Alembic handles production migrations)
if settings.app_env.lower() == "development":
    Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Smart Food Management System API",
    description=(
        "Backend API for the Smart Food Management System FYP.\n\n"
        "Manage food inventory, track expiry, identify surplus, match NGOs, "
        "coordinate pickups and deliveries, generate analytics, demand predictions, "
        "route optimization, and downloadable impact reports."
    ),
    version="2.0.0",
    contact={"name": "FYP Team", "email": "support@smartfoodsystem.org"},
    license_info={"name": "MIT"},
)

# ---------------------------------------------------------------------------
# CORS — allow configured frontend origins
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Simple in-process rate limiter (login endpoint protection)
# ---------------------------------------------------------------------------
_login_attempts: dict = defaultdict(list)  # ip -> [timestamps]
LOGIN_RATE_LIMIT = 10   # max attempts
LOGIN_RATE_WINDOW = 60  # seconds


def reset_rate_limiter() -> None:
    """Clear in-memory rate-limit counters (useful for test suites)."""
    _login_attempts.clear()


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next: Callable) -> Response:
    if request.url.path in ("/api/auth/login","/api/lab/forgot","/api/lab/reset") and request.method == "POST":
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        window = now - LOGIN_RATE_WINDOW
        attempts = [t for t in _login_attempts[client_ip] if t > window]
        if len(attempts) >= LOGIN_RATE_LIMIT:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": f"Too many login attempts. Please wait {LOGIN_RATE_WINDOW}s."},
                headers={"Retry-After": str(LOGIN_RATE_WINDOW)},
            )
        attempts.append(now)
        _login_attempts[client_ip] = attempts
    return await call_next(request)


# ---------------------------------------------------------------------------
# Security headers middleware
# ---------------------------------------------------------------------------
@app.middleware("http")
async def security_headers_middleware(request: Request, call_next: Callable) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if not settings.app_env == "development":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return response


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(lab.router)
app.include_router(auth.router,                prefix="/api/auth",         tags=["Authentication"])
app.include_router(users.router,               prefix="/api/users",        tags=["Users"])
app.include_router(food_items.router,          prefix="/api/food",         tags=["Food Inventory"])
app.include_router(surplus.router,             prefix="/api/surplus",      tags=["Surplus Food"])
app.include_router(donation_requests.router,   prefix="/api/donations",    tags=["Donation Requests"])
app.include_router(pickup.router,              prefix="/api/pickup",       tags=["Pickup & Delivery"])
app.include_router(admin.router,               prefix="/api/admin",        tags=["Admin"])
app.include_router(notifications.router,       prefix="/api/notifications",tags=["Notifications"])
app.include_router(analytics.router,           prefix="/api/analytics",    tags=["Analytics & Impact"])
app.include_router(reports.router,             prefix="/api/reports",      tags=["Reports"])


@app.get("/", tags=["Health"])
def root():
    return {
        "status": "online",
        "service": "Smart Food Management System API",
        "version": "2.0.0",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "healthy", "version": "2.0.0"}
