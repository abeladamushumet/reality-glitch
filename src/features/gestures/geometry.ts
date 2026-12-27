import { smoothstep } from '@/lib/math';
import { HAND } from '@/features/vision/landmarks';

export type FingerName = 'index' | 'middle' | 'ring' | 'pinky';
export const FINGERS: readonly FingerName[] = ['index', 'middle', 'ring', 'pinky'];

export interface HandShape {
  /** 0 = folded into the palm, 1 = straight. */
  extension: Record<FingerName, number>;
  /** Thumb-to-index gap divided by hand size, so distance from the camera does not matter. */
  pinchRatio: number;
}

function distance(points: Float32Array, a: number, b: number) {
  return Math.hypot(
    (points[a * 3] ?? 0) - (points[b * 3] ?? 0),
    (points[a * 3 + 1] ?? 0) - (points[b * 3 + 1] ?? 0),
    (points[a * 3 + 2] ?? 0) - (points[b * 3 + 2] ?? 0),
  );
}

/** Cosine of the angle between segment a→b and segment c→d. */
function alignment(points: Float32Array, a: number, b: number, c: number, d: number) {
  let dot = 0;
  for (let axis = 0; axis < 3; axis++) {
    const first = (points[b * 3 + axis] ?? 0) - (points[a * 3 + axis] ?? 0);
    const second = (points[d * 3 + axis] ?? 0) - (points[c * 3 + axis] ?? 0);
    dot += first * second;
  }
  const lengths = distance(points, a, b) * distance(points, c, d);
  return lengths > 0 ? dot / lengths : 0;
}

/**
 * Combines two cues. The knuckle and fingertip segments point the same way when
 * a finger is straight, and a folded fingertip sits closer to the wrist than its
 * middle joint. Either cue alone misreads some angles; both must agree.
 */
export function fingerExtension(world: Float32Array, finger: FingerName) {
  const [knuckle, middle, end, tip] = HAND[finger];
  const straightness = smoothstep(0, 0.8, alignment(world, knuckle, middle, end, tip));
  const reach =
    distance(world, HAND.wrist, tip) / Math.max(distance(world, HAND.wrist, middle), 1e-5);
  return Math.min(straightness, smoothstep(0.88, 1.14, reach));
}

export const handSize = (world: Float32Array) => distance(world, HAND.wrist, HAND.middle[0]);

export function pinchRatio(world: Float32Array) {
  return distance(world, HAND.thumb[3], HAND.index[3]) / Math.max(handSize(world), 1e-5);
}

export function measureHand(world: Float32Array): HandShape {
  return {
    extension: {
      index: fingerExtension(world, 'index'),
      middle: fingerExtension(world, 'middle'),
      ring: fingerExtension(world, 'ring'),
      pinky: fingerExtension(world, 'pinky'),
    },
    pinchRatio: pinchRatio(world),
  };
}
