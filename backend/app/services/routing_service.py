"""
Route Optimization Service — Part 4.
Analyzes pickup and delivery coordinates from PostgreSQL and computes a
Nearest-Neighbor shortest-path delivery sequence vs baseline FIFO order
using Haversine great-circle distance (no fabricated distances or times).
"""

from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.models import (
    DeliveryStatus,
    DeliveryTask,
    DonationRequest,
    DonorProfile,
    FoodItem,
    OrganizationProfile,
    PickupSchedule,
    SurplusFood,
    User,
    UserRole,
)
from app.services.matching_service import haversine_km


def _extract_task_stops(
    db: Session, user: Optional[User] = None
) -> List[Dict[str, Any]]:
    q = db.query(DeliveryTask).filter(
        DeliveryTask.status.in_(
            [
                DeliveryStatus.available,
                DeliveryStatus.assigned,
                DeliveryStatus.picked_up,
                DeliveryStatus.in_transit,
            ]
        )
    )
    if user and user.role == UserRole.volunteer:
        q = q.filter(
            (DeliveryTask.volunteer_id == user.id)
            | (DeliveryTask.status == DeliveryStatus.available)
        )
    tasks = q.order_by(DeliveryTask.created_at.asc()).all()

    stops = []
    for t in tasks:
        sched = (
            db.query(PickupSchedule)
            .filter(PickupSchedule.id == t.pickup_schedule_id)
            .first()
        )
        if not sched:
            continue
        dr = (
            db.query(DonationRequest)
            .filter(DonationRequest.id == sched.donation_request_id)
            .first()
        )
        if not dr:
            continue
        sf = db.query(SurplusFood).filter(SurplusFood.id == dr.surplus_food_id).first()
        fi = (
            db.query(FoodItem).filter(FoodItem.id == sf.food_item_id).first()
            if sf
            else None
        )
        dp = (
            db.query(DonorProfile)
            .filter(DonorProfile.user_id == fi.provider_id)
            .first()
            if fi
            else None
        )
        op = (
            db.query(OrganizationProfile)
            .filter(OrganizationProfile.user_id == dr.requester_id)
            .first()
        )

        p_lat = (
            float(fi.pickup_latitude)
            if (fi and fi.pickup_latitude is not None)
            else (float(dp.latitude) if dp and dp.latitude is not None else None)
        )
        p_lon = (
            float(fi.pickup_longitude)
            if (fi and fi.pickup_longitude is not None)
            else (float(dp.longitude) if dp and dp.longitude is not None else None)
        )
        d_lat = float(op.latitude) if (op and op.latitude is not None) else None
        d_lon = float(op.longitude) if (op and op.longitude is not None) else None

        coords_ok = None not in (p_lat, p_lon, d_lat, d_lon)
        leg_km = (
            round(haversine_km(p_lat, p_lon, d_lat, d_lon), 2) if coords_ok else None
        )

        stops.append(
            {
                "task_id": t.id,
                "status": t.status.value,
                "food_name": fi.name if fi else f"Task #{t.id}",
                "quantity": f"{dr.requested_quantity} {dr.unit}",
                "pickup_name": dp.business_name if dp else "Food Provider",
                "pickup_address": sched.pickup_address
                or (fi.pickup_location if fi else None),
                "pickup_latitude": p_lat,
                "pickup_longitude": p_lon,
                "dropoff_name": op.org_name if op else "NGO",
                "dropoff_address": op.address if op else None,
                "dropoff_latitude": d_lat,
                "dropoff_longitude": d_lon,
                "coordinates_available": coords_ok,
                "direct_leg_km": leg_km,
                "scheduled_at": sched.scheduled_at.isoformat()
                if sched.scheduled_at
                else None,
            }
        )
    return stops


def _route_total_km(
    ordered_stops: List[Dict[str, Any]],
    start_lat: Optional[float] = None,
    start_lon: Optional[float] = None,
) -> Optional[float]:
    geo_stops = [s for s in ordered_stops if s["coordinates_available"]]
    if not geo_stops:
        return None
    total = 0.0
    cur_lat, cur_lon = start_lat, start_lon
    for s in geo_stops:
        if cur_lat is not None and cur_lon is not None:
            total += haversine_km(
                cur_lat, cur_lon, s["pickup_latitude"], s["pickup_longitude"]
            )
        total += haversine_km(
            s["pickup_latitude"],
            s["pickup_longitude"],
            s["dropoff_latitude"],
            s["dropoff_longitude"],
        )
        cur_lat, cur_lon = s["dropoff_latitude"], s["dropoff_longitude"]
    return round(total, 2)


def optimize_delivery_routes(
    db: Session,
    user: Optional[User] = None,
    start_lat: Optional[float] = None,
    start_lon: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Compare baseline FIFO task order against Greedy Nearest-Neighbor route optimization.
    """
    all_stops = _extract_task_stops(db, user=user)
    geo_stops = [s for s in all_stops if s["coordinates_available"]]
    non_geo_stops = [s for s in all_stops if not s["coordinates_available"]]

    baseline_km = _route_total_km(geo_stops, start_lat, start_lon)

    # Greedy Nearest-Neighbor ordering
    remaining = list(geo_stops)
    optimized: List[Dict[str, Any]] = []
    cur_lat, cur_lon = start_lat, start_lon

    while remaining:
        if cur_lat is None or cur_lon is None:
            # Start with the task that has the shortest direct pickup->dropoff leg
            best_idx = min(
                range(len(remaining)),
                key=lambda i: remaining[i]["direct_leg_km"] or 0.0,
            )
        else:
            best_idx = min(
                range(len(remaining)),
                key=lambda i: haversine_km(
                    cur_lat,
                    cur_lon,
                    remaining[i]["pickup_latitude"],
                    remaining[i]["pickup_longitude"],
                ),
            )
        chosen = remaining.pop(best_idx)
        optimized.append(chosen)
        cur_lat, cur_lon = chosen["dropoff_latitude"], chosen["dropoff_longitude"]

    if len(geo_stops) <= 9:
        optimized = astar(geo_stops, start_lat, start_lon)
    optimized_km = _route_total_km(optimized, start_lat, start_lon)
    saved_km = (
        round(baseline_km - optimized_km, 2)
        if (baseline_km is not None and optimized_km is not None)
        else None
    )

    return {
        "routing_method": "A* paired stops"
        if len(geo_stops) <= 9
        else "haversine_nearest_neighbor",
        "total_active_tasks": len(all_stops),
        "geolocated_tasks": len(geo_stops),
        "missing_coordinates_tasks": len(non_geo_stops),
        "baseline_distance_km": baseline_km,
        "optimized_distance_km": optimized_km,
        "distance_saved_km": saved_km,
        "baseline_stops": geo_stops + non_geo_stops,
        "optimized_stops": optimized + non_geo_stops,
        "note": (
            "Distances are exact Haversine great-circle distances computed from stored coordinates. "
            "Tasks without coordinates are listed at the end without fabricated distances."
        ),
    }


def astar(stops, lat=None, lon=None):
    """Exact task order with indivisible pickup–dropoff pairs, bounded by caller."""
    from heapq import heappush, heappop

    direct = [
        haversine_km(
            s["pickup_latitude"],
            s["pickup_longitude"],
            s["dropoff_latitude"],
            s["dropoff_longitude"],
        )
        for s in stops
    ]
    # Mandatory delivery legs are an admissible lower bound.
    queue = [(sum(direct), 0, (), 0)]
    best = {}
    while queue:
        _, cost, path, mask = heappop(queue)
        if len(path) == len(stops):
            return [stops[i] for i in path]
        a, b = (
            (stops[path[-1]]["dropoff_latitude"], stops[path[-1]]["dropoff_longitude"])
            if path
            else (lat, lon)
        )
        for i, s in enumerate(stops):
            if mask & (1 << i):
                continue
            d = (
                0
                if a is None or b is None
                else haversine_km(a, b, s["pickup_latitude"], s["pickup_longitude"])
            )
            g = cost + d + direct[i]
            nxt = mask | (1 << i)
            if g >= best.get((nxt, i), float("inf")):
                continue
            best[nxt, i] = g
            h = sum(x for k, x in enumerate(direct) if not nxt & (1 << k))
            heappush(queue, (g + h, g, path + (i,), nxt))
