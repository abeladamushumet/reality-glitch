const TWO_PI = Math.PI * 2;
const smoothingFactor = (cutoff: number, dt: number) => {
  const r = TWO_PI * cutoff * dt;
  return r / (r + 1);
};

/**
 * One Euro filter (Casiez et al., 2012) over a packed array of values. It
 * smooths heavily when the hand is still, where jitter is visible, and lightly
 * when it moves fast, where lag is visible.
 */
export class OneEuroFilter {
  private values: Float32Array | null = null;
  private speeds: Float32Array | null = null;
  private lastTime = 0;

  constructor(
    private readonly minCutoff = 1.6,
    private readonly beta = 14,
    private readonly speedCutoff = 1.2,
  ) {}

  filter(input: Float32Array, timeMs: number): Float32Array {
    const dt = (timeMs - this.lastTime) / 1000;
    this.lastTime = timeMs;
    if (!this.values || !this.speeds || dt <= 0) {
      this.values ??= input.slice();
      this.speeds ??= new Float32Array(input.length);
      return this.values;
    }
    const speedAlpha = smoothingFactor(this.speedCutoff, dt);
    for (let i = 0; i < input.length; i++) {
      const previous = this.values[i] ?? 0;
      const target = input[i] ?? 0;
      const speed =
        (this.speeds[i] ?? 0) * (1 - speedAlpha) + ((target - previous) / dt) * speedAlpha;
      const alpha = smoothingFactor(this.minCutoff + this.beta * Math.abs(speed), dt);
      this.speeds[i] = speed;
      this.values[i] = previous + (target - previous) * alpha;
    }
    return this.values;
  }

  reset() {
    this.values = this.speeds = null;
  }
}
