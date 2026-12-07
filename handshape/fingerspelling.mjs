// The source dataset normalizes the two axes independently about the wrist.
export function classifyKana(points, model) {
  if (points?.length !== 21) return null;
  const x = points.map(p => p.x - points[0].x);
  const y = points.map(p => p.y - points[0].y);
  const width = Math.max(...x.map(Math.abs));
  const height = Math.max(...y.map(Math.abs));
  if (!(width > 0 && height > 0)) return null;
  for (let i = 0; i < 21; i++) {
    x[i] /= width;
    y[i] /= height;
  }

  const errors = model.centers.map(centers => {
    let minimum = Infinity;
    for (const center of centers) {
      let horizontal = 0, reflected = 0, vertical = 0;
      for (let i = 0; i < 21; i++) {
        horizontal += (x[i] - center[i]) ** 2;
        reflected += (x[i] + center[i]) ** 2;
        vertical += (y[i] - center[21 + i]) ** 2;
      }
      minimum = Math.min(minimum, (Math.min(horizontal, reflected) + vertical) / 42);
    }
    return minimum;
  });
  const nearest = Math.min(...errors);
  const index = errors.indexOf(nearest);
  if (index < 0 || nearest > model.radii[index]) return null;
  const weightSum = errors.reduce((sum, error) => sum + Math.exp((nearest - error) / model.temperature), 0);
  const score = 1 / weightSum;
  return score >= model.minConfidence ? { categoryName: model.labels[index], score } : null;
}
