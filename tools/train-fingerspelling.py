"""Train browser prototypes from Koyama's MIT-licensed NormalizedData.csv (requires NumPy)."""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
MIRROR = np.r_[-np.ones(21), np.ones(21)].astype("float32")


def distances(rows, centers):
    # The two possible horizontal orientations share a class, on either hand.
    base = (rows ** 2).sum(1)[:, None] + (centers ** 2).sum(1)
    dot = np.maximum(rows @ centers.T, (rows * MIRROR) @ centers.T)
    return np.maximum(0, base - 2 * dot) / 42


def fit_centers(rows, rng):
    centers = rows[rng.choice(len(rows), 12, replace=False)].copy()
    for _ in range(25):
        assignments = distances(rows, centers).argmin(1)
        for i, center in enumerate(centers):
            members = rows[assignments == i]
            if len(members):
                flipped = (members * MIRROR) @ center > members @ center
                centers[i] = np.where(flipped[:, None], members * MIRROR, members).mean(0)
    return centers


def main(source, output):
    if hashlib.sha256(source.read_bytes()).hexdigest() != "75c5e3abef55182fb98632ac13284f9d907241a4ffef85f272333df4f88a2abd":
        raise ValueError("Expected the pinned JSL-Recognition dataset documented in MODEL.md")
    data = np.loadtxt(source, delimiter=",", skiprows=1, dtype="float32")
    labels = np.unique(data[:, -1]).astype(int)
    centers, calibration, test = [], [], []
    rng = np.random.default_rng(31916)
    for index, label in enumerate(labels):
        rows = data[data[:, -1] == label, :-1]
        # Preserve 50-frame recording bursts in each split.
        blocks = np.arange(len(rows)) // 50 % 10
        centers.append(fit_centers(rows[blocks < 7], rng))
        for split, mask in [(calibration, blocks == 7), (test, blocks >= 8)]:
            split.extend((row, index) for row in rows[mask])

    centers = np.round(np.array(centers), 5)
    def measure(split):
        rows, targets = zip(*split)
        d = distances(np.array(rows), centers.reshape(-1, 42)).reshape(len(rows), len(labels), -1)
        return d.min(2), np.array(targets)

    d, targets = measure(calibration)
    radii = np.array([np.quantile(d[targets == i, i], .99) for i in range(len(labels))])
    def probabilities(d, temperature):
        weights = np.exp(-(d - d.min(1)[:, None]) / temperature)
        return weights / weights.sum(1)[:, None]

    temperatures = np.geomspace(.0002, .05, 100)
    loss = [-np.log(probabilities(d, t)[np.arange(len(d)), targets].clip(1e-15)).mean() for t in temperatures]
    temperature = float(temperatures[np.argmin(loss)])
    d, targets = measure(test)
    probabilities_test = probabilities(d, temperature)
    pred = d.argmin(1)
    accepted = (d.min(1) <= radii[pred]) & (probabilities_test.max(1) >= .75)
    print(f"train {len(data)-len(test)-len(calibration)}, calibration {len(calibration)}, test {len(test)}, "
          f"accepted {accepted.sum()}, correct among accepted {((pred == targets) & accepted).sum()}")
    model = dict(schemaVersion=2, labels=[KANA[i] for i in labels], temperature=temperature,
                 radii=radii.tolist(), minConfidence=.75, centers=centers.astype(float).round(5).tolist(),
                 license="MIT", source="https://github.com/koyama-mizuki/JSL-Recognition/tree/359fc11d7fcd48781a68d4391edc1154833f0c23")
    output.write_text(json.dumps(model, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
