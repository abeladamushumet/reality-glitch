import { approach, type Point } from '@/lib/math';
import type { HandReading } from '@/features/gestures/GestureEngine';
import type { TrackedHand } from '@/features/vision/HandTracker';
import type { ParticleHand } from '@/graphics/ParticleSystem';

interface HandMotion extends ParticleHand {
  id: number;
}

/** Gestures are read in mirror view. An unmirrored picture needs x flipped back. */
export const toPicture = (point: Point, mirror: boolean): Point =>
  mirror ? point : { x: 1 - point.x, y: point.y };

/** Inference is slower than rendering, so hand positions glide between results. */
export class HandMotions {
  current: HandMotion[] = [];

  update(
    hands: readonly TrackedHand[],
    readings: readonly HandReading[],
    mirror: boolean,
    dt: number,
  ) {
    this.current = hands.map((hand) => {
      const target = toPicture(hand.palm, mirror);
      const previous = this.current.find((motion) => motion.id === hand.id);
      if (!previous) return { id: hand.id, ...target, vx: 0, vy: 0, force: 0 };
      const x = approach(previous.x, target.x, 0.045, dt);
      const y = approach(previous.y, target.y, 0.045, dt);
      const isPinching = readings.some((r) => r.id === hand.id && r.pose === 'pinch');
      return {
        id: hand.id,
        x,
        y,
        vx: approach(previous.vx, (x - previous.x) / dt, 0.05, dt),
        vy: approach(previous.vy, (y - previous.y) / dt, 0.05, dt),
        // A pinching hand attracts; pushing at the same time would cancel it out.
        force: approach(previous.force, isPinching ? 0 : 1, 0.15, dt),
      };
    });
    return this.current;
  }
}
