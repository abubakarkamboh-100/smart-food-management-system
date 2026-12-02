"""
Food Demand Prediction Service — Part 4 FYP Research Module.

Implements an honest, data-driven demand forecasting pipeline using historical
donation request records from PostgreSQL:
  - When sufficient historical daily observations (>= 10) exist, fits an
    Ordinary Least Squares (OLS) linear trend + day-of-week seasonal adjustment
    model and evaluates MAE & RMSE via holdout validation.
  - When historical data is insufficient (< 10 daily observations), falls back
    to a clearly labeled baseline moving-average forecast with no fabricated
    accuracy metrics.
"""
import math
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.models import DonationRequest, FoodItem, SurplusFood


def _ols_slope_intercept(xs: List[float], ys: List[float]) -> tuple[float, float]:
    n = len(xs)
    if n < 2:
        return 0.0, (ys[0] if ys else 0.0)
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    denom = sum((x - mean_x) ** 2 for x in xs)
    if denom == 0:
        return 0.0, mean_y
    slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / denom
    intercept = mean_y - slope * mean_x
    return slope, intercept


def prepare_demand_series(
    db: Session,
    ngo_user_id: Optional[int] = None,
    category: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """
    Data preparation pipeline: aggregate DonationRequest quantities by UTC date.
    Optionally filters by NGO user_id and/or FoodCategory value.
    """
    reqs = db.query(DonationRequest).order_by(DonationRequest.created_at.asc()).all()
    surplus_by_id = {s.id: s for s in db.query(SurplusFood).all()}
    food_by_id = {f.id: f for f in db.query(FoodItem).all()}

    daily_totals: Dict[str, float] = defaultdict(float)
    daily_counts: Dict[str, int] = defaultdict(int)

    for r in reqs:
        if ngo_user_id is not None and r.requester_id != ngo_user_id:
            continue
        sf = surplus_by_id.get(r.surplus_food_id)
        fi = food_by_id.get(sf.food_item_id) if sf else None
        if category and fi:
            cat_val = fi.category.value if hasattr(fi.category, "value") else str(fi.category)
            if cat_val.lower() != category.lower():
                continue
        elif category and not fi:
            continue

        dt = r.created_at
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        day_key = dt.strftime("%Y-%m-%d")
        daily_totals[day_key] += float(r.requested_quantity or 0)
        daily_counts[day_key] += 1

    if not daily_totals:
        return []

    sorted_days = sorted(daily_totals.keys())
    return [
        {
            "date": d,
            "day_of_week": datetime.strptime(d, "%Y-%m-%d").strftime("%a"),
            "actual_quantity": round(daily_totals[d], 2),
            "request_count": daily_counts[d],
        }
        for d in sorted_days
    ]


def forecast_food_demand(
    db: Session,
    ngo_user_id: Optional[int] = None,
    category: Optional[str] = None,
    horizon_days: int = 7,
) -> Dict[str, Any]:
    """
    Estimate future daily food demand from historical DonationRequest records.
    Separates OLS+seasonal statistical forecasting (>=10 days) from baseline
    moving average (<10 days) without fabricating metrics.
    """
    horizon_days = max(1, min(horizon_days, 30))
    history = prepare_demand_series(db, ngo_user_id=ngo_user_id, category=category)
    n_obs = len(history)
    today = datetime.now(timezone.utc).date()

    # Case 1: No historical data at all
    if n_obs == 0:
        return {
            "method": "baseline_no_history",
            "method_label": "Baseline (No Historical Data)",
            "is_ml_model": False,
            "data_sufficiency": "none",
            "historical_observations": 0,
            "horizon_days": horizon_days,
            "filters": {"ngo_user_id": ngo_user_id, "category": category},
            "metrics": {"mae": None, "rmse": None, "evaluation_split": None},
            "limitation_note": (
                "No historical donation request records match the selected filters. "
                "Predictions will become available once NGO donation requests are recorded."
            ),
            "history": [],
            "forecast": [],
        }

    # Case 2: Insufficient data (< 10 daily observations) -> Honest Baseline Moving Average
    if n_obs < 10:
        recent = [h["actual_quantity"] for h in history[-min(7, n_obs):]]
        avg_qty = round(sum(recent) / len(recent), 2)
        forecast = []
        for i in range(1, horizon_days + 1):
            f_date = today + timedelta(days=i)
            forecast.append({
                "date": f_date.strftime("%Y-%m-%d"),
                "day_of_week": f_date.strftime("%a"),
                "predicted_quantity": avg_qty,
            })

        return {
            "method": "baseline_moving_average",
            "method_label": "Baseline Moving Average (Insufficient Data for Statistical Regression)",
            "is_ml_model": False,
            "data_sufficiency": "insufficient",
            "historical_observations": n_obs,
            "horizon_days": horizon_days,
            "filters": {"ngo_user_id": ngo_user_id, "category": category},
            "metrics": {
                "mae": None,
                "rmse": None,
                "evaluation_split": None,
            },
            "limitation_note": (
                f"Only {n_obs} historical daily observation(s) available (minimum 10 required for "
                "trend regression and holdout MAE/RMSE evaluation). Using a simple trailing moving average baseline."
            ),
            "history": history,
            "forecast": forecast,
        }

    # Case 3: Sufficient data (>= 10 observations) -> OLS Trend + Day-of-Week Seasonality + Holdout Eval
    ys = [h["actual_quantity"] for h in history]
    xs = [float(i) for i in range(n_obs)]

    # 80/20 holdout evaluation
    split_idx = max(5, int(n_obs * 0.8))
    train_x, train_y = xs[:split_idx], ys[:split_idx]
    test_x, test_y = xs[split_idx:], ys[split_idx:]

    slope_eval, intercept_eval = _ols_slope_intercept(train_x, train_y)
    # Day-of-week residuals on training set
    dow_resids: Dict[str, List[float]] = defaultdict(list)
    for idx in range(split_idx):
        pred_trend = slope_eval * idx + intercept_eval
        dow_resids[history[idx]["day_of_week"]].append(train_y[idx] - pred_trend)
    dow_adj_eval = {d: (sum(vals) / len(vals)) for d, vals in dow_resids.items()}

    abs_errors = []
    sq_errors = []
    for idx, actual in zip(range(split_idx, n_obs), test_y):
        dow = history[idx]["day_of_week"]
        pred = max(0.0, slope_eval * idx + intercept_eval + dow_adj_eval.get(dow, 0.0))
        err = actual - pred
        abs_errors.append(abs(err))
        sq_errors.append(err ** 2)

    mae = round(sum(abs_errors) / len(abs_errors), 2) if abs_errors else None
    rmse = round(math.sqrt(sum(sq_errors) / len(sq_errors)), 2) if sq_errors else None

    # Refit on full series for future horizon
    slope_full, intercept_full = _ols_slope_intercept(xs, ys)
    dow_resids_full: Dict[str, List[float]] = defaultdict(list)
    for idx in range(n_obs):
        pred_trend = slope_full * idx + intercept_full
        dow_resids_full[history[idx]["day_of_week"]].append(ys[idx] - pred_trend)
    dow_adj_full = {d: (sum(vals) / len(vals)) for d, vals in dow_resids_full.items()}

    forecast = []
    for step in range(1, horizon_days + 1):
        f_date = today + timedelta(days=step)
        dow = f_date.strftime("%a")
        idx = n_obs - 1 + step
        pred = max(0.0, round(slope_full * idx + intercept_full + dow_adj_full.get(dow, 0.0), 2))
        forecast.append({
            "date": f_date.strftime("%Y-%m-%d"),
            "day_of_week": dow,
            "predicted_quantity": pred,
        })

    return {
        "method": "ols_trend_seasonal",
        "method_label": "OLS Linear Trend + Day-of-Week Seasonality (Statistical)",
        "is_ml_model": False,
        "data_sufficiency": "sufficient",
        "historical_observations": n_obs,
        "horizon_days": horizon_days,
        "filters": {"ngo_user_id": ngo_user_id, "category": category},
        "metrics": {
            "mae": mae,
            "rmse": rmse,
            "evaluation_split": f"{split_idx} train / {len(test_y)} holdout",
        },
        "limitation_note": (
            "Forecast uses Ordinary Least Squares linear trend with day-of-week seasonal residuals "
            "computed directly from database history (not a deep learning or black-box ML model)."
        ),
        "history": history,
        "forecast": forecast,
    }
