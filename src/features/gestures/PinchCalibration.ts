import { pinchFromMeasurements, type PinchThresholds } from './tuning';

export type CalibrationStep = 'open' | 'pinch' | 'done' | 'failed';

const SAMPLES_PER_STEP = 24;

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/**
 * Measures one person's thumb-to-index gap in two poses. Medians are used so a
 * few misread frames cannot skew the result.
 */
export class PinchCalibration {
  step: CalibrationStep = 'open';
  result: PinchThresholds | null = null;
  private samples: number[] = [];
  private openGap = 0;

  /** Progress through the current step, 0 to 1. */
  get progress() {
    return this.samples.length / SAMPLES_PER_STEP;
  }

  addSample(ratio: number) {
    if (this.step !== 'open' && this.step !== 'pinch') return;
    // Wait for the fingers to actually close before measuring the pinch.
    if (this.step === 'pinch' && ratio > this.openGap * 0.6) return;
    if (this.step === 'open' && ratio < 0.5) return;
    this.samples.push(ratio);
    if (this.samples.length < SAMPLES_PER_STEP) return;

    const measured = median(this.samples);
    this.samples = [];
    if (this.step === 'open') {
      this.openGap = measured;
      this.step = 'pinch';
    } else {
      this.result = pinchFromMeasurements(this.openGap, measured);
      this.step = this.result ? 'done' : 'failed';
    }
  }
}
