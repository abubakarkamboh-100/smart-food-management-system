# Installation Guide — Smart Food Management System

## Prerequisites
- **Node.js** 18+ and `npm`
- **Python** 3.11+
- **PostgreSQL** 15+ (tested on PostgreSQL 17.12)

## 1. Clone the Repository
```bash
git clone <your-repo-url>
cd Smart-Food-Management-System
```

## 2. Database Setup (PostgreSQL)
Create a PostgreSQL database named `smart_food_db`:
```sql
CREATE DATABASE smart_food_db;
```

## 3. Backend Setup
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```
Edit `backend/.env` with your PostgreSQL `DATABASE_URL` and a strong random `SECRET_KEY`.

Run Alembic migrations:
```bash
alembic upgrade head
```

Start the FastAPI backend:
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Swagger docs will be available at `http://127.0.0.1:8000/docs`.

## 4. Frontend Setup
From the project root:
```bash
npm install
npm run dev
```
The frontend dev server runs at `http://localhost:5173`. Set `VITE_API_BASE_URL=http://127.0.0.1:8000` in `.env` if needed.

## 5. Running Tests
```bash
cd backend
pytest tests/test_api.py -v
```
