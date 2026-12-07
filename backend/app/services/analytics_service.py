"""
Analytics & Food Impact Service — Part 4.
All metrics are computed strictly from real PostgreSQL / SQLAlchemy records.
"""
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.models import (
    DeliveryStatus,
    DeliveryTask,
    DonationRequest,
    DonationStatus,
    DonorProfile,
    FoodItem,
    FoodStatus,
    OrganizationProfile,
    PickupSchedule,
    SurplusFood,
    User,
    UserRole,
    VerificationStatus,
)


def resolve_date_range(
    period: str = "all",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Tuple[Optional[datetime], Optional[datetime]]:
    """Resolve a period filter ('daily'|'weekly'|'monthly'|'yearly'|'custom'|'all') to UTC datetimes."""
    now = datetime.now(timezone.utc)
    if period == "daily":
        return now - timedelta(days=1), now
    if period == "weekly":
        return now - timedelta(days=7), now
    if period == "monthly":
        return now - timedelta(days=30), now
    if period == "yearly":
        return now - timedelta(days=365), now
    if period == "custom":
        s_dt = None
        e_dt = None
        if start_date:
            s_dt = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
            if s_dt.tzinfo is None:
                s_dt = s_dt.replace(tzinfo=timezone.utc)
        if end_date:
            e_dt = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
            if e_dt.tzinfo is None:
                e_dt = e_dt.replace(tzinfo=timezone.utc)
            # Include entire end day if only YYYY-MM-DD was provided
            if len(end_date.strip()) == 10:
                e_dt = e_dt + timedelta(hours=23, minutes=59, seconds=59)
        return s_dt, e_dt
    return None, None


def _in_range(dt: Optional[datetime], start_dt: Optional[datetime], end_dt: Optional[datetime]) -> bool:
    if dt is None:
        return True
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    if start_dt and dt < start_dt:
        return False
    if end_dt and dt > end_dt:
        return False
    return True


def _bucket_label(dt: datetime, period: str) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    if period in ("daily", "weekly"):
        return dt.strftime("%Y-%m-%d")
    return dt.strftime("%Y-%m")


def get_admin_analytics(
    db: Session,
    period: str = "all",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Compute comprehensive platform analytics from real database records."""
    start_dt, end_dt = resolve_date_range(period, start_date, end_date)

    users = db.query(User).all()
    org_profiles = db.query(OrganizationProfile).all()
    donor_profiles = db.query(DonorProfile).all()
    food_items = [f for f in db.query(FoodItem).all() if _in_range(f.created_at, start_dt, end_dt)]
    surplus_items = [s for s in db.query(SurplusFood).all() if _in_range(s.created_at, start_dt, end_dt)]
    donation_reqs = [d for d in db.query(DonationRequest).all() if _in_range(d.created_at, start_dt, end_dt)]
    delivery_tasks = [t for t in db.query(DeliveryTask).all() if _in_range(t.created_at, start_dt, end_dt)]
    schedules_by_id = {s.id: s for s in db.query(PickupSchedule).all()}
    reqs_by_id = {r.id: r for r in db.query(DonationRequest).all()}
    surplus_by_id = {s.id: s for s in db.query(SurplusFood).all()}
    food_by_id = {f.id: f for f in db.query(FoodItem).all()}

    verified_ngos = sum(1 for o in org_profiles if o.verification_status == VerificationStatus.verified)
    food_providers = sum(1 for u in users if u.role == UserRole.food_provider)
    volunteers = sum(1 for u in users if u.role == UserRole.volunteer)

    available_surplus_qty = round(
        sum(float(s.surplus_quantity or 0) for s in surplus_items if s.is_active), 2
    )
    completed_donations = sum(
        1 for d in donation_reqs if d.status in (DonationStatus.approved, DonationStatus.completed)
    )
    pending_requests = sum(1 for d in donation_reqs if d.status == DonationStatus.pending)
    completed_deliveries = sum(1 for t in delivery_tasks if t.status == DeliveryStatus.delivered)
    expired_items = [f for f in food_items if f.status == FoodStatus.expired]
    expired_food_count = len(expired_items)
    expired_food_qty = round(sum(float(f.quantity or 0) for f in expired_items), 2)

    # Trends (donation & distribution)
    trend_map: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"period": "", "donated_qty": 0.0, "distributed_qty": 0.0, "requests_count": 0, "deliveries_count": 0}
    )
    for d in donation_reqs:
        lbl = _bucket_label(d.created_at, period)
        trend_map[lbl]["period"] = lbl
        trend_map[lbl]["requests_count"] += 1
        if d.status in (DonationStatus.approved, DonationStatus.completed):
            trend_map[lbl]["donated_qty"] += float(d.requested_quantity or 0)

    for t in delivery_tasks:
        if t.status == DeliveryStatus.delivered:
            dt = t.delivered_at or t.created_at
            lbl = _bucket_label(dt, period)
            trend_map[lbl]["period"] = lbl
            trend_map[lbl]["deliveries_count"] += 1
            sched = schedules_by_id.get(t.pickup_schedule_id)
            if sched:
                dr = reqs_by_id.get(sched.donation_request_id)
                if dr:
                    trend_map[lbl]["distributed_qty"] += float(dr.requested_quantity or 0)

    trends = [
        {
            "period": k,
            "donated_qty": round(v["donated_qty"], 2),
            "distributed_qty": round(v["distributed_qty"], 2),
            "requests_count": v["requests_count"],
            "deliveries_count": v["deliveries_count"],
        }
        for k, v in sorted(trend_map.items())
    ]

    # Category distribution
    cat_map: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"category": "", "count": 0, "quantity": 0.0})
    for f in food_items:
        cat = f.category.value if hasattr(f.category, "value") else str(f.category)
        cat_map[cat]["category"] = cat
        cat_map[cat]["count"] += 1
        cat_map[cat]["quantity"] += float(f.quantity or 0)
    category_distribution = [
        {"category": k, "count": v["count"], "quantity": round(v["quantity"], 2)}
        for k, v in sorted(cat_map.items(), key=lambda item: item[1]["quantity"], reverse=True)
    ]

    # NGO performance
    org_by_user = {o.user_id: o for o in org_profiles}
    ngo_perf_map: Dict[int, Dict[str, Any]] = {}
    for u in users:
        if u.role == UserRole.ngo:
            org = org_by_user.get(u.id)
            ngo_perf_map[u.id] = {
                "ngo_id": u.id,
                "org_name": org.org_name if org else u.full_name,
                "verification_status": org.verification_status.value if org else "pending",
                "total_requests": 0,
                "approved_requests": 0,
                "completed_requests": 0,
                "total_quantity": 0.0,
            }
    for d in donation_reqs:
        if d.requester_id in ngo_perf_map:
            entry = ngo_perf_map[d.requester_id]
            entry["total_requests"] += 1
            if d.status in (DonationStatus.approved, DonationStatus.completed):
                entry["approved_requests"] += 1
                entry["total_quantity"] = round(entry["total_quantity"] + float(d.requested_quantity or 0), 2)
            if d.status == DonationStatus.completed:
                entry["completed_requests"] += 1

    # Provider performance
    donor_by_user = {dp.user_id: dp for dp in donor_profiles}
    prov_perf_map: Dict[int, Dict[str, Any]] = {}
    for u in users:
        if u.role == UserRole.food_provider:
            dp = donor_by_user.get(u.id)
            prov_perf_map[u.id] = {
                "provider_id": u.id,
                "business_name": dp.business_name if dp else u.full_name,
                "total_listings": 0,
                "total_food_quantity": 0.0,
                "surplus_listings": 0,
                "completed_donations": 0,
            }
    for f in food_items:
        if f.provider_id in prov_perf_map:
            prov_perf_map[f.provider_id]["total_listings"] += 1
            prov_perf_map[f.provider_id]["total_food_quantity"] = round(
                prov_perf_map[f.provider_id]["total_food_quantity"] + float(f.quantity or 0), 2
            )
    for s in surplus_items:
        fi = food_by_id.get(s.food_item_id)
        if fi and fi.provider_id in prov_perf_map:
            prov_perf_map[fi.provider_id]["surplus_listings"] += 1
    for d in donation_reqs:
        if d.status in (DonationStatus.approved, DonationStatus.completed):
            sf = surplus_by_id.get(d.surplus_food_id)
            fi = food_by_id.get(sf.food_item_id) if sf else None
            if fi and fi.provider_id in prov_perf_map:
                prov_perf_map[fi.provider_id]["completed_donations"] += 1

    # Volunteer performance
    vol_perf_map: Dict[int, Dict[str, Any]] = {}
    for u in users:
        if u.role == UserRole.volunteer:
            vol_perf_map[u.id] = {
                "volunteer_id": u.id,
                "full_name": u.full_name,
                "assigned_tasks": 0,
                "completed_tasks": 0,
                "completion_rate_pct": 0.0,
            }
    for t in delivery_tasks:
        if t.volunteer_id and t.volunteer_id in vol_perf_map:
            vol_perf_map[t.volunteer_id]["assigned_tasks"] += 1
            if t.status == DeliveryStatus.delivered:
                vol_perf_map[t.volunteer_id]["completed_tasks"] += 1
    for v in vol_perf_map.values():
        if v["assigned_tasks"] > 0:
            v["completion_rate_pct"] = round((v["completed_tasks"] / v["assigned_tasks"]) * 100.0, 1)

    return {
        "period": period,
        "summary": {
            "total_users": len(users),
            "verified_ngos": verified_ngos,
            "food_providers": food_providers,
            "volunteers": volunteers,
            "total_food_listings": len(food_items),
            "available_surplus_food": available_surplus_qty,
            "completed_donations": completed_donations,
            "pending_requests": pending_requests,
            "completed_deliveries": completed_deliveries,
            "expired_food_count": expired_food_count,
            "expired_food_quantity": expired_food_qty,
        },
        "trends": trends,
        "category_distribution": category_distribution,
        "ngo_performance": sorted(ngo_perf_map.values(), key=lambda x: x["total_quantity"], reverse=True),
        "provider_performance": sorted(prov_perf_map.values(), key=lambda x: x["total_food_quantity"], reverse=True),
        "volunteer_performance": sorted(vol_perf_map.values(), key=lambda x: x["completed_tasks"], reverse=True),
    }


def get_food_impact(
    db: Session,
    period: str = "all",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Calculate Food Impact & Social Contribution strictly from database records.
    Does not fabricate beneficiary headcounts, meals served, or carbon savings.
    """
    start_dt, end_dt = resolve_date_range(period, start_date, end_date)
    all_reqs = [d for d in db.query(DonationRequest).all() if _in_range(d.created_at, start_dt, end_dt)]
    all_tasks = [t for t in db.query(DeliveryTask).all() if _in_range(t.created_at, start_dt, end_dt)]
    schedules_by_id = {s.id: s for s in db.query(PickupSchedule).all()}
    surplus_by_id = {s.id: s for s in db.query(SurplusFood).all()}
    food_by_id = {f.id: f for f in db.query(FoodItem).all()}

    # Role-based scoping when requested by Provider or NGO
    if user and user.role == UserRole.food_provider:
        all_reqs = [
            r for r in all_reqs
            if (sf := surplus_by_id.get(r.surplus_food_id))
            and (fi := food_by_id.get(sf.food_item_id))
            and fi.provider_id == user.id
        ]
    elif user and user.role == UserRole.ngo:
        all_reqs = [r for r in all_reqs if r.requester_id == user.id]

    req_ids = {r.id for r in all_reqs}
    completed_reqs = [r for r in all_reqs if r.status == DonationStatus.completed]
    approved_or_completed = [r for r in all_reqs if r.status in (DonationStatus.approved, DonationStatus.completed)]

    delivered_tasks = []
    for t in all_tasks:
        if t.status == DeliveryStatus.delivered:
            sched = schedules_by_id.get(t.pickup_schedule_id)
            if sched and (user is None or user.role == UserRole.admin or sched.donation_request_id in req_ids):
                delivered_tasks.append((t, sched))

    total_donated_qty = round(sum(float(r.requested_quantity or 0) for r in approved_or_completed), 2)
    donated_units_map: Dict[str, float] = defaultdict(float)
    for r in approved_or_completed:
        u = (r.unit or "units").strip()
        donated_units_map[u] += float(r.requested_quantity or 0)

    reqs_by_id = {r.id: r for r in db.query(DonationRequest).all()}
    total_distributed_qty = round(
        sum(
            float(reqs_by_id[sched.donation_request_id].requested_quantity or 0)
            for _, sched in delivered_tasks
            if sched.donation_request_id in reqs_by_id
        ),
        2,
    )
    distributed_units_map: Dict[str, float] = defaultdict(float)
    for _, sched in delivered_tasks:
        dr = reqs_by_id.get(sched.donation_request_id)
        if dr:
            u = (dr.unit or "units").strip()
            distributed_units_map[u] += float(dr.requested_quantity or 0)

    ngos_supported = len({r.requester_id for r in approved_or_completed})

    # Category impact
    cat_map: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"category": "", "donations": 0, "quantity": 0.0, "units": defaultdict(float)}
    )
    for r in approved_or_completed:
        sf = surplus_by_id.get(r.surplus_food_id)
        fi = food_by_id.get(sf.food_item_id) if sf else None
        cat = fi.category.value if (fi and hasattr(fi.category, "value")) else "Other"
        u = (r.unit or "units").strip()
        qty = float(r.requested_quantity or 0)
        cat_map[cat]["category"] = cat
        cat_map[cat]["donations"] += 1
        cat_map[cat]["quantity"] += qty
        cat_map[cat]["units"][u] += qty

    # Monthly impact
    monthly_map: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {
            "month": "",
            "donated_quantity": 0.0,
            "distributed_quantity": 0.0,
            "completed_donations": 0,
            "donated_by_unit": defaultdict(float),
            "distributed_by_unit": defaultdict(float),
        }
    )
    all_units = set(donated_units_map.keys()) | set(distributed_units_map.keys())
    for r in approved_or_completed:
        m = _bucket_label(r.created_at, "monthly")
        u = (r.unit or "units").strip()
        qty = float(r.requested_quantity or 0)
        all_units.add(u)
        monthly_map[m]["month"] = m
        monthly_map[m]["donated_quantity"] += qty
        monthly_map[m]["donated_by_unit"][u] += qty
        if r.status == DonationStatus.completed:
            monthly_map[m]["completed_donations"] += 1
    for t, sched in delivered_tasks:
        m = _bucket_label(t.delivered_at or t.created_at, "monthly")
        monthly_map[m]["month"] = m
        dr = reqs_by_id.get(sched.donation_request_id)
        if dr:
            u = (dr.unit or "units").strip()
            qty = float(dr.requested_quantity or 0)
            all_units.add(u)
            monthly_map[m]["distributed_quantity"] += qty
            monthly_map[m]["distributed_by_unit"][u] += qty

    return {
        "period": period,
        "units": sorted(all_units),
        "total_food_donated_quantity": total_donated_qty,
        "total_food_distributed_quantity": total_distributed_qty,
        "donated_by_unit": [
            {"unit": u, "quantity": round(q, 2)} for u, q in sorted(donated_units_map.items())
        ],
        "distributed_by_unit": [
            {"unit": u, "quantity": round(q, 2)} for u, q in sorted(distributed_units_map.items())
        ],
        "completed_donations": len(completed_reqs),
        "ngos_supported": ngos_supported,
        "completed_deliveries": len(delivered_tasks),
        "people_served": None,
        "people_served_note": (
            "Beneficiary headcount is not recorded in the current database schema; "
            "impact figures reflect verified database quantities and completed deliveries only."
        ),
        "category_distribution": [
            {
                "category": k,
                "donations": v["donations"],
                "quantity": round(v["quantity"], 2),
                "by_unit": [
                    {"unit": u, "quantity": round(q, 2)} for u, q in sorted(v["units"].items())
                ],
            }
            for k, v in sorted(cat_map.items(), key=lambda x: x[1]["donations"], reverse=True)
        ],
        "monthly_impact": [
            {
                "month": k,
                "donated_quantity": round(v["donated_quantity"], 2),
                "distributed_quantity": round(v["distributed_quantity"], 2),
                "donated_by_unit": {
                    u: round(q, 2) for u, q in sorted(v["donated_by_unit"].items())
                },
                "distributed_by_unit": {
                    u: round(q, 2) for u, q in sorted(v["distributed_by_unit"].items())
                },
                "completed_donations": v["completed_donations"],
            }
            for k, v in sorted(monthly_map.items())
        ],
    }


def get_map_data(db: Session) -> Dict[str, Any]:
    """Return real geolocated providers, NGOs, active surplus listings, and delivery stops."""
    providers = []
    for dp in db.query(DonorProfile).all():
        if dp.latitude is not None and dp.longitude is not None:
            providers.append({
                "id": dp.id,
                "user_id": dp.user_id,
                "name": dp.business_name,
                "city": dp.city,
                "address": dp.address,
                "latitude": float(dp.latitude),
                "longitude": float(dp.longitude),
                "verification_status": dp.verification_status.value,
            })

    ngos = []
    for op in db.query(OrganizationProfile).all():
        if op.latitude is not None and op.longitude is not None:
            ngos.append({
                "id": op.id,
                "user_id": op.user_id,
                "name": op.org_name,
                "city": op.city,
                "address": op.address,
                "capacity": op.daily_capacity_meals,
                "latitude": float(op.latitude),
                "longitude": float(op.longitude),
                "verification_status": op.verification_status.value,
            })

    surplus_markers = []
    for sf in db.query(SurplusFood).filter(SurplusFood.is_active == True).all():
        fi = sf.food_item
        if not fi:
            continue
        lat = fi.pickup_latitude
        lon = fi.pickup_longitude
        if lat is None or lon is None:
            dp = db.query(DonorProfile).filter(DonorProfile.user_id == fi.provider_id).first()
            if dp:
                lat, lon = dp.latitude, dp.longitude
        if lat is not None and lon is not None:
            surplus_markers.append({
                "surplus_id": sf.id,
                "food_name": fi.name,
                "category": fi.category.value if hasattr(fi.category, "value") else str(fi.category),
                "quantity": float(sf.surplus_quantity),
                "unit": sf.unit,
                "pickup_location": fi.pickup_location,
                "expiry_datetime": fi.expiry_datetime.isoformat() if fi.expiry_datetime else None,
                "latitude": float(lat),
                "longitude": float(lon),
            })

    return {
        "providers": providers,
        "ngos": ngos,
        "surplus_listings": surplus_markers,
    }
