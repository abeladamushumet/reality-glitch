import type { Point } from '@/lib/math';
import type { TrackedHand } from '@/features/vision/HandTracker';
import type { RawHand } from '@/features/vision/landmarks';
import { RECORDED_HANDS } from './fixtures';

export type RecordedPose = keyof typeof RECORDED_HANDS;

export const recordedWorld = (pose: RecordedPose) => new Float32Array(RECORDED_HANDS[pose]);

/** A tracked hand whose 21 image points all sit on the palm. */
export function trackedHand(pose: RecordedPose, palm: Point, id = 1): TrackedHand {
  const image = new Float32Array(63);
  for (let i = 0; i < 21; i++) image.set([palm.x, palm.y, 0], i * 3);
  return {
    id,
    handedness: 'Right',
    score: 0.95,
    image,
    world: recordedWorld(pose),
    palm,
    firstSeen: 0,
    lastSeen: 0,
  };
}

/** Raw model output, in the camera's unmirrored coordinates. */
export function rawHand(pose: RecordedPose, palm: Point, handedness: 'Left' | 'Right' = 'Right') {
  const { image, world } = trackedHand(pose, palm);
  return { image, world, handedness, score: 0.95 } satisfies RawHand;
}
