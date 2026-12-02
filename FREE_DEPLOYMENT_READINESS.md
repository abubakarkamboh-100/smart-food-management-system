# FREE DEPLOYMENT READINESS — Smart Food Management System

**Overall Status:** **PASS** (Ready for free-tier deployment; not deployed yet per instructions)

---

## 1. Recommended Free-Tier Architecture

| Layer | Provider | Free-Tier Quotas & Limitations (Verified) | Status |
|---|---|---|---|
| **Frontend** | **Vercel (Hobby)** | Free, **non-commercial use only**; 100 deployments/day; 1 concurrent build; 45 min max build; no automatic overage charges. | **PASS** |
| **Backend** | **Render (Free Web Service)** | **750 free instance hours/month** across workspace; **no credit card required**; **sleeps after 15 min inactivity** (~30–60s cold start); ephemeral filesystem (no local SQLite/file persistence). | **PASS** |
| **Alternative Backend** | **Railway (Free Plan)** | 30-day $5 trial, then **$1/month usage credit**; capped at **1 vCPU / 512 MB RAM**; sleep-on-idle; no custom domains on free plan. | **PASS** |
| **Database** | **Neon PostgreSQL (Free Tier)** | **1 GB storage** per project; **100 CU-hours/month** compute; **auto-scales to zero after 5 min inactivity**; **no credit card required**; **SSL (`sslmode=require`) required**; 5 GB egress/month. *(Preferred over Render Free Postgres, which expires after 30 days.)* | **PASS** |
| **Maps** | **OpenStreetMap + Leaflet** | 100% free and open-source; no API key or billing required. | **PASS** |

---

## 2. Frontend Deployment Checks (Vercel)

- **`vercel.json`**: **PASS** — Configured with SPA rewrite `/(.*) -> /index.html` so deep links and page refreshes work.
- **Production Build**: **PASS** — `npm run build` (`vite build`) produces `dist/` cleanly in 19.89s.
- **Environment Variable**: **PASS** — `src/services/api.js` reads `import.meta.env.VITE_API_BASE_URL`. Set `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com` in Vercel.
- **CORS**: Set `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app` in Render backend environment variables.

---

## 3. Backend Deployment Checks (Render)

- **Root Directory**: `backend`
- **Build Command**: `pip install -r requirements.txt && alembic upgrade head`
- **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (also in `backend/Procfile`)
- **Python Version**: `python-3.11.9` (`backend/runtime.txt`)
- **Dependencies**: `backend/requirements.txt` pins `fastapi==0.115.5`, `uvicorn[standard]==0.32.1`, `sqlalchemy==2.0.36`, `psycopg2-binary==2.9.10`, `alembic==1.14.0`, `bcrypt==5.0.0`, `fpdf2==2.9.0`, etc.
- **Health Endpoint**: **PASS** — Both `GET /health` and `GET /api/health` return `200 OK`.
- **Production Secret Guard**: **PASS** — `APP_ENV=production` enforces a non-default `SECRET_KEY` and enables HSTS headers.

---

## 4. Database Deployment Checks (Neon PostgreSQL)

1. Create a free Neon project and copy the SSL connection string:
   `postgresql://<user>:<password>@<host>/<db>?sslmode=require`
2. Run migrations from `backend/`:
   ```bash
   alembic upgrade head
   ```
3. Bootstrap the first Admin securely (using `FIRST_ADMIN_EMAIL` and `FIRST_ADMIN_PASSWORD` env vars via your admin bootstrap script or direct SQL/Python script — never hardcode credentials in Git).
