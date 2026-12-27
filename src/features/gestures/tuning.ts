import { lerp } from '@/lib/math';

export interface PinchThresholds {
  engage: number;
  release: number;
}

export const DEFAULT_PINCH: PinchThresholds = { engage: 0.42, release: 0.62 };

export interface GestureTuning {
  pinch: PinchThresholds;
  /** Extension above this counts as straight. */
  straight: number;
  /** Extension below this counts as folded. */
  folded: number;
  /** Swipe distance in frame widths, and speed in frame widths per second. */
  swipeDistance: number;
  swipeSpeed: number;
  /** How much further apart two hands must get, in frame widths. */
  spreadDistance: number;
}

/** @param sensitivity 0 = deliberate gestures only, 1 = reacts to small movements. */
export function tuneGestures(sensitivity: number, pinch = DEFAULT_PINCH): GestureTuning {
  return {
    pinch,
    straight: lerp(0.8, 0.5, sensitivity),
    folded: lerp(0.22, 0.48, sensitivity),
    swipeDistance: lerp(0.32, 0.16, sensitivity),
    swipeSpeed: lerp(1.3, 0.6, sensitivity),
    spreadDistance: lerp(0.32, 0.16, sensitivity),
  };
}

/** Places personal pinch thresholds between the measured open and closed gaps. */
export function pinchFromMeasurements(open: number, closed: number): PinchThresholds | null {
  const range = open - closed;
  // Too little difference means the hand was not read properly in one of the two poses.
  if (range < 0.25) return null;
  return { engage: closed + range * 0.28, release: closed + range * 0.48 };
}
