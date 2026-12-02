"""
Intelligent Food Matching Algorithm — FYP Research Component.

Weighted multi-factor algorithm to recommend the most suitable verified NGO
for an available surplus food listing.

Algorithm Design
================
Four scoring components, each normalized to [0, 100]:

1. Distance Compatibility (default weight: 30%)
   - Uses Haversine formula to compute km between food pickup and NGO location.
   - Score = max(0, 100 - (distance_km / max_distance_km) * 100)
   - If coordinates are unavailable for either party, distance score = 0
     and a clear note is added to matching_reasons.
   - max_distance_km is configurable (default 50 km).

2. Expiry Urgency (default weight: 30%)
   - Hours remaining until food expires, clamped to [0, urgency_window_hours].
   - Score = (1 - hours_remaining / urgency_window_hours) * 100
   - 100 = expires within the hour; 0 = still fresh at urgency window boundary.
   - urgency_window_hours is configurable (default 72 h).

3. Quantity Compatibility (default weight: 25%)
   - Compares surplus quantity with NGO daily capacity.
   - If capacity is unknown, score = 50 (neutral default).
   - Score = max(0, 100 - |surplus_qty_meals - ngo_capacity| / ngo_capacity * 100)

4. Food Category Preference (default weight: 15%)
   - 100 if the food category matches any of the NGO's saved preferences.
   - 0 if no preferences are saved (treats as no preference — neutral score 50).

Total Score = sum(weight_i * component_i)  for i in {distance, urgency, quantity, preference}

Baseline Comparator (for FYP evaluation)
-----------------------------------------
nearest_ngo_match() returns NGOs ranked by Haversine distance only,
with no consideration of urgency, quantity, or preference.
This allows a direct comparison with the weighted algorithm.

Assumptions
-----------
- Coordinates are WGS-84 decimal degrees.
- 1 meal ≈ 0.35 kg (approximate; used only for quantity compatibility).
- Food safety certification is NOT claimed; the platform only assists logistics.
- Weights are configurable per request for FYP sensitivity analysis.
"""
import math
from datetime import datetime, timezone
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.models import (
    FoodCategory, FoodStatus, NgoPreference, OrganizationProfile,
    SurplusFood, User, UserRole, VerificationStatus,
)
from app.schemas.schemas import MatchingResult, MatchingResponse
from app.services.expiry_service import compute_food_status

# Default algorithm weights (must sum to 1.0)
DEFAULT_WEIGHTS: Dict[str, float] = {
    "distance": 0.30,
    "urgency": 0.30,
    "quantity": 0.25,
    "preference": 0.15,
}

# Configurable constants
MAX_DISTANCE_KM: float = 50.0
URGENCY_WINDOW_HOURS: float = 72.0
KG_PER_MEAL: float = 0.35  # approximate conversion for quantity compatibility


# ---------------------------------------------------------------------------
# Haversine distance
# ---------------------------------------------------------------------------

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance in kilometres between two WGS-84 coordinates."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


# ---------------------------------------------------------------------------
# Individual scoring components (each returns float in [0, 100])
# ---------------------------------------------------------------------------

def score_distance(
    food_lat: Optional[float],
    food_lon: Optional[float],
    ngo_lat: Optional[float],
    ngo_lon: Optional[float],
    max_km: float = MAX_DISTANCE_KM,
) -> tuple[float, Optional[float], str]:
    """
    Returns (score, distance_km_or_None, note).
    If coordinates are unavailable, score = 0 and note explains why.
    """
    if None in (food_lat, food_lon, ngo_lat, ngo_lon):
        return 0.0, None, "Distance score unavailable — coordinates not provided for food pickup or NGO location."
    dist = haversine_km(food_lat, food_lon, ngo_lat, ngo_lon)
    if dist > max_km:
        return 0.0, round(dist, 2), f"NGO is {dist:.1f} km away, exceeding the {max_km} km radius."
    score = max(0.0, 100.0 - (dist / max_km) * 100.0)
    return round(score, 2), round(dist, 2), f"Distance: {dist:.1f} km (score: {score:.0f}/100)."


def score_urgency(
    expiry_dt: datetime,
    urgency_window_hours: float = URGENCY_WINDOW_HOURS,
) -> tuple[float, str]:
    """Higher score = more urgent (food expires sooner)."""
    now = datetime.now(timezone.utc)
    if expiry_dt.tzinfo is None:
        expiry_dt = expiry_dt.replace(tzinfo=timezone.utc)
    hours_remaining = max(0.0, (expiry_dt - now).total_seconds() / 3600)
    if hours_remaining <= 0:
        return 100.0, "Food has already expired — should be excluded before scoring."
    clamped = min(hours_remaining, urgency_window_hours)
    score = round((1.0 - clamped / urgency_window_hours) * 100.0, 2)
    return score, f"Expires in {hours_remaining:.1f} h (urgency score: {score:.0f}/100)."


def score_quantity(
    surplus_qty_kg: float,
    ngo_capacity_meals: Optional[int],
    kg_per_meal: float = KG_PER_MEAL,
) -> tuple[float, str]:
    """Compare surplus weight with NGO capacity (approximate meal conversion)."""
    if ngo_capacity_meals is None or ngo_capacity_meals <= 0:
        return 50.0, "NGO capacity unknown — neutral quantity score (50/100)."
    capacity_kg = ngo_capacity_meals * kg_per_meal
    diff_ratio = abs(float(surplus_qty_kg) - capacity_kg) / capacity_kg
    score = round(max(0.0, 100.0 - diff_ratio * 100.0), 2)
    return score, (
        f"Surplus {surplus_qty_kg:.1f} kg vs NGO capacity ~{capacity_kg:.0f} kg/day "
        f"(quantity score: {score:.0f}/100)."
    )


def score_preference(
    food_category: str,
    ngo_preferences: List[str],
) -> tuple[float, str]:
    """100 if category matches a preference, 50 if no preferences saved, 0 if no match."""
    if not ngo_preferences:
        return 50.0, "NGO has not saved food category preferences — neutral score (50/100)."
    if food_category in ngo_preferences:
        return 100.0, f"Food category '{food_category}' matches NGO preference."
    return 0.0, f"Food category '{food_category}' does not match NGO saved preferences."


# ---------------------------------------------------------------------------
# Main weighted matching function
# ---------------------------------------------------------------------------

def run_weighted_matching(
    surplus_id: int,
    db: Session,
    weights: Optional[Dict[str, float]] = None,
    max_km: float = MAX_DISTANCE_KM,
    urgency_window_hours: float = URGENCY_WINDOW_HOURS,
) -> MatchingResponse:
    """
    Run the weighted FYP matching algorithm.

    Parameters
    ----------
    surplus_id      : ID of the SurplusFood listing to match.
    db              : SQLAlchemy session.
    weights         : Optional dict overriding DEFAULT_WEIGHTS.
                      Must contain keys: distance, urgency, quantity, preference.
                      Values must be floats summing to 1.0 (tolerance ±0.01).
    max_km          : Maximum search radius in km.
    urgency_window_hours : Time horizon for urgency scoring.

    Returns
    -------
    MatchingResponse with ranked list of NGOs and per-component scores.
    """
    # Validate / apply weights
    w = dict(DEFAULT_WEIGHTS)
    if weights:
        for key in ("distance", "urgency", "quantity", "preference"):
            if key not in weights:
                raise ValueError(f"Missing weight key: '{key}'")
        total = sum(weights.values())
        if abs(total - 1.0) > 0.01:
            raise ValueError(f"Weights must sum to 1.0 (got {total:.3f}).")
        w = weights

    # Load surplus food
    surplus = db.query(SurplusFood).filter(
        SurplusFood.id == surplus_id,
        SurplusFood.is_active == True,
    ).first()
    if not surplus:
        raise ValueError(f"Surplus food listing {surplus_id} not found or inactive.")

    food = surplus.food_item
    if not food:
        raise ValueError("Associated food item not found.")
    if food.status == FoodStatus.expired or compute_food_status(food) == FoodStatus.expired:
        raise ValueError("Cannot match against expired food.")

    food_lat = float(food.pickup_latitude) if food.pickup_latitude else None
    food_lon = float(food.pickup_longitude) if food.pickup_longitude else None
    surplus_qty_kg = float(surplus.surplus_quantity)

    # Fetch all verified NGO org profiles
    verified_orgs = (
        db.query(OrganizationProfile)
        .filter(OrganizationProfile.verification_status == VerificationStatus.verified)
        .all()
    )

    results: List[MatchingResult] = []

    for org in verified_orgs:
        ngo_lat = float(org.latitude) if org.latitude else None
        ngo_lon = float(org.longitude) if org.longitude else None
        pref_cats = [p.preferred_category.value for p in org.preferences]

        reasons: List[str] = []

        # 1. Distance
        d_score, dist_km, d_note = score_distance(food_lat, food_lon, ngo_lat, ngo_lon, max_km)
        reasons.append(d_note)

        # 2. Urgency
        u_score, u_note = score_urgency(food.expiry_datetime, urgency_window_hours)
        reasons.append(u_note)

        # 3. Quantity
        q_score, q_note = score_quantity(surplus_qty_kg, org.daily_capacity_meals)
        reasons.append(q_note)

        # 4. Preference
        p_score, p_note = score_preference(food.category.value, pref_cats)
        reasons.append(p_note)

        total = round(
            w["distance"] * d_score
            + w["urgency"] * u_score
            + w["quantity"] * q_score
            + w["preference"] * p_score,
            2,
        )

        results.append(
            MatchingResult(
                ngo_user_id=org.user_id,
                org_id=org.id,
                org_name=org.org_name,
                total_score=total,
                distance_score=d_score,
                urgency_score=u_score,
                quantity_score=q_score,
                preference_score=p_score,
                distance_km=dist_km,
                distance_note="Coordinates available." if dist_km is not None else "Coordinates unavailable.",
                matching_reasons=reasons,
            )
        )

    # Sort descending by total score
    results.sort(key=lambda r: r.total_score, reverse=True)

    return MatchingResponse(
        surplus_food_id=surplus_id,
        food_name=food.name,
        matches=results,
        algorithm_weights=w,
        generated_at=datetime.now(timezone.utc),
    )


# ---------------------------------------------------------------------------
# Baseline comparator: nearest NGO (Haversine distance only)
# ---------------------------------------------------------------------------

def nearest_ngo_match(
    surplus_id: int,
    db: Session,
    max_km: float = MAX_DISTANCE_KM,
) -> MatchingResponse:
    """
    Baseline method: rank verified NGOs by Haversine distance only.
    Used for FYP comparison with the weighted algorithm.
    """
    surplus = db.query(SurplusFood).filter(SurplusFood.id == surplus_id, SurplusFood.is_active == True).first()
    if not surplus:
        raise ValueError(f"Surplus food {surplus_id} not found.")
    food = surplus.food_item
    if not food:
        raise ValueError("Associated food item not found.")
    if food.status == FoodStatus.expired or compute_food_status(food) == FoodStatus.expired:
        raise ValueError("Cannot match against expired food.")
    food_lat = float(food.pickup_latitude) if food.pickup_latitude else None
    food_lon = float(food.pickup_longitude) if food.pickup_longitude else None

    orgs = db.query(OrganizationProfile).filter(
        OrganizationProfile.verification_status == VerificationStatus.verified
    ).all()

    results = []
    for org in orgs:
        ngo_lat = float(org.latitude) if org.latitude else None
        ngo_lon = float(org.longitude) if org.longitude else None
        d_score, dist_km, d_note = score_distance(food_lat, food_lon, ngo_lat, ngo_lon, max_km)
        results.append(
            MatchingResult(
                ngo_user_id=org.user_id,
                org_id=org.id,
                org_name=org.org_name,
                total_score=d_score,
                distance_score=d_score,
                urgency_score=0.0,
                quantity_score=0.0,
                preference_score=0.0,
                distance_km=dist_km,
                distance_note=d_note,
                matching_reasons=[d_note, "Baseline method: distance only."],
            )
        )
    results.sort(key=lambda r: r.total_score, reverse=True)
    return MatchingResponse(
        surplus_food_id=surplus_id,
        food_name=food.name,
        matches=results,
        algorithm_weights={"distance": 1.0, "urgency": 0.0, "quantity": 0.0, "preference": 0.0},
        generated_at=datetime.now(timezone.utc),
    )


# ---------------------------------------------------------------------------
# Research Comparison: Baseline (Nearest NGO) vs Proposed (Weighted)
# ---------------------------------------------------------------------------

def compare_matching_algorithms(db: Session, max_km: float = MAX_DISTANCE_KM) -> dict:
    """
    Compare Baseline (Nearest Eligible NGO) vs Proposed (Weighted Multi-Factor)
    across active, non-expired surplus listings in the database.
    """
    from app.models.models import DonationRequest, DonationStatus

    active_surplus = db.query(SurplusFood).filter(SurplusFood.is_active == True).all()
    eligible = []
    for sf in active_surplus:
        fi = sf.food_item
        if not fi:
            continue
        if fi.status == FoodStatus.expired or compute_food_status(fi) == FoodStatus.expired:
            continue
        eligible.append(sf)

    all_reqs = db.query(DonationRequest).all()
    successful_reqs = sum(
        1 for r in all_reqs if r.status in (DonationStatus.approved, DonationStatus.completed)
    )
    actual_donation_rate = round((successful_reqs / len(all_reqs)) * 100.0, 2) if all_reqs else 0.0

    orgs_by_id = {
        o.id: o
        for o in db.query(OrganizationProfile).filter(
            OrganizationProfile.verification_status == VerificationStatus.verified
        ).all()
    }

    baseline_stats = {"successes": 0, "distances": [], "qty_scores": [], "urgency_scores": []}
    weighted_stats = {"successes": 0, "distances": [], "qty_scores": [], "urgency_scores": []}
    per_listing = []

    for sf in eligible:
        fi = sf.food_item
        b_res = nearest_ngo_match(sf.id, db, max_km=max_km)
        w_res = run_weighted_matching(sf.id, db, max_km=max_km)

        b_top = b_res.matches[0] if b_res.matches else None
        w_top = w_res.matches[0] if w_res.matches else None

        if b_top and b_top.total_score > 0:
            baseline_stats["successes"] += 1
        if w_top and w_top.total_score > 0:
            weighted_stats["successes"] += 1

        # Compute comparable quantity & urgency scores for baseline top pick
        u_score_val, _ = score_urgency(fi.expiry_datetime)
        if b_top:
            if b_top.distance_km is not None:
                baseline_stats["distances"].append(b_top.distance_km)
            b_org = orgs_by_id.get(b_top.org_id)
            bq_score, _ = score_quantity(float(sf.surplus_quantity), b_org.daily_capacity_meals if b_org else None)
            baseline_stats["qty_scores"].append(bq_score)
            baseline_stats["urgency_scores"].append(u_score_val)

        if w_top:
            if w_top.distance_km is not None:
                weighted_stats["distances"].append(w_top.distance_km)
            weighted_stats["qty_scores"].append(w_top.quantity_score)
            weighted_stats["urgency_scores"].append(w_top.urgency_score)

        per_listing.append({
            "surplus_id": sf.id,
            "food_name": fi.name,
            "category": fi.category.value if hasattr(fi.category, "value") else str(fi.category),
            "baseline_top_ngo": b_top.org_name if b_top else None,
            "baseline_score": b_top.total_score if b_top else 0.0,
            "baseline_distance_km": b_top.distance_km if b_top else None,
            "weighted_top_ngo": w_top.org_name if w_top else None,
            "weighted_score": w_top.total_score if w_top else 0.0,
            "weighted_distance_km": w_top.distance_km if w_top else None,
        })

    n = len(eligible)
    def _avg(lst):
        return round(sum(lst) / len(lst), 2) if lst else None

    return {
        "scenarios_evaluated": n,
        "verified_ngos_count": len(orgs_by_id),
        "weights": DEFAULT_WEIGHTS,
        "is_ml_model": False,
        "methodology_note": (
            "Rule-based multi-criteria weighted scoring (Distance 30%, Expiry Urgency 30%, "
            "Quantity Compatibility 25%, NGO Preference 15%) compared against Haversine nearest-NGO baseline."
        ),
        "baseline": {
            "name": "Baseline (Nearest Eligible NGO)",
            "matching_success_rate_pct": round((baseline_stats["successes"] / n) * 100.0, 2) if n else 0.0,
            "avg_distance_km": _avg(baseline_stats["distances"]),
            "avg_quantity_compatibility_pct": _avg(baseline_stats["qty_scores"]),
            "avg_urgency_suitability_pct": _avg(baseline_stats["urgency_scores"]),
            "successful_donation_rate_pct": actual_donation_rate,
        },
        "proposed": {
            "name": "Proposed (Weighted Multi-Factor)",
            "matching_success_rate_pct": round((weighted_stats["successes"] / n) * 100.0, 2) if n else 0.0,
            "avg_distance_km": _avg(weighted_stats["distances"]),
            "avg_quantity_compatibility_pct": _avg(weighted_stats["qty_scores"]),
            "avg_urgency_suitability_pct": _avg(weighted_stats["urgency_scores"]),
            "successful_donation_rate_pct": actual_donation_rate,
        },
        "per_listing_comparison": per_listing,
    }
