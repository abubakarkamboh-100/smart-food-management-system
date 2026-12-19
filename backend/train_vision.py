from app.services.vision import MODELS, features
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, balanced_accuracy_score
from PIL import Image
from pathlib import Path
import hashlib, sys, json

seen = set()


def data(split):
    X, y = [], []
    for p in sorted((Path(sys.argv[1]) / "dataset2" / split).glob("*/*")):
        if p.name.startswith("."):
            continue
        with Image.open(p) as im:
            key = hashlib.sha256(im.convert("RGB").tobytes()).digest()
            if key in seen:
                continue
            seen.add(key)
            X.append(features(im))
            y.append(int(p.parent.name == "rottenbanana"))
    return X, y


X, y = data("Train")
A, b = data("Test")
model = LogisticRegression(C=0.01, max_iter=500, class_weight="balanced").fit(X, y)
pred = model.predict(A)
evaluation = dict(
    train=len(X),
    test=len(A),
    matrix=confusion_matrix(b, pred).tolist(),
    balanced_accuracy=round(balanced_accuracy_score(b, pred), 3),
)
print(evaluation)
(MODELS / "banana.json").write_text(
    json.dumps(
        dict(
            weights=model.coef_[0].tolist(),
            bias=model.intercept_[0],
            evaluation=evaluation,
        )
    )
)
