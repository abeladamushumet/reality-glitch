export interface QualityTier {
  id: 'high' | 'balanced' | 'light' | 'minimal';
  label: string;
  scale: number;
  particles: number;
  /** Minimum milliseconds between hand inferences. */
  inferenceInterval: number;
  /** Segment every nth inferred frame. */
  segmentEvery: number;
}

export const QUALITY_TIERS: readonly QualityTier[] = [
  {
    id: 'high',
    label: 'High',
    scale: 1,
    particles: 110_000,
    inferenceInterval: 33,
    segmentEvery: 1,
  },
  {
    id: 'balanced',
    label: 'Balanced',
    scale: 0.8,
    particles: 56_000,
    inferenceInterval: 33,
    segmentEvery: 1,
  },
  {
    id: 'light',
    label: 'Light',
    scale: 0.6,
    particles: 26_000,
    inferenceInterval: 50,
    segmentEvery: 2,
  },
  {
    id: 'minimal',
    label: 'Minimal',
    scale: 0.45,
    particles: 11_000,
    inferenceInterval: 66,
    segmentEvery: 2,
  },
];
export type QualityChoice = 'auto' | QualityTier['id'];

/** Slower than this (about 42 FPS) and quality drops. */
const SLOW_FRAME_MS = 24;
/** Faster than this (about 54 FPS) counts as headroom. */
const FAST_FRAME_MS = 18.5;
const SLOW_SECONDS = 1.5;
const FAST_SECONDS = 12;
/** Compiling shaders and loading models stalls the first frames and says nothing about speed. */
const WARM_UP_SECONDS = 3;

/**
 * Lowers quality quickly when frames run late and raises it slowly when there
 * is headroom. A tier that failed once is not retried, which prevents endless
 * switching between two levels.
 */
export class QualityGovernor {
  private index: number;
  private ceiling = 0;
  private slow = 0;
  private fast = 0;
  private warmUp = WARM_UP_SECONDS;

  constructor(
    private choice: QualityChoice = 'auto',
    startAt = 1,
  ) {
    this.index = startAt;
    this.choose(choice);
  }

  get tier(): QualityTier {
    return QUALITY_TIERS[this.index] ?? (QUALITY_TIERS[0] as QualityTier);
  }

  choose(choice: QualityChoice) {
    this.choice = choice;
    if (choice !== 'auto') this.index = QUALITY_TIERS.findIndex((tier) => tier.id === choice);
    this.ceiling = 0;
    this.settle();
  }

  /** @param locked keeps the current tier, e.g. while recording. Returns true on a change. */
  update(frameMs: number, locked: boolean) {
    const dt = Math.min(frameMs, 250) / 1000;
    if (this.choice !== 'auto' || locked) return false;
    if (this.warmUp > 0) {
      this.warmUp -= dt;
      return false;
    }
    this.slow = frameMs > SLOW_FRAME_MS ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    this.fast = frameMs < FAST_FRAME_MS ? this.fast + dt : Math.max(0, this.fast - dt * 4);

    if (this.slow > SLOW_SECONDS && this.index < QUALITY_TIERS.length - 1) {
      this.index++;
      this.ceiling = this.index;
      this.settle();
      return true;
    }
    if (this.fast > FAST_SECONDS && this.index > this.ceiling) {
      this.index--;
      this.settle();
      return true;
    }
    return false;
  }

  private settle() {
    this.slow = this.fast = 0;
    this.warmUp = WARM_UP_SECONDS;
  }
}
