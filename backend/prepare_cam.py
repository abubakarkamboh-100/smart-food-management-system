"""Expose MobileNetV2's pre-pool features and project the linear head back onto its channels."""

from app.services.vision import MODELS
import onnx, json, numpy as np
from onnx import numpy_helper, helper, TensorProto

path = MODELS / "mobile.onnx"
graph = onnx.load(path)
if not any(x.name == "463" for x in graph.graph.output):
    graph.graph.output.append(
        helper.make_tensor_value_info("463", TensorProto.FLOAT, [1, 1280, 7, 7])
    )
    onnx.checker.check_model(graph)
    onnx.save(graph, path)
params = json.loads((MODELS / "banana.json").read_text())
weights = next(
    numpy_helper.to_array(x)
    for x in graph.graph.initializer
    if x.name == "classifier.1.weight"
)
params["cam"] = (np.array(params["weights"]) @ weights).tolist()
(MODELS / "banana.json").write_text(json.dumps(params))
