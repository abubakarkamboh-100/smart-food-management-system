"""Exercise only a seeded, isolated instance on localhost. Creates test records."""

import os, httpx
from datetime import datetime, timedelta, timezone

c = httpx.Client(
    base_url="http://127.0.0.1:" + os.getenv("TEST_PORT", "8719") + "/api/", timeout=30
)
keys = {}
for role in ("ngo", "provider", "volunteer", "admin"):
    r = c.post(
        "auth/login",
        data=dict(username=role + "@example.com", password=os.environ["DEMO_PASSWORD"]),
    )
    r.raise_for_status()
    keys[role] = {"Authorization": "Bearer " + r.json()["access_token"]}


def call(role, path, body=None, method=None):
    r = c.request(
        method or ("POST" if body is not None else "GET"),
        path,
        headers=keys[role],
        json=body,
    )
    print(path, r.status_code)
    if not r.is_success:
        print(r.text[:240])
    r.raise_for_status()
    return r.json()


now = datetime.now(timezone.utc)
f = call(
    "provider",
    "food/",
    dict(
        name="Demo pears",
        category="Fruits",
        quantity=10,
        unit="kg",
        preparation_datetime=now.isoformat(),
        expiry_datetime=(now + timedelta(days=2)).isoformat(),
        pickup_latitude=31.5,
        pickup_longitude=74.32,
    ),
)
s = call(
    "provider", "surplus/", dict(food_item_id=f["id"], surplus_quantity=10, unit="kg")
)["id"]
assert call("provider", f"lab/partners/{s}")
r = call("ngo", "donations/", dict(surplus_food_id=s, requested_quantity=4, unit="kg"))[
    "id"
]
call("provider", f"donations/{r}/decision", {"action": "approve"})
assert next(x for x in call("ngo", "lab/directory") if x["id"] == s)["quantity"] == 6
schedule = call(
    "provider",
    "pickup/schedules",
    dict(donation_request_id=r, scheduled_at=(now + timedelta(minutes=30)).isoformat()),
)
task = next(
    t
    for t in call("volunteer", "pickup/tasks")
    if t["pickup_schedule_id"] == schedule["id"]
)
path = "pickup/tasks/" + str(task["id"])
call("volunteer", path + "/accept", {})
for status in ("picked_up", "in_transit", "delivered"):
    call("volunteer", path + "/status", {"status": status}, "PATCH")
call("ngo", path + "/confirm", dict(received_quantity=4, unit="kg"))
assert c.get("lab/qr/" + str(task["id"]), headers=keys["ngo"]).content.startswith(
    b"\x89PNG"
)
assert any(
    x["id"] == r and x["status"] == "completed" for x in call("ngo", "donations/my")
)
call("admin", "lab/simulate", dict(temperature=7, humidity=60, kg=5))
assert call("admin", "lab/readings")[0]["source"] == "Simulator"
print("PASS")
