# Research Methodology — Smart Food Management System

## 1. Intelligent Food Matching (Rule-Based Multi-Criteria vs. Nearest-NGO Baseline)
Implemented in `backend/app/services/matching_service.py`.

### Weighted Scoring Formula (explicitly rule-based, `is_ml_model: false`)
For each active, non-expired `SurplusFood` listing and each verified `OrganizationProfile`:
- **Distance Score (30%)**: Haversine great-circle distance between provider and NGO coordinates.
- **Expiry Urgency Score (30%)**: Higher priority for items closer to `expiry_datetime`. Expired items are rejected.
- **Quantity Compatibility Score (25%)**: Evaluates surplus quantity against NGO storage/receiving capacity.
- **NGO Preference Score (15%)**: Matches food category against `ngo_preferences`.

### Experimental Comparison (`compare_matching_algorithms`)
`GET /api/analytics/matching-comparison` evaluates active surplus listings under both:
1. **Baseline**: Haversine nearest-NGO (`nearest_ngo_match`).
2. **Weighted**: Multi-criteria weighted score (`run_weighted_matching`).

Reported metrics: matching success rate, average distance (km), average quantity compatibility (%), average urgency suitability (%), and per-listing winner comparison.

## 2. Food Demand Prediction (Statistical OLS + Seasonality)
Implemented in `backend/app/services/prediction_service.py` (`is_ml_model: false`).
- **Data source**: Historical daily aggregated `DonationRequest` quantities from PostgreSQL.
- **When `< 10` daily observations**: Falls back to a simple trailing moving-average baseline; `mae` and `rmse` are honestly reported as `null` with a clear `limitation_note`.
- **When `>= 10` daily observations**: Fits Ordinary Least Squares (OLS) linear trend plus day-of-week seasonal residuals, evaluated on an 80/20 temporal holdout split to report genuine **MAE** and **RMSE**.

## 3. Delivery Route Optimization
Implemented in `backend/app/services/routing_service.py`.
- Compares a **Greedy Nearest-Neighbor** ordering of active assigned pickup stops (using Haversine distance) against a **FIFO** (creation-order) baseline.
