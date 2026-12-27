import { describe, expect, it } from 'vitest';
import { measureHand } from '@/features/gestures/geometry';
import { PinchCalibration } from '@/features/gestures/PinchCalibration';
import { classifyPose, PoseStabiliser } from '@/features/gestures/poses';
import { pinchFromMeasurements, tuneGestures } from '@/features/gestures/tuning';
import { recordedWorld, type RecordedPose } from './hands';

const POSES: RecordedPose[] = ['point', 'palm', 'pinch', 'fist'];

describe('classifyPose', () => {
  it.each([0.2, 0.5, 0.8])('recognises each recorded pose at sensitivity %s', (sensitivity) => {
    const tuning = tuneGestures(sensitivity);
    for (const pose of POSES) {
      expect(classifyPose(measureHand(recordedWorld(pose)), tuning, 'none')).toBe(pose);
    }
  });

  it('releases a pinch later than it engages', () => {
    const tuning = tuneGestures(0.5);
    const between = (tuning.pinch.engage + tuning.pinch.release) / 2;
    const shape = {
      extension: { index: 0.6, middle: 0.6, ring: 0.6, pinky: 0.6 },
      pinchRatio: between,
    };
    expect(classifyPose(shape, tuning, 'none')).not.toBe('pinch');
    expect(classifyPose(shape, tuning, 'pinch')).toBe('pinch');
  });
});

describe('PoseStabiliser', () => {
  it('ignores a pose that lasts a single frame', () => {
    const stabiliser = new PoseStabiliser();
    stabiliser.update('none', 0);
    stabiliser.update('fist', 33);
    expect(stabiliser.update('none', 66)).toBe('none');
    expect(stabiliser.update('none', 400)).toBe('none');
  });

  it('accepts a held pose and tolerates one dropped frame', () => {
    const stabiliser = new PoseStabiliser();
    for (let t = 0; t <= 300; t += 33) stabiliser.update('palm', t);
    expect(stabiliser.stable).toBe('palm');
    stabiliser.update('none', 330);
    expect(stabiliser.update('palm', 363)).toBe('palm');
  });
});

describe('pinch calibration', () => {
  it('places thresholds between the measured poses', () => {
    const calibration = new PinchCalibration();
    for (let i = 0; i < 24; i++) calibration.addSample(1.2);
    expect(calibration.step).toBe('pinch');
    for (let i = 0; i < 24; i++) calibration.addSample(i === 5 ? 0.7 : 0.3);
    expect(calibration.step).toBe('done');
    const { engage, release } = calibration.result ?? { engage: 0, release: 0 };
    expect(engage).toBeGreaterThan(0.3);
    expect(release).toBeGreaterThan(engage);
    expect(release).toBeLessThan(1.2);
  });

  it('does not count open fingers as a pinch', () => {
    const calibration = new PinchCalibration();
    for (let i = 0; i < 24; i++) calibration.addSample(1.2);
    for (let i = 0; i < 100; i++) calibration.addSample(1.1);
    expect(calibration.step).toBe('pinch');
    expect(calibration.progress).toBe(0);
  });

  it('rejects measurements that are too close together', () => {
    expect(pinchFromMeasurements(0.6, 0.5)).toBeNull();
  });
});
