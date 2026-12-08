export const SUPPORTED_GESTURES = Object.freeze([
  "Closed_Fist",
  "Open_Palm",
  "Pointing_Up",
  "Thumb_Down",
  "Thumb_Up",
  "Victory",
  "OK",
]);

export function getHandedness(result, index) {
  const handednesses = Array.isArray(result?.handedness)
    ? result.handedness
    : Array.isArray(result?.handednesses) ? result.handednesses : [];
  const handedness = handednesses[index]?.[0]?.categoryName;
  return handedness === "Left" || handedness === "Right" ? handedness : "Unknown";
}

export function normalizeLandmarks(landmarks, handedness = "Unknown") {
  if (!Array.isArray(landmarks) || landmarks.length !== 21) return null;
  const wrist = landmarks[0];
  if (![wrist?.x, wrist?.y, wrist?.z ?? 0].every(Number.isFinite)) return null;

  const anchors = [5, 9, 17];
  const scale = anchors.reduce((total, index) => {
    const point = landmarks[index];
    if (!point) return total;
    return total + Math.hypot(point.x - wrist.x, point.y - wrist.y, (point.z ?? 0) - (wrist.z ?? 0));
  }, 0) / anchors.length;
  if (!Number.isFinite(scale) || scale < 1e-6) return null;

  const mirror = handedness === "Left" ? -1 : 1;
  return landmarks.flatMap((point) => [
    ((point.x - wrist.x) / scale) * mirror,
    (point.y - wrist.y) / scale,
    ((point.z ?? 0) - (wrist.z ?? 0)) / scale,
  ]);
}

export function fitStandardizer(features) {
  if (!Array.isArray(features) || !features.length) throw new TypeError("Training features are required");
  const width = features[0].length;
  if (!width || features.some((feature) => feature.length !== width)) throw new TypeError("Training features must share one size");

  const means = Array(width).fill(0);
  features.forEach((feature) => feature.forEach((value, index) => { means[index] += value; }));
  means.forEach((_, index) => { means[index] /= features.length; });

  const scales = Array(width).fill(0);
  features.forEach((feature) => feature.forEach((value, index) => {
    scales[index] += (value - means[index]) ** 2;
  }));
  scales.forEach((_, index) => {
    scales[index] = Math.max(Math.sqrt(scales[index] / features.length), 1e-4);
  });
  return { means, scales };
}

export function standardizeFeature(feature, standardizer) {
  if (!Array.isArray(feature) || feature.length !== standardizer?.means?.length || feature.length !== standardizer?.scales?.length) return null;
  return feature.map((value, index) => (value - standardizer.means[index]) / standardizer.scales[index]);
}

function meanSquaredDistance(first, second) {
  let sum = 0;
  for (let index = 0; index < first.length; index += 1) sum += (first[index] - second[index]) ** 2;
  return sum / first.length;
}

export function classifyFeature(feature, model) {
  const standardized = standardizeFeature(feature, model?.standardizer);
  if (!standardized || !Array.isArray(model?.samples) || !model.samples.length) {
    return { label: "no_gesture", categoryName: "None", score: 0, distance: Infinity };
  }

  const neighbors = model.samples
    .map((sample) => ({ label: sample.label, distance: meanSquaredDistance(standardized, sample.values) }))
    .sort((first, second) => first.distance - second.distance)
    .slice(0, Math.max(1, model.k || 7));
  const votes = new Map();
  let total = 0;
  neighbors.forEach(({ label, distance }) => {
    const weight = 1 / (distance + 0.02);
    votes.set(label, (votes.get(label) || 0) + weight);
    total += weight;
  });
  const [label, weight] = [...votes.entries()].sort((first, second) => second[1] - first[1])[0];
  const score = total > 0 ? weight / total : 0;
  const accepted = label !== "no_gesture" && score >= (model.minConfidence || 0.42);
  return {
    label,
    categoryName: accepted ? model.labelMap[label] : "None",
    score,
    distance: neighbors[0]?.distance ?? Infinity,
  };
}

export function normalizeHandResults(result, model) {
  const landmarks = Array.isArray(result?.landmarks) ? result.landmarks : [];
  return landmarks.slice(0, 2).map((points, index) => {
    const handedness = getHandedness(result, index);
    const feature = normalizeLandmarks(points, handedness);
    const classification = classifyFeature(feature, model);
    return {
      index,
      handedness,
      categoryName: classification.categoryName,
      score: classification.score,
      label: classification.label,
    };
  });
}

export function sortHandResults(hands) {
  const order = { Left: 0, Right: 1, Unknown: 2 };
  return [...hands].sort((a, b) => (order[a.handedness] ?? 2) - (order[b.handedness] ?? 2) || a.index - b.index);
}
