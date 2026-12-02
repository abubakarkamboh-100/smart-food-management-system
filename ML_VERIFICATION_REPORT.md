# ML VERIFICATION REPORT — Smart Food Management System

**Status:** **PASS** (Honest statistical / baseline forecasting; **no fabricated ML claims**)

---

## 1. Inspection Findings (`backend/app/services/prediction_service.py`)

| Question | Verified Finding |
|---|---|
| **Is an actual ML/Deep Learning model implemented?** | **No.** The module implements a transparent statistical forecasting pipeline and explicitly sets `"is_ml_model": false` in every API response. |
| **Which algorithm is used?** | **Case 1 (< 10 daily observations):** Simple trailing moving-average baseline (`baseline_moving_average`). **Case 2 (>= 10 daily observations):** Ordinary Least Squares (OLS) linear trend + day-of-week seasonal residual adjustment (`ols_trend_seasonal`). |
| **What features are used?** | Time index (day offset for linear trend) and `day_of_week` (`Mon`–`Sun` seasonal residual), optionally filtered by `ngo_user_id` and `category`. |
| **Where does training data come from?** | Live PostgreSQL `donation_requests` table aggregated by UTC date (`prepare_demand_series()`). |
| **How is the model evaluated?** | **80/20 temporal holdout split** when `>= 10` daily observations exist (`split_idx = max(5, int(n_obs * 0.8))`). When `< 10` observations exist, `mae`, `rmse`, and `evaluation_split` are honestly returned as `null` alongside a `limitation_note`. |
| **Are MAE and RMSE calculated correctly?** | **Yes.** `MAE = mean(|actual - pred|)` and `RMSE = sqrt(mean((actual - pred)^2))` computed strictly on the unseen 20% holdout window (`range(split_idx, n_obs)`). |
| **Does the frontend display real predictions?** | **Yes.** `DemandPredictionPanel.jsx` fetches `/api/analytics/demand-prediction`, displays the `Statistical (not ML/AI)` notice, shows `limitation_note` when data is insufficient, and only renders MAE/RMSE cards when `metrics.mae !== null`. |
| **Does it work with PostgreSQL?** | **Yes.** Verified live against PostgreSQL 17.12 (`200 OK`). |

---

## 2. Summary & Limitations

- Because a newly deployed FYP database initially has fewer than 10 distinct daily demand observations, the endpoint defaults to the **moving-average baseline** and clearly communicates this limitation in the UI rather than inventing accuracy scores.
- Once 10+ days of `DonationRequest` records accumulate in PostgreSQL, the service automatically activates **OLS trend + day-of-week seasonality** and computes genuine holdout MAE and RMSE.
