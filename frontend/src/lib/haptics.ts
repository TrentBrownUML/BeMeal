/**
 * Tiny tap feedback. Supported on Android Chrome; a no-op elsewhere (iOS).
 * Always fails silently so it can be sprinkled into navigation handlers.
 */
export function tapHaptic(duration = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(duration);
    }
  } catch {
    // Vibration is a progressive enhancement.
  }
}
