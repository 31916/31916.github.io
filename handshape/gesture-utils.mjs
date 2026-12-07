export const SUPPORTED_GESTURES = Object.freeze([
  "Closed_Fist",
  "Open_Palm",
  "Pointing_Up",
  "Thumb_Down",
  "Thumb_Up",
  "Victory",
  "ILoveYou",
]);

const SUPPORTED_SET = new Set(SUPPORTED_GESTURES);

export function normalizeGestureResults(result, threshold = 0.45) {
  const landmarks = Array.isArray(result?.landmarks) ? result.landmarks : [];
  const gestures = Array.isArray(result?.gestures) ? result.gestures : [];
  const handednesses = Array.isArray(result?.handedness)
    ? result.handedness
    : Array.isArray(result?.handednesses) ? result.handednesses : [];

  return landmarks.slice(0, 2).map((_, index) => {
    const gesture = gestures[index]?.[0];
    const handedness = handednesses[index]?.[0]?.categoryName;
    const score = Number.isFinite(gesture?.score) ? gesture.score : 0;
    const categoryName = SUPPORTED_SET.has(gesture?.categoryName) && score >= threshold
      ? gesture.categoryName
      : "None";

    return {
      index,
      handedness: handedness === "Left" || handedness === "Right" ? handedness : "Unknown",
      categoryName,
      score,
    };
  });
}

export function sortHandResults(hands) {
  const order = { Left: 0, Right: 1, Unknown: 2 };
  return [...hands].sort((a, b) => (order[a.handedness] ?? 2) - (order[b.handedness] ?? 2) || a.index - b.index);
}
