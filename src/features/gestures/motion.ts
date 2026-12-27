import type { Point } from '@/lib/math';
import type { GestureTuning } from './tuning';

interface Sample extends Point {
  time: number;
}

const SWIPE_WINDOW_MS = 340;
const SWIPE_COOLDOWN_MS = 1000;
/** Horizontal travel must dominate vertical travel by this factor. */
const SWIPE_STRAIGHTNESS = 1.8;

/** Detects a fast, mostly horizontal sweep of one palm. */
export class SwipeDetector {
  private samples: Sample[] = [];
  private coolUntil = 0;
  /** Palm speed in frame widths per second. */
  speed = 0;

  update(palm: Point, timeMs: number, aspect: number, tuning: GestureTuning) {
    const sample = { x: palm.x, y: palm.y / aspect, time: timeMs };
    const previous = this.samples.at(-1);
    if (previous && timeMs > previous.time) {
      const travelled = Math.hypot(sample.x - previous.x, sample.y - previous.y);
      this.speed = travelled / ((timeMs - previous.time) / 1000);
    }
    this.samples.push(sample);
    this.samples = this.samples.filter((s) => timeMs - s.time <= SWIPE_WINDOW_MS);
    if (timeMs < this.coolUntil) return null;

    // Compare against every sample in the window, so a slow wind-up does not dilute the sweep.
    for (const start of this.samples) {
      const seconds = (timeMs - start.time) / 1000;
      if (seconds < 0.06) break;
      const dx = sample.x - start.x;
      const dy = sample.y - start.y;
      if (Math.abs(dx) < tuning.swipeDistance) continue;
      if (Math.abs(dx) / seconds < tuning.swipeSpeed) continue;
      if (Math.abs(dx) < Math.abs(dy) * SWIPE_STRAIGHTNESS) continue;
      // The cooldown also swallows the return stroke, which would read as the opposite swipe.
      this.coolUntil = timeMs + SWIPE_COOLDOWN_MS;
      this.samples = [];
      return dx < 0 ? 'swipe-left' : 'swipe-right';
    }
    return null;
  }
}

const SPREAD_WINDOW_MS = 650;
const SPREAD_COOLDOWN_MS = 1500;

/** Detects two hands pulling apart. Two hands merely being visible never triggers it. */
export class SpreadDetector {
  private samples: { time: number; left: number; right: number }[] = [];
  private coolUntil = 0;

  update(a: Point, b: Point, timeMs: number, tuning: GestureTuning): Point | null {
    const left = Math.min(a.x, b.x);
    const right = Math.max(a.x, b.x);
    this.samples.push({ time: timeMs, left, right });
    this.samples = this.samples.filter((s) => timeMs - s.time <= SPREAD_WINDOW_MS);
    if (timeMs < this.coolUntil) return null;

    for (const start of this.samples) {
      const leftTravel = start.left - left;
      const rightTravel = right - start.right;
      const growth = leftTravel + rightTravel;
      // Both hands have to do a fair share, otherwise this is one hand waving past the other.
      const balanced = Math.min(leftTravel, rightTravel) > growth * 0.22;
      if (growth > tuning.spreadDistance && balanced) {
        this.reset();
        this.coolUntil = timeMs + SPREAD_COOLDOWN_MS;
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      }
    }
    return null;
  }

  reset() {
    this.samples = [];
  }
}
