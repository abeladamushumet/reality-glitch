/** Events per second over a sliding window, without allocating per event. */
export class RateMeter {
  private readonly times: Float64Array;
  private next = 0;
  private count = 0;

  constructor(windowSize = 60) {
    this.times = new Float64Array(windowSize);
  }

  mark(timeMs: number) {
    this.times[this.next] = timeMs;
    this.next = (this.next + 1) % this.times.length;
    this.count = Math.min(this.count + 1, this.times.length);
  }

  rate(nowMs: number) {
    if (this.count < 2) return 0;
    const oldest =
      this.times[(this.next - this.count + this.times.length) % this.times.length] ?? 0;
    const newest = this.times[(this.next - 1 + this.times.length) % this.times.length] ?? 0;
    // A stalled source should read as zero rather than its last healthy rate.
    if (nowMs - newest > 1500) return 0;
    return newest > oldest ? ((this.count - 1) * 1000) / (newest - oldest) : 0;
  }

  reset() {
    this.count = 0;
  }
}

/** Exponential moving average for timings shown in the diagnostics. */
export class Average {
  value = 0;

  add(sample: number, weight = 0.1) {
    this.value = this.value === 0 ? sample : this.value + (sample - this.value) * weight;
  }
}
