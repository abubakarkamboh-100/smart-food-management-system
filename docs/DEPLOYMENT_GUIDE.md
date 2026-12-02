# Free Deployment Guide — Smart Food Management System

All recommended providers below offer free tiers suitable for university Final Year Projects without requiring paid subscriptions.

## 1. PostgreSQL Database — Neon (Free Tier)
1. Create a free account at [neon.tech](https://neon.tech).
2. Create a new project (`smart-food-db`) and copy the PostgreSQL connection string (`postgresql://...?sslmode=require`).
3. Run Alembic migrations against the Neon URL:
   ```bash
   cd backend
   set DATABASE_URL=postgresql://...
   alembic upgrade head
   ```

## 2. Backend API — Render or Railway (Free Tier)
- `backend/Procfile` and `backend/runtime.txt` (`python-3.11.9`) are already configured.
- **Root Directory**: `backend`
- **Build Command**: `pip install -r requirements.txt && alembic upgrade head`
- **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables**:
  - `DATABASE_URL` = your Neon PostgreSQL URL
  - `SECRET_KEY` = strong random 32+ char string
  - `ALLOWED_ORIGINS` = `https://<your-vercel-app>.vercel.app`
  - `APP_ENV` = `production`

## 3. Frontend — Vercel (Free Tier)
- `vercel.json` is already configured with SPA rewrites (`/(.*) -> /index.html`).
- Import your GitHub repository in Vercel:
  - **Framework Preset**: Vite
  - **Build Command**: `npm run build`
  - **Output Directory**: `dist`
  - **Environment Variable**: `VITE_API_BASE_URL=https://<your-backend-url>`
