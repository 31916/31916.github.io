export const ANGLE_LANDMARK_TRIPLETS = Object.freeze([
  [5, 0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4],
  [9, 0, 5], [0, 5, 6], [5, 6, 7], [6, 7, 8],
  [13, 0, 9], [0, 9, 10], [9, 10, 11], [10, 11, 12],
  [17, 0, 13], [0, 13, 14], [13, 14, 15], [14, 15, 16],
  [17, 0, 1], [0, 17, 18], [17, 18, 19], [18, 19, 20],
]);

const FEATURE_COUNT = ANGLE_LANDMARK_TRIPLETS.length;

function finitePoint(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export function calculateJointAngles(points) {
  if (!Array.isArray(points) || points.length !== 21 || !points.every(finitePoint)) return null;
  const angles = [];
  for (const [firstIndex, centerIndex, lastIndex] of ANGLE_LANDMARK_TRIPLETS) {
    const first = points[firstIndex];
    const center = points[centerIndex];
    const last = points[lastIndex];
    const firstLength = distanceBetween(first, center);
    const secondLength = distanceBetween(center, last);
    if (firstLength === 0 || secondLength === 0) return null;
    const oppositeLength = distanceBetween(first, last);
    const cosine = (
      firstLength ** 2 + secondLength ** 2 - oppositeLength ** 2
    ) / (2 * firstLength * secondLength);
    const angle = Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
    if (!Number.isFinite(angle)) return null;
    angles.push(angle);
  }
  return angles;
}

export function isValidFeature(feature) {
  return Array.isArray(feature)
    && feature.length === FEATURE_COUNT
    && feature.every((value) => Number.isFinite(value) && value >= 0 && value <= 180);
}

export function featureDistance(first, second) {
  if (!isValidFeature(first) || !isValidFeature(second)) return Number.POSITIVE_INFINITY;
  const squared = first.reduce((total, value, index) => {
    const normalizedDifference = (value - second[index]) / 180;
    return total + normalizedDifference ** 2;
  }, 0);
  return Math.sqrt(squared / FEATURE_COUNT);
}

export function averageFeatures(features) {
  const valid = features.filter(isValidFeature);
  if (!valid.length) return null;
  return Array.from({ length: FEATURE_COUNT }, (_, index) => (
    valid.reduce((total, feature) => total + feature[index], 0) / valid.length
  ));
}

export function classifyHandshape(feature, samples, options = {}) {
  const {
    samplesPerLabel = 5,
    sigma = 0.12,
    maximumDistance = 0.23,
    minimumSimilarity = 0.42,
  } = options;
  if (!isValidFeature(feature) || !Array.isArray(samples)) return null;

  const grouped = new Map();
  for (const sample of samples) {
    const label = typeof sample?.label === "string" ? sample.label.trim() : "";
    if (!label || !isValidFeature(sample.angles)) continue;
    const distances = grouped.get(label) ?? [];
    distances.push(featureDistance(feature, sample.angles));
    grouped.set(label, distances);
  }
  if (grouped.size < 2) return null;

  const labelScores = [];
  for (const [label, distances] of grouped) {
    distances.sort((first, second) => first - second);
    const selected = distances.slice(0, Math.max(1, samplesPerLabel));
    const kernel = selected.reduce((total, distance) => {
      const exponent = Math.min((distance ** 2) / (2 * sigma ** 2), 50);
      return total + Math.exp(-exponent);
    }, 0) / selected.length;
    labelScores.push({ label, kernel, distance: selected[0] });
  }

  const totalKernel = labelScores.reduce((total, entry) => total + entry.kernel, 0);
  const ranked = labelScores
    .map((entry) => {
      const share = totalKernel > 0 ? entry.kernel / totalKernel : 0;
      const proximity = Math.max(0, 1 - entry.distance / 0.32);
      return { ...entry, similarity: share * proximity };
    })
    .sort((first, second) => second.similarity - first.similarity);
  const winner = ranked[0];
  return {
    label: winner.label,
    similarity: winner.similarity,
    distance: winner.distance,
    recognized: winner.distance <= maximumDistance && winner.similarity >= minimumSimilarity,
    ranking: ranked.map(({ label, similarity, distance }) => ({ label, similarity, distance })),
  };
}

export function validateCalibration(value) {
  if (!value || typeof value !== "object" || value.schema !== "handshape-calibration-v1") {
    throw new TypeError("Unsupported calibration format");
  }
  if (!Array.isArray(value.samples) || value.samples.length > 1200) {
    throw new TypeError("Calibration samples are missing or too large");
  }
  const samples = value.samples.map((sample) => {
    const label = typeof sample?.label === "string" ? sample.label.trim() : "";
    if (!label || label.length > 32 || !isValidFeature(sample.angles)) {
      throw new TypeError("Calibration contains an invalid sample");
    }
    return { label, angles: sample.angles.map(Number) };
  });
  return { schema: "handshape-calibration-v1", samples };
}
