import os

os.environ["DATABASE_URL"] = "sqlite:///./test_sfms.db"
from datetime import date
from types import SimpleNamespace
from itertools import permutations
from app.services.intelligence import comparison, rank
from app.services.routing_service import astar, _route_total_km
from app.routers import lab
from app.services.vision import MODELS
from app.main import app, reset_rate_limiter
from app.database import get_db, Base
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
import pytest, json


@pytest.fixture
def api(tmp_path):
    engine = create_engine(
        "sqlite:///" + str(tmp_path / "checks.db"),
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)

    def override():
        with Session(engine) as db:
            yield db

    old = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = override
    reset_rate_limiter()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides = old
    engine.dispose()


def test_short_history():
    assert "notice" in comparison([2] * 20, date.today())


def test_holdout():
    res = comparison([float(i % 7) for i in range(70)], date(2025, 1, 1))
    assert len(res["actual"]) == 14 and len(res["results"]) == 4
    assert len(res["forecast"]) == 7 and "Base value" in res["shap"]


def test_history_fallback():
    m = SimpleNamespace(
        ngo_user_id=7, total_score=78, org_name="A", distance_km=4, matching_reasons=[]
    )
    assert rank([m], [], 3)[0]["score"] == 78
    history = [(7, 3, True), (8, 5, False)] * 25
    assert rank([m], history, 3)[0]["completion"] > 50


def test_astar_optimum():
    stops = [
        dict(
            pickup_latitude=31,
            pickup_longitude=x,
            dropoff_latitude=31.01,
            dropoff_longitude=x + 0.01,
            coordinates_available=True,
        )
        for x in [74.3, 74.1, 74.2, 74.6]
    ]
    assert _route_total_km(astar(stops, 31, 74), 31, 74) == min(
        _route_total_km(p, 31, 74) for p in permutations(stops)
    )


def test_photo_artifact():
    d = json.loads((MODELS / "banana.json").read_text())
    assert len(d["weights"]) == 1000 and d["evaluation"]["test"] > 0


def test_directory(api):
    assert api.get("/api/lab/directory").json() == []


def test_device(api, monkeypatch):
    monkeypatch.setenv("DEVICE_KEY", "a" * 32)
    body = dict(temperature=9, humidity=55, kg=3)
    assert api.post("/api/lab/device", json=body).status_code == 403
    headers = {"X-Device-Key": "a" * 32}
    assert api.post("/api/lab/device", headers=headers, json=body).status_code == 200
    assert (
        api.post(
            "/api/lab/device", headers=headers, json={**body, "kg": -1}
        ).status_code
        == 422
    )
    assert api.get("/api/lab/readings").status_code == 401


def test_recovery(api, monkeypatch):
    monkeypatch.setenv("SMTP_HOST", "smtp.invalid")
    monkeypatch.setenv("SMTP_FROM", "test@example.org")
    inbox = []
    monkeypatch.setattr(lab, "deliver", lambda address, token: inbox.append(token))
    email = "student@example.org"
    assert (
        api.post(
            "/api/auth/register",
            json=dict(
                email=email, password="Longpass1234", role="ngo", full_name="Sample NGO"
            ),
        ).status_code
        == 201
    )
    token = api.post(
        "/api/auth/login", data=dict(username=email, password="Longpass1234")
    ).json()["access_token"]
    assert api.post("/api/lab/forgot", json={"email": email}).status_code == 200
    body = dict(token=inbox[0], password="AnotherPass1234")
    assert api.post("/api/lab/reset", json=body).status_code == 200
    assert api.post("/api/lab/reset", json=body).status_code == 422
    assert (
        api.get(
            "/api/auth/me", headers={"Authorization": "Bearer " + token}
        ).status_code
        == 401
    )
    assert (
        api.post(
            "/api/auth/login", data=dict(username=email, password=body["password"])
        ).status_code
        == 200
    )


def test_invalid_tracking(api):
    assert api.get("/api/lab/track/1/bad").status_code == 404


def test_context_forecast():
    data = comparison(
        [i % 8 for i in range(45)], date(2024, 1, 1), [[20, 0, 0, 45, 2]] * 52
    )
    assert "Temperature" in data["shap"] and len(data["forecast"]) == 7


def test_guide(api):
    assert (
        api.get(
            "/api/lab/guide", params={"q": "how do I accept a volunteer task"}
        ).json()["topic"]
        == 1
    )
    assert api.get("/api/lab/guide", params={"q": "خوراک"}).json()["topic"] == 0
