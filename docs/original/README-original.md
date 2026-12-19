# Smart Food Management System

**Tagline:** *Manage Smartly. Distribute Efficiently.*

An end-to-end web platform connecting **Food Providers** (restaurants, bakeries, hotels, caterers), **NGOs / Charity Organizations**, **Volunteers**, and **Platform Administrators** to reduce food waste and coordinate surplus food redistribution.

---

## Core Capabilities

- **Role-Based Dashboards**: Dedicated workflows for Food Providers, NGOs, Volunteers, and Admins.
- **Food Inventory & Expiry Tracking**: Automatic status classification (`fresh`, `expiring_soon`, `expired`) with deduplicated in-app notifications.
- **Intelligent Food Matching**: Weighted multi-factor scoring (distance via Haversine, expiry urgency, category preference, capacity fit) with an experimental comparison against a nearest-NGO baseline.
- **Pickup Scheduling & Route Optimization**: Provider scheduling, volunteer task acceptance, step-by-step delivery tracking, and greedy nearest-neighbor route optimization vs. FIFO baseline.
- **Analytics & Food Impact**: Real-time PostgreSQL aggregations with period filters (`daily`, `weekly`, `monthly`, `yearly`, `all`) powered by Recharts.
- **Demand Prediction**: Statistical OLS linear trend + day-of-week seasonality (or moving-average baseline when < 10 observations) with honest holdout MAE/RMSE metrics.
- **Interactive Maps**: OpenStreetMap + Leaflet visualization of providers, NGOs, and active surplus listings.
- **Downloadable Reports**: CSV and PDF (`fpdf2`) exports with role-based access control.
- **Security**: JWT authentication, `bcrypt` password hashing, RBAC, CORS, login rate limiting (10 attempts / 60s per IP), and security headers.

---

## Tech Stack (100% Free & Open-Source)

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Leaflet (OpenStreetMap)
- **Backend**: Python 3.11, FastAPI, SQLAlchemy, Pydantic, Alembic, `bcrypt`, `python-jose`, `fpdf2`
- **Database**: PostgreSQL 17 (local) / Neon PostgreSQL free tier (production)
- **Target Free Hosting**: Vercel (frontend), Railway/Render (backend), Neon (PostgreSQL)

---

## Quick Start

See [docs/INSTALLATION_GUIDE.md](docs/INSTALLATION_GUIDE.md) for full instructions.

### 1. Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

### 2. Frontend
```bash
npm install
npm run dev
```

---

## Documentation

- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Documentation](docs/DATABASE_DOCUMENTATION.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Installation Guide](docs/INSTALLATION_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Testing Report](docs/TESTING_REPORT.md)
- [Security Report](docs/SECURITY_REPORT.md)
- [Research Methodology](docs/RESEARCH_METHODOLOGY.md)
- [Part 4 Completion Report](docs/PART_4_COMPLETION_REPORT.md)
