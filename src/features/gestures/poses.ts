import type { HoldGesture } from './catalog';
import { FINGERS, type HandShape } from './geometry';
import type { GestureTuning } from './tuning';

export type Pose = HoldGesture | 'none';

/** Reads the pose of a single frame. `current` gives pinch its release hysteresis. */
export function classifyPose(shape: HandShape, tuning: GestureTuning, current: Pose): Pose {
  const { extension, pinchRatio } = shape;
  const others = [extension.middle, extension.ring, extension.pinky];

  const pinchLimit = current === 'pinch' ? tuning.pinch.release : tuning.pinch.engage;
  // In a fist the thumb also rests near the index tip, so a pinch needs an open finger.
  if (pinchRatio < pinchLimit && Math.max(...others) > 0.45) return 'pinch';

  const isFolded = (value: number) => value < tuning.folded;
  if (extension.index > tuning.straight && others.every(isFolded)) return 'point';
  if (FINGERS.every((finger) => isFolded(extension[finger]))) return 'fist';
  if (FINGERS.every((finger) => extension[finger] > tuning.straight)) return 'palm';
  return 'none';
}

/** How long a pose must be held before it counts. Pinching is precise, so it reacts fastest. */
const ENGAGE_MS: Record<HoldGesture, number> = { point: 150, palm: 220, fist: 190, pinch: 90 };
const RELEASE_MS = 160;

/** Turns noisy per-frame poses into a stable one. */
export class PoseStabiliser {
  stable: Pose = 'none';
  private candidate: Pose = 'none';
  private since = 0;

  update(pose: Pose, timeMs: number): Pose {
    if (pose !== this.candidate) {
      this.candidate = pose;
      this.since = timeMs;
    }
    if (this.candidate !== this.stable) {
      const required = this.candidate === 'none' ? RELEASE_MS : ENGAGE_MS[this.candidate];
      if (timeMs - this.since >= required) this.stable = this.candidate;
    }
    return this.stable;
  }
}
