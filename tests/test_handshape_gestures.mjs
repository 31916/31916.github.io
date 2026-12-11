import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyFeature,
  fitStandardizer,
  normalizeHandResults,
  normalizeLandmarks,
  sortHandResults,
  standardizeFeature,
  SUPPORTED_GESTURES,
} from "../site/syukei/gesture-utils.mjs";

function landmarks(offset = 0) {
  return Array.from({ length: 21 }, (_, index) => ({
    x: offset + index * 0.01,
    y: index * 0.015,
    z: index * -0.002,
  }));
}

test("normalizes 21 landmarks to a mirrored, wrist-relative feature", () => {
  const right = normalizeLandmarks(landmarks(), "Right");
  const left = normalizeLandmarks(landmarks(), "Left");
  assert.equal(right.length, 63);
  assert.deepEqual(right.slice(0, 3), [0, 0, 0]);
  assert.equal(left[3], -right[3]);
  assert.equal(left[4], right[4]);
});

test("fits and applies a feature standardizer", () => {
  const standardizer = fitStandardizer([[0, 2], [2, 4]]);
  assert.deepEqual(standardizer.means, [1, 3]);
  assert.deepEqual(standardizer.scales, [1, 1]);
  assert.deepEqual(standardizeFeature([2, 2], standardizer), [1, -1]);
});

test("classifies a feature with weighted nearest neighbours", () => {
  const model = {
    k: 3,
    minConfidence: 0.4,
    labelMap: { fist: "Closed_Fist", palm: "Open_Palm", no_gesture: "None" },
    standardizer: { means: [0, 0], scales: [1, 1] },
    samples: [
      { label: "fist", values: [0, 0] },
      { label: "fist", values: [0.1, 0] },
      { label: "palm", values: [3, 3] },
    ],
  };
  const result = classifyFeature([0.05, 0], model);
  assert.equal(result.label, "fist");
  assert.equal(result.categoryName, "Closed_Fist");
  assert.ok(result.score > 0.9);
});

test("maps the learned negative class to no result", () => {
  const model = {
    k: 1,
    labelMap: { no_gesture: "None" },
    standardizer: { means: [0], scales: [1] },
    samples: [{ label: "no_gesture", values: [0] }],
  };
  assert.equal(classifyFeature([0], model).categoryName, "None");
});

test("normalizes and classifies two detected hands", () => {
  const rightFeature = normalizeLandmarks(landmarks(), "Right");
  const leftFeature = normalizeLandmarks(landmarks(0.2), "Left");
  const standardizer = fitStandardizer([rightFeature, leftFeature]);
  const model = {
    k: 1,
    minConfidence: 0,
    labelMap: { fist: "Closed_Fist", palm: "Open_Palm" },
    standardizer,
    samples: [
      { label: "fist", values: standardizeFeature(rightFeature, standardizer) },
      { label: "palm", values: standardizeFeature(leftFeature, standardizer) },
    ],
  };
  const result = normalizeHandResults({
    landmarks: [landmarks(), landmarks(0.2)],
    handedness: [[{ categoryName: "Right" }], [{ categoryName: "Left" }]],
  }, model);
  assert.deepEqual(result.map((hand) => hand.categoryName), ["Closed_Fist", "Open_Palm"]);
});

test("sorts left, right, then unknown while preserving hand indexes", () => {
  const sorted = sortHandResults([
    { index: 0, handedness: "Unknown" },
    { index: 1, handedness: "Right" },
    { index: 2, handedness: "Left" },
  ]);
  assert.deepEqual(sorted.map((hand) => hand.index), [2, 1, 0]);
});

test("documents the seven trained gesture categories", () => {
  assert.equal(SUPPORTED_GESTURES.length, 7);
  assert.ok(SUPPORTED_GESTURES.includes("OK"));
});
