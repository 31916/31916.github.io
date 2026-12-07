import assert from "node:assert/strict";
import test from "node:test";

import {
  averageFeatures,
  calculateJointAngles,
  classifyHandshape,
  featureDistance,
  validateCalibration,
} from "../handshape/handshape-core.mjs";

function feature(value) {
  return Array.from({ length: 20 }, () => value);
}

test("extracts twenty finite joint angles from 21 points", () => {
  const points = Array.from({ length: 21 }, (_, index) => ({
    x: index % 5 + Math.floor(index / 5) * 0.17,
    y: Math.floor(index / 5) + (index % 3) * 0.11,
  }));
  const angles = calculateJointAngles(points);
  assert.equal(angles.length, 20);
  assert.ok(angles.every(Number.isFinite));
});

test("rejects incomplete landmarks and averages valid features", () => {
  assert.equal(calculateJointAngles([{ x: 0, y: 0 }]), null);
  assert.deepEqual(averageFeatures([feature(20), feature(40)]), feature(30));
});

test("feature distance is normalized and symmetric", () => {
  assert.equal(featureDistance(feature(0), feature(180)), 1);
  assert.equal(featureDistance(feature(30), feature(60)), featureDistance(feature(60), feature(30)));
});

test("classifies a feature against two locally registered handshapes", () => {
  const samples = [
    ...Array.from({ length: 6 }, (_, index) => ({ label: "open", angles: feature(28 + index) })),
    ...Array.from({ length: 6 }, (_, index) => ({ label: "closed", angles: feature(142 + index) })),
  ];
  const result = classifyHandshape(feature(31), samples);
  assert.equal(result.label, "open");
  assert.equal(result.recognized, true);
  assert.ok(result.similarity > 0.8);
  assert.equal(result.ranking.length, 2);
});

test("requires two labels and rejects distant examples", () => {
  assert.equal(classifyHandshape(feature(30), [{ label: "only", angles: feature(30) }]), null);
  const result = classifyHandshape(feature(90), [
    { label: "low", angles: feature(5) },
    { label: "high", angles: feature(175) },
  ]);
  assert.equal(result.recognized, false);
});

test("validates exported calibration without retaining extra fields", () => {
  const parsed = validateCalibration({
    schema: "handshape-calibration-v1",
    exportedAt: "ignored",
    samples: [{ label: "A", angles: feature(45), extra: true }],
  });
  assert.deepEqual(parsed, {
    schema: "handshape-calibration-v1",
    samples: [{ label: "A", angles: feature(45) }],
  });
  assert.throws(() => validateCalibration({ schema: "unknown", samples: [] }));
});
