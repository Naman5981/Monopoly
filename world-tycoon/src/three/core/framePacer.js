/**
 * Follow the display's requestAnimationFrame cadence. Above 100 Hz, render
 * every N callbacks so there is a consistent number of refreshes per frame.
 */
export function createFramePacer() {
  const intervals = new Float64Array(9);
  let previousTime = null;
  let samples = 0;
  let stride = 1;
  let skipped = 0;

  return function shouldRender(timestamp) {
    const interval = previousTime === null ? 0 : timestamp - previousTime;
    previousTime = timestamp;

    if (interval > 100) {
      samples = 0;
      skipped = 0;
      return true;
    }

    if (interval > 0) {
      intervals[samples++] = interval;
      if (samples === intervals.length) {
        intervals.sort();
        const median = intervals[4];
        // Allow modest timestamp jitter on displays running close to 100 Hz.
        const nextStride = Math.max(1, Math.ceil(1000 / (median * 102)));
        if (nextStride !== stride) skipped = 0;
        stride = nextStride;
        samples = 0;
      }
    }

    if (skipped > 0) {
      skipped--;
      return false;
    }

    skipped = stride - 1;
    return true;
  };
}
