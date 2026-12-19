"""Fixed-origin forecasting and history-aware ranking. No future outcomes as features."""

from collections import defaultdict, Counter
from datetime import timedelta
from statistics import mean
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from xgboost import XGBRegressor, DMatrix


def features(history, day):
    return [
        history[-1],
        history[-7],
        mean(history[-7:]),
        len(history),
        np.sin(day.weekday() * 2 * np.pi / 7),
        np.cos(day.weekday() * 2 * np.pi / 7),
    ]


def comparison(values, start, context=None):
    if len(values) < 42:
        return {"notice": "Need 42 days of history for a time-based evaluation."}
    labels = [
        "Yesterday",
        "Last week",
        "Seven-day mean",
        "Elapsed days",
        "Weekly cycle A",
        "Weekly cycle B",
    ]
    if context is not None:
        labels += ["Temperature", "Ramadan", "Eid", "Capacity", "Previous donations"]

    def row(v):
        return features(v, start + timedelta(days=len(v))) + (
            [] if context is None else context[len(v)]
        )

    def fit(vals):
        X = [row(vals[:i]) for i in range(7, len(vals))]
        y = vals[7:]
        models = {
            "Mean": None,
            "Linear": LinearRegression(),
            "Random Forest": RandomForestRegressor(
                n_estimators=70, min_samples_leaf=2, random_state=39, n_jobs=1
            ),
            "XGBoost": XGBRegressor(
                n_estimators=60,
                max_depth=3,
                learning_rate=0.08,
                n_jobs=1,
                random_state=39,
            ),
        }
        for m in models.values():
            if m is not None:
                m.fit(X, y)
        return models

    def predict(vals, m, n):
        v = list(vals)
        for _ in range(n):
            f = row(v)
            v.append(max(0, float(m.predict([f])[0]) if m is not None else f[2]))
        return v[-n:]

    split = int(0.8 * len(values))
    valid = int(0.8 * split)
    candidates = fit(values[:valid])
    best = min(
        candidates,
        key=lambda k: mean_absolute_error(
            values[valid:split], predict(values[:valid], candidates[k], split - valid)
        ),
    )
    metrics = []
    obs = values[split:]
    for name, model in fit(values[:split]).items():
        preds = predict(values[:split], model, len(obs))
        metrics.append(
            dict(
                model=name,
                mae=round(float(mean_absolute_error(obs, preds)), 2),
                rmse=round(float(mean_squared_error(obs, preds) ** 0.5), 2),
                r2=round(float(r2_score(obs, preds)), 3),
                predictions=[round(x, 2) for x in preds],
            )
        )
    full = fit(values)
    contributions = (
        full["XGBoost"]
        .get_booster()
        .predict(DMatrix(np.array([row(values)])), pred_contribs=True)[0]
    )
    return dict(
        history=len(values),
        actual=obs,
        results=metrics,
        selected=best,
        forecast=[round(x, 2) for x in predict(values, full[best], 7)],
        first_day=str(start + timedelta(days=len(values))),
        shap=dict(
            zip(labels + ["Base value"], [round(float(x), 3) for x in contributions])
        ),
    )


def rank(matches, history, quantity):
    # Only previously resolved outcomes contribute to each feature vector.
    counts = defaultdict(Counter)

    def vector(uid, qty):
        s = counts[uid]
        return [
            (s[1] + 1) / (sum(s.values()) + 2),
            np.log1p(sum(s.values())),
            np.log1p(qty),
        ]

    X, y = [], []
    for uid, qty, success in history:
        X.append(vector(uid, qty))
        y.append(int(success))
        counts[uid][int(success)] += 1
    model = None
    if len(y) >= 40 and min(sum(y), len(y) - sum(y)) >= 8:
        model = LogisticRegression().fit(X, y)
    result = []
    for m in matches:
        p = None
        if model is not None and sum(counts[m.ngo_user_id].values()) >= 5:
            p = round(
                100
                * float(model.predict_proba([vector(m.ngo_user_id, quantity)])[0, 1]),
                1,
            )
        result.append(
            dict(
                name=m.org_name,
                weighted=m.total_score,
                completion=p,
                distance=m.distance_km,
                reasons=m.matching_reasons,
                score=m.total_score
                if p is None
                else round(0.8 * m.total_score + 0.2 * p, 2),
            )
        )
    return sorted(result, key=lambda x: -x["score"])
