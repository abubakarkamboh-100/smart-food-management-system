from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageOps
import numpy as np
import json

MODELS = Path(__file__).resolve().parents[2] / "ai_models"


@lru_cache(maxsize=1)
def session():
    import onnxruntime as ort

    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    return ort.InferenceSession(
        str(MODELS / "mobile.onnx"), options, providers=["CPUExecutionProvider"]
    )


def features(im, explain=False):
    if im.width * im.height > 16_000_000:
        raise ValueError("Use a photo under 16 megapixels")
    img = ImageOps.fit(ImageOps.exif_transpose(im).convert("RGB"), (224, 224))
    x = (np.asarray(img) / 255 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    model = session()
    out = model.run(
        None, {model.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype("float32")}
    )
    return (out[0].flatten(), out[1][0], img) if explain else out[0].flatten()


def classify(image):
    params = json.loads((MODELS / "banana.json").read_text())
    import base64, io

    logits, maps, crop = features(image, True)
    z = logits @ params["weights"] + params["bias"]
    # For GAP + linear heads Grad-CAM is proportional to the projected channel weights.
    signal = np.maximum(
        0, np.tensordot(params["cam"], maps, axes=1) * (1 if z >= 0 else -1)
    )
    mask = Image.fromarray(
        (signal / max(float(signal.max()), 1e-8) * 155).astype("uint8")
    ).resize(crop.size, Image.Resampling.BILINEAR)
    buf = io.BytesIO()
    Image.composite(Image.new("RGB", crop.size, "#ff4900"), crop, mask).save(
        buf, "JPEG"
    )
    return {
        "overlay": base64.b64encode(buf.getvalue()).decode(),
        "score": round(float(100 / (1 + np.exp(-z))), 1),
        "evaluation": params["evaluation"],
    }
