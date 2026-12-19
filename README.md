# Smart Food Management System
## AI and IoT for surplus distribution

Muhammad Abubakar • BSES C • 70177391

This edition builds on GitHub commit 09a895fd44f4cfdcc84c41f909048c98e313732e. It includes the web client, API, migrations, models, training scripts, firmware source and test evidence. Older reports at the root and in docs describe the original submission. Use this guide for the upgraded version.

![Insights screen](evaluation/dashboard.png)

## Start an isolated demo

Use Docker Desktop with Linux containers on x86-64. The initial build requires internet access. Run these commands from the extracted project directory. The first command creates a new .env with random keys and refuses to overwrite an existing file.

    python tools/configure.py
    docker compose up --build -d
    docker compose logs app

After the API starts, seed an empty demo database once. Choose a new password of 12 or more characters for this isolated demo.

    docker compose exec -e DEMO_PASSWORD=YourLocalPasswordHere app python seed_demo.py

Open http://localhost:8719/ and use admin@example.com, provider@example.com, ngo@example.com or volunteer@example.com. Use different browser tabs for different roles. The PostgreSQL volume survives a restart. Do not seed a public or production system. Start a clean production database with the admin bootstrap script instead.

## Walkthrough

1. Open Available Food to see active records in expiry order. Sign in as the NGO, request part of a listing and note its ID.
2. Sign in as provider, review incoming requests, approve and schedule pickup. The approved amount leaves the public balance. Reload to verify persistence.
3. Sign in as volunteer. Accept a task, record pickup, transit and delivery. On the NGO dashboard, confirm receipt. Use its task ID in Insights to generate a QR. The bearer link reveals status only. Set PUBLIC_URL to the reachable HTTPS origin for another device.
4. As admin open Insights, simulate a chiller reading, inspect a banana photo and compare the model chart. Use listing ID 2 for NGO ranking. Upload datasets/example.csv under Import to demonstrate the contextual forecast. The file is synthetic. Real request forecasts require adequate database history.
5. Read evaluation/RESULTS.md for model scope and reproducibility. Use iot/README.md for hardware. The guide uses bilingual retrieval. Contact opens an email draft. Notifications poll every 15 seconds. Dark mode is scoped to Insights.

## Architecture

    React + Vite → FastAPI /api → SQLAlchemy → PostgreSQL 17
                    ├── request history → model comparison and TreeSHAP
                    ├── photos → MobileNetV2 → linear classifier and Grad-CAM
                    ├── delivery tasks → paired-stop A* and signed QR
                    └── ESP32 → HTTPS readings → chiller alerts

The combined server is backend/serve.py. Its /docs endpoint lists API contracts. For separate development run npm ci and npm run dev at the root, then run python -m uvicorn app.main:app --port 8000 in backend with dependencies and database configured. For a managed server, deploy the Dockerfile with persistent PostgreSQL, set DATABASE_URL, APP_ENV=production, a random SECRET_KEY and PUBLIC_URL. Point an HTTPS reverse proxy at port 8719. Set ALLOWED_ORIGINS if the frontend runs separately. Never include .env or device keys in source control.

For password recovery configure SMTP_HOST, SMTP_FROM, SMTP_PORT (default 587), SMTP_USER and SMTP_PASSWORD. It uses STARTTLS, a one-use 15-minute token and invalidates old login tokens. Set DEVICE_KEY separately for one ESP32 station. Limit request sizes and rates at the public gateway. Do not put real donor data into a shared demo.

## Verification

With Python 3.12 and dependencies installed, run python -m pytest -q from backend. Use a disposable working directory for the SQLite test database. backend/demo_check.py runs a real example delivery against an isolated seeded server on localhost. Set TEST_PORT and DEMO_PASSWORD to match that test server. This script creates records. Never run it against a real donation database.
