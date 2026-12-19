# Evaluation record

- Local pytest suite passed 52 tests. SQLite tests include the original 41 plus 11 additions. Warnings included deprecations and an optimizer option warning.
- Migrated PostgreSQL 17.12 and exercised creation, approval, quantity reservation, scheduling, delivery, receipt, signed QR generation and simulated sensor readings. See postgres-flow.txt. An approved 4 kg request reduced a 10 kg public listing to 6 kg.
- Built Vite and the Docker image. Browser checks used four roles, mobile-width NGO navigation, image upload, NGO ranking, QR generation and public directory. A chart bundle remains larger than 500 kB.
- Compiled PlatformIO firmware. Hardware and real SMTP delivery remain untested. The email test used an in-process mailbox double. No third-party account or public deployment was changed.

## Forecast

[Source CSV](https://raw.githubusercontent.com/Mayank-Bhatt22/Association-rule-mining-DMS-BreadBasket/main/BreadBasket_DMS.csv). Counted rows labelled Bread per day, filled missing dates with zero and used 162 days. This measures bakery transactions, not NGO demand. No observations beyond the training cutoff are used to construct recursive test lags. The first 80% is split again for validation, then the models are refit for a fixed-origin 33-day holdout. After evaluation the chosen method is fit to all days for a seven-day horizon.

| Model | MAE | RMSE | R² |
|---|---:|---:|---:|
| Trailing mean | 6.46 | 7.85 | -0.010 |
| Linear | 4.86 | 6.06 | 0.397 |
| Random Forest | 4.34 | 5.23 | 0.552 |
| XGBoost | 4.31 | 5.15 | 0.565 |

Run python benchmark.py PATH_TO_CSV from backend. Raw chart data is in ai_models/bread.json. TreeSHAP explains the XGBoost next-day prediction. Historical admin requests are filtered by category and unit. The separate context importer uses one city/category/unit per series, forecast temperature, Ramadan, Eid, capacity and prior donations. Provide only information known at the prediction date. Real deployment accuracy needs new data.

## Visual triage

[Image source](https://huggingface.co/datasets/sbartleman/fresh-and-rotten-fruit) revision 35ba9c98f9509d04eceefb11a9001181e16956c8. [ONNX MobileNetV2](https://github.com/onnx/models/tree/main/validated/vision/classification/mobilenet) with frozen ImageNet logits, balanced logistic regression and a projected last-layer activation map. Original images are excluded. Check upstream usage terms before redistribution.

After exact pixel deduplication there were 118 training and 28 test photos. Confusion matrix by true class (fresh, rotten) and predicted class was [[13,0],[0,15]]. Similar views may remain across splits. A perfect score on this tiny set does not establish general accuracy. Use only banana photos. The score is uncalibrated and the overlay describes model attention. No food safety claim follows.

To repeat, run python tools/fruit_data.py PATH_TO_CACHE at the project root. In backend, install onnx==1.17.0, run python train_vision.py PATH_TO_CACHE then python prepare_cam.py. The latter exposes the spatial activations for Grad-CAM.

## Matching and routing

Distance 30%, urgency 30%, quantity 25%, preference 15%. The optional logistic model uses past resolved outcomes in time order, request size and smoothed completion history. At least 40 resolved rows with eight per class and five for a candidate are required. The blended score uses 80% weighted compatibility and 20% estimated completion. Cold start retains the rules. No real-world success rate is claimed. Compare performance against nearest and weighted methods before operational use.

A* orders up to nine geolocated task pairs by straight-line distances, bounding the remaining cost by mandatory pickup-to-dropoff legs. Larger sets use greedy search. It does not model traffic, road restrictions or time windows. The carbon calculator is a user-supplied factor scenario.
