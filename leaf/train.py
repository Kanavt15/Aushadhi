"""Trains and tests the leaf identifier: python ../leaf/train.py

A small vision model (DINOv2, Apache 2.0) turns a photo into 768 numbers. It is used as it is. Only the last step is trained here: one
weight per number and plant, by plain logistic regression. Two versions are compared on the same outdoor photos:

A  trained on the Medicinal Leaf Dataset, cut-out leaves on white (7 of our 30 plants)
B  trained on outdoor photos of all 30 plants, with an extra class for other plants

No photographer has photos in both training and test. For "other plant", no species does.
"""
import csv
import hashlib
import json
import os
import re
import zipfile
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
CACHE = HERE.parent / "api" / ".cache" / "leaf"
MODEL = CACHE / "model" / "dinov2-small-q8.onnx"
WEB = HERE.parent / "web" / "public" / "leaf"
MEAN, STD = np.array([0.485, 0.456, 0.406], np.float32), np.array([0.229, 0.224, 0.225], np.float32)
# Folders of the leaf dataset that are plants of the garden. "Mentha (Mint)" names only the genus.
IN_BOTH = {"Azadirachta Indica (Neem)": "neem", "Hibiscus Rosa-sinensis": "hibiscus", "Mentha (Mint)": "pudina", "Ocimum Tenuiflorum (Tulsi)": "tulsi",
           "Punica Granatum (Pomegranate)": "pomegranate", "Santalum Album (Sandalwood)": "sandalwood", "Trigonella Foenum-graecum (Fenugreek)": "methi"}


# From photos to numbers ---------------------------------------------------------------------------------------------

def picture(data: bytes) -> np.ndarray:
    """The middle square of the photo at 224 x 224. The web app does the same with a canvas."""
    image = Image.open(BytesIO(data)).convert("RGB")
    side = min(image.size)
    left, top = (image.width - side) // 2, (image.height - side) // 2
    image = image.resize((224, 224), Image.BILINEAR, box=(left, top, left + side, top + side), reducing_gap=3)
    return ((np.asarray(image, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)


_session = None


def features(batch: list[bytes]) -> np.ndarray:
    global _session
    if _session is None:
        import onnxruntime
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = 1
        _session = onnxruntime.InferenceSession(str(MODEL), options, providers=["CPUExecutionProvider"])
    tokens = _session.run(None, {"pixel_values": np.stack([picture(b) for b in batch])})[0]
    out = np.concatenate([tokens[:, 0], tokens[:, 1:].mean(1)], 1)  # the summary token, and the mean over the picture
    return out / np.linalg.norm(out, axis=1, keepdims=True)


def cached(name: str, keys: list[str], read) -> np.ndarray:
    """The numbers of each photo. A photo takes about 0.3 seconds on one core, so they are kept, and saved after every few hundred."""
    path = CACHE / f"{name}.npz"
    known = dict(zip(*(np.load(path)[k] for k in ("keys", "values")))) if path.exists() else {}
    missing = [k for k in keys if k not in known]
    with ProcessPoolExecutor(min(8, os.cpu_count() or 1)) as workers:
        for start in range(0, len(missing), 512):
            part = missing[start : start + 512]
            batches = [part[i : i + 8] for i in range(0, len(part), 8)]
            for ids, values in zip(batches, workers.map(features, ([read(k) for k in b] for b in batches))):
                known.update(zip(ids, values))
            np.savez(path, keys=np.array(list(known)), values=np.stack(list(known.values())))
            print(f"{name}: {start + len(part)} of {len(missing)}", flush=True)
    return np.stack([known[k] for k in keys])


# Training -----------------------------------------------------------------------------------------------------------

def softmax(z: np.ndarray) -> np.ndarray:
    e = np.exp(z - z.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)


def train(x: np.ndarray, y: np.ndarray, classes: int, decay: float, last: float = 1, steps: int = 600) -> np.ndarray:
    """Logistic regression with Adam. Every class counts the same, however many photos it has, except that the last one ("other") counts
    `last` times. `decay` keeps the weights small."""
    x = np.c_[x * 10, np.ones(len(x))]
    share = 1 / np.bincount(y, minlength=classes)[y] / classes
    share[y == classes - 1] *= last
    w, m, v = np.zeros((x.shape[1], classes)), 0.0, 0.0
    for step in range(1, steps + 1):
        p = softmax(x @ w)
        p[np.arange(len(y)), y] -= 1
        g = x.T @ (p * share[:, None]) + decay * np.r_[w[:-1], np.zeros((1, classes))]
        m, v = 0.9 * m + 0.1 * g, 0.999 * v + 0.001 * g * g
        w -= 0.05 * (m / (1 - 0.9**step)) / (np.sqrt(v / (1 - 0.999**step)) + 1e-8)
    return w


def predict(w: np.ndarray, x: np.ndarray) -> np.ndarray:
    return softmax(np.c_[x * 10, np.ones(len(x))] @ w)


def part_of(key: str) -> str:
    """Always the same part for the same photographer or species: 20% test, 15% validation."""
    n = int(hashlib.sha256(key.encode()).hexdigest(), 16) % 100
    return "test" if n < 20 else "validation" if n < 35 else "train"


def of(n: int, total: int) -> str:
    return f"{n} of {total} ({n / total:.0%})"


# The two versions ---------------------------------------------------------------------------------------------------

def leaf_dataset():
    with zipfile.ZipFile(CACHE / "download" / "dataset.zip") as z:
        names = sorted((i.filename for i in z.infolist() if not i.is_dir()), key=lambda n: [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", n)])
        x = cached("dataset", names, z.read)
    folders = [n.split("/")[2] for n in names]
    # Pictures that follow each other can be the same leaf, turned. So the test takes the last fifth of each folder in one piece.
    place = {f: [i for i, g in enumerate(folders) if g == f] for f in dict.fromkeys(folders)}
    test = np.zeros(len(names), bool)
    for indexes in place.values():
        test[indexes[-len(indexes) // 5 :]] = True
    return x, np.array(folders), test


def outdoor():
    with (HERE / "photos.csv").open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))
    x = cached("outdoor", [r["photo"] for r in rows], lambda id: (CACHE / "photos" / f"{id}.jpg").read_bytes())
    parts = np.array([part_of(r["species"] if r["label"] == "other" else r["photographer"]) for r in rows])
    return x, np.array([r["label"] for r in rows]), parts


if __name__ == "__main__":
    lab_x, folders, lab_test = leaf_dataset()
    x, labels, parts = outdoor()
    results: dict = {}

    # A: as the dataset was meant to be used
    names = list(dict.fromkeys(folders))
    y = np.array([names.index(f) for f in folders])
    a = train(lab_x[~lab_test], y[~lab_test], len(names), 1e-4)
    right = predict(a, lab_x[lab_test]).argmax(1) == y[lab_test]
    shared = (parts == "test") & np.isin(labels, list(IN_BOTH.values()))
    guess = np.array([IN_BOTH.get(names[i], "") for i in predict(a, x[shared]).argmax(1)])
    results["A, trained on cut-out leaves"] = {
        "plants of the garden it knows": f"{len(IN_BOTH)} of 30",
        "right on cut-out leaves it has not seen": of(int(right.sum()), len(right)),
        "right on outdoor photos of those 7 plants": of(int((guess == labels[shared]).sum()), int(shared.sum())),
    }

    # B: outdoor photos of all 30 plants, plus "other"
    classes = sorted(set(labels) - {"other"}) + ["other"]
    y = np.array([classes.index(l) for l in labels])
    is_train, check, test = parts == "train", parts == "validation", parts == "test"
    # What matters most is not to name a plant that is not in the garden. So "not sure" starts where at most one in ten such photos
    # is named, and the settings that then still name the most garden plants rightly are used. All of it on the validation photos.
    def named_rightly(decay: float, last: float) -> tuple[float, float, np.ndarray]:
        w = train(x[is_train], y[is_train], len(classes), decay, last)
        p, strange = predict(w, x[check])[:, :-1], y[check] == len(classes) - 1
        limit = max(0.2, float(np.ceil(np.quantile(p[strange].max(1), 0.9) * 100) / 100))
        return float(((p.argmax(1) == y[check]) & (p.max(1) >= limit))[~strange].mean()), limit, w
    tried = {(decay, last): named_rightly(decay, last) for decay in (1e-5, 3e-5, 1e-4) for last in (1, 4, 10)}
    chosen = max(tried, key=lambda k: tried[k][0])
    _, limit, b = tried[chosen]

    p = predict(b, x[test])
    named, sure, truth = p[:, :-1].argmax(1), p[:, :-1].max(1), y[test]
    ours, shown = truth < len(classes) - 1, sure >= limit
    top3 = np.argsort(-p[:, :-1], 1)[:, :3]
    same = ours & np.isin(np.array(classes)[truth], list(IN_BOTH.values()))
    results["B, trained on outdoor photos"] = {
        "plants of the garden it knows": f"{len(classes) - 1} of 30",
        "photos for training, validation and test": f"{is_train.sum()}, {check.sum()} and {test.sum()}",
        "limit below which it says not sure": limit,
        "right on outdoor photos of the same 7 plants": of(int((named == truth)[same].sum()), int(same.sum())),
        "right first guess on all 30 plants": of(int((named == truth)[ours].sum()), int(ours.sum())),
        "right plant among its first three": of(int((top3 == truth[:, None]).any(1)[ours].sum()), int(ours.sum())),
        "named a plant instead of saying not sure": of(int(shown[ours].sum()), int(ours.sum())),
        "right when it named a plant of the garden": of(int((named == truth)[ours & shown].sum()), int((ours & shown).sum())),
        "said not sure about other plants": of(int((~shown)[~ours].sum()), int((~ours).sum())),
        "right first guess, by plant": {c: of(int((named == truth)[truth == i].sum()), int((truth == i).sum())) for i, c in enumerate(classes[:-1]) if (truth == i).any()},
    }
    print(json.dumps(results, indent=2))
    print({k: (round(v[0], 3), v[1]) for k, v in tried.items()}, "chosen:", chosen)
    (HERE / "results.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8", newline="\n")
    WEB.mkdir(parents=True, exist_ok=True)
    (WEB / "weights.bin").write_bytes(b.astype("<f4").tobytes())
    (WEB / "classes.json").write_text(json.dumps({"classes": classes, "limit": limit}) + "\n", encoding="utf-8", newline="\n")
