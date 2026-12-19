import csv, json, sys
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path
from app.services.intelligence import comparison

counts = Counter(
    datetime.strptime(r["Date"], "%m/%d/%Y").date()
    for r in csv.DictReader(open(sys.argv[1]))
    if r["Item"] == "Bread"
)
start = min(counts)
data = [
    counts[start + timedelta(days=i)] for i in range((max(counts) - start).days + 1)
]
out = comparison(data, start)
print(out["selected"], [(m["model"], m["mae"], m["r2"]) for m in out["results"]])
Path("ai_models/bread.json").write_text(json.dumps(out))
