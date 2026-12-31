export type GrayFrame = { width: number; height: number; data: Uint8ClampedArray };
export type Point = { x: number; y: number; time: number; confidence: number };

function patch(frame: GrayFrame, x: number, y: number, radius: number): number[] | null {
  x = Math.round(x); y = Math.round(y);
  if (x < radius || y < radius || x >= frame.width - radius || y >= frame.height - radius) return null;
  const values = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) values.push(frame.data[(y + dy) * frame.width + x + dx]);
  return values;
}

export function trackBar(previous: GrayFrame, next: GrayFrame, point: { x: number; y: number }, searchRadius = 20) {
  if (previous.width !== next.width || previous.height !== next.height) throw new Error("Frame sizes must match.");
  const reference = patch(previous, point.x, point.y, 5);
  if (!reference) return null;
  const mean = reference.reduce((sum, value) => sum + value, 0) / reference.length;
  const centered = reference.map((value) => value - mean);
  const variance = centered.reduce((sum, value) => sum + value * value, 0);
  if (variance < 100) return null;
  let best = { x: point.x, y: point.y, confidence: -1 };
  for (let dy = -searchRadius; dy <= searchRadius; dy++) for (let dx = -searchRadius; dx <= searchRadius; dx++) {
    const sample = patch(next, point.x + dx, point.y + dy, 5);
    if (!sample) continue;
    const average = sample.reduce((sum, value) => sum + value, 0) / sample.length;
    let numerator = 0; let denominator = 0;
    for (let i = 0; i < sample.length; i++) { const value = sample[i] - average; numerator += centered[i] * value; denominator += value * value; }
    const confidence = denominator > 0 ? numerator / Math.sqrt(variance * denominator) : -1;
    if (confidence > best.confidence) best = { x: point.x + dx, y: point.y + dy, confidence };
  }
  return best.confidence >= .75 ? best : null;
}

export function measurePath(points: Point[], metersPerPixel?: number) {
  if (points.length < 2) return { horizontalPixels: 0, peakVerticalSpeed: null };
  const xs = points.map((point) => point.x);
  let peak = 0;
  for (let i = 1; i < points.length; i++) {
    const elapsed = points[i].time - points[i - 1].time;
    if (elapsed <= 0) continue;
    peak = Math.max(peak, Math.abs(points[i].y - points[i - 1].y) / elapsed);
  }
  return {
    horizontalPixels: Math.max(...xs) - Math.min(...xs),
    peakVerticalSpeed: metersPerPixel && metersPerPixel > 0 ? peak * metersPerPixel : null,
  };
}
