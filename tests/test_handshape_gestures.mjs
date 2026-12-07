import assert from "node:assert/strict";
import test from "node:test";

import { normalizeGestureResults, sortHandResults, SUPPORTED_GESTURES } from "../handshape/gesture-utils.mjs";

test("normalizes two detected hands independently", () => {
  const result = normalizeGestureResults({
    landmarks: [[{ x: 0, y: 0 }], [{ x: 1, y: 1 }]],
    handedness: [[{ categoryName: "Right" }], [{ categoryName: "Left" }]],
    gestures: [
      [{ categoryName: "Open_Palm", score: 0.91 }],
      [{ categoryName: "Victory", score: 0.82 }],
    ],
  });

  assert.deepEqual(result, [
    { index: 0, handedness: "Right", categoryName: "Open_Palm", score: 0.91 },
    { index: 1, handedness: "Left", categoryName: "Victory", score: 0.82 },
  ]);
});

test("turns unsupported and low-confidence gestures into None", () => {
  const result = normalizeGestureResults({
    landmarks: [[], []],
    handednesses: [[{ categoryName: "Right" }], [{ categoryName: "Other" }]],
    gestures: [
      [{ categoryName: "Open_Palm", score: 0.2 }],
      [{ categoryName: "Custom_Gesture", score: 0.99 }],
    ],
  });

  assert.equal(result[0].categoryName, "None");
  assert.equal(result[1].categoryName, "None");
  assert.equal(result[1].handedness, "Unknown");
});

test("handles missing recognition arrays and limits output to two hands", () => {
  assert.deepEqual(normalizeGestureResults(), []);
  assert.equal(normalizeGestureResults({ landmarks: [[], [], []] }).length, 2);
});

test("sorts left, right, then unknown while preserving hand indexes", () => {
  const sorted = sortHandResults([
    { index: 0, handedness: "Unknown" },
    { index: 1, handedness: "Right" },
    { index: 2, handedness: "Left" },
  ]);
  assert.deepEqual(sorted.map((hand) => hand.index), [2, 1, 0]);
});

test("documents the seven built-in gesture categories", () => {
  assert.equal(SUPPORTED_GESTURES.length, 7);
  assert.ok(SUPPORTED_GESTURES.includes("ILoveYou"));
});
