import { references } from "./kana-references.mjs";

export const kana = { A: "あ", I: "い", U: "う", E: "え", O: "お" };

// Use palm length as the unit. Keep finger direction relative to the camera.
function normalize(points) {
  const [x, y] = points[0];
  const scale = Math.hypot(points[9][0] - x, points[9][1] - y);
  return points.map(([px, py]) => [(px - x) / scale, (py - y) / scale]);
}

const poses = Object.entries(references).map(([key, points]) => [key, normalize(points)]);
const joints = [3, 4, 6, 8, 10, 12, 14, 16, 18, 20];

function distance(hand, reference, mirror) {
  let sum = 0;
  for (const i of joints) {
    sum += (hand[i][0] * mirror - reference[i][0]) ** 2 + (hand[i][1] - reference[i][1]) ** 2;
  }
  return Math.sqrt(sum / joints.length);
}

export function classifyKana(landmarks, aspect) {
  if (landmarks?.length !== 21 || !(aspect > 0)) return null;
  const hand = normalize(landmarks.map(p => [p.x, p.y / aspect]));
  const ranked = poses.map(([key, pose]) => ({
    key, error: Math.min(distance(hand, pose, 1), distance(hand, pose, -1)),
  })).sort((a, b) => a.error - b.error);
  const [nearest, runnerUp] = ranked;
  if (!(nearest.error < 0.48 && runnerUp.error - nearest.error > 0.08)) return null;
  // A normalized match score: penalize both distance and ambiguous neighbors.
  const score = (1 - nearest.error / runnerUp.error) * (1 - nearest.error / 0.48);
  return { categoryName: kana[nearest.key], score };
}
