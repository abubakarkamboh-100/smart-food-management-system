# System Architecture — Smart Food Management System

## 1. High-Level Architecture

```
+-------------------------------+          HTTPS / JSON          +----------------------------------+
|   React + Vite Frontend       | -----------------------------> |   FastAPI Backend (Python 3.11)  |
|   - Public Pages (Part 1)     |                                |   - Middleware: CORS, RateLimit, |
|   - Role Dashboards (Part 2+) | <----------------------------- |     Security Headers             |
|   - Recharts + Leaflet (OSM)  |        JWT Bearer Auth         |   - 10 API Routers (59 routes)   |
+-------------------------------+                                +----------------------------------+
                                                                                  |
                                                                      SQLAlchemy ORM + Alembic
                                                                                  |
                                                                                  v
                                                                 +----------------------------------+
                                                                 |   PostgreSQL 17 Database         |
                                                                 |   - 15 Normalized Tables         |
                                                                 +----------------------------------+
```

## 2. Backend Layers (`backend/app/`)

| Layer | Directory / File | Responsibility |
|---|---|---|
| Entrypoint | `main.py` | FastAPI app initialization, CORS, login rate limiter, security headers, router registration |
| Configuration | `config.py` | Environment variable loading via `pydantic-settings` / `python-dotenv` |
| Database | `database.py` | SQLAlchemy engine, `SessionLocal`, `Base`, `get_db()` dependency |
| Models | `models/models.py` | 15 normalized SQLAlchemy ORM models and PostgreSQL enums |
| Schemas | `schemas/` | Pydantic request/response validation models |
| Routers | `routers/` | 10 modular REST routers: `auth`, `users`, `food_items`, `surplus`, `donation_requests`, `pickup`, `admin`, `notifications`, `analytics`, `reports` |
| Services | `services/` | Business logic: `matching_service.py`, `expiry_service.py`, `analytics_service.py`, `prediction_service.py`, `routing_service.py`, `report_service.py`, `notification_service.py` |
| Utilities | `utils/` | `security.py` (`bcrypt` + JWT) and `dependencies.py` (RBAC guards) |
| Migrations | `alembic/` | Schema version control |

## 3. Frontend Layers (`src/`)

| Layer | Directory | Responsibility |
|---|---|---|
| Pages | `src/pages/` | Public pages (`Home`, `About`, `HowItWorks`, `Contact`, `Login`, `Register`) and role dashboards (`AdminDashboard`, `ProviderDashboard`, `NgoDashboard`, `VolunteerDashboard`) |
| Common Components | `src/components/common/` | Reusable UI (`Card`, `Button`, `StatCard`, `FormInput`) + Part 4 modules (`AnalyticsDashboard`, `ImpactDashboard`, `DemandPredictionPanel`, `FoodMap`, `MatchingResearchPanel`) |
| Dashboard Components | `src/components/dashboard/` | `DashboardLayout`, `DashboardStatusBanner`, `StatusBadge`, `SearchFilterBar`, `Modal`, `ConfirmModal`, `EmptyState` |
| Services | `src/services/api.js` | Centralized `fetch` client with JWT token injection, 401 handling, and Blob file downloads |
| Auth Context | `src/contexts/AuthContext.jsx` | Session persistence and user role state |
