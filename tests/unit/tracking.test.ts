import { describe, expect, it } from 'vitest';
import { HandTracker } from '@/features/vision/HandTracker';
import { OneEuroFilter } from '@/features/vision/OneEuroFilter';
import { rawHand } from './hands';

describe('OneEuroFilter', () => {
  it('removes most of the jitter from a still point', () => {
    const filter = new OneEuroFilter();
    let largest = 0;
    for (let i = 0; i < 90; i++) {
      const noisy = 0.5 + (i % 2 ? 0.004 : -0.004);
      const [value = 0] = filter.filter(new Float32Array([noisy]), i * 33);
      if (i > 30) largest = Math.max(largest, Math.abs(value - 0.5));
    }
    expect(largest).toBeLessThan(0.002);
  });

  it('keeps up with fast movement', () => {
    const filter = new OneEuroFilter();
    let value = 0;
    for (let i = 0; i <= 10; i++)
      value = filter.filter(new Float32Array([i * 0.05]), i * 33)[0] ?? 0;
    expect(0.5 - value).toBeLessThan(0.05);
  });
});

describe('HandTracker', () => {
  it('converts to mirror view, where your left is on the left', () => {
    const [hand] = new HandTracker().update([rawHand('palm', { x: 0.9, y: 0.4 })], 0);
    expect(hand?.palm.x).toBeCloseTo(0.1);
    expect(hand?.palm.y).toBeCloseTo(0.4);
  });

  it('keeps identities when the model reports hands in another order', () => {
    const tracker = new HandTracker();
    const right = () => rawHand('palm', { x: 0.2, y: 0.5 }, 'Right');
    const left = () => rawHand('palm', { x: 0.8, y: 0.5 }, 'Left');
    const before = new Map(tracker.update([right(), left()], 0).map((h) => [h.handedness, h.id]));
    const after = new Map(tracker.update([left(), right()], 33).map((h) => [h.handedness, h.id]));
    expect(after).toEqual(before);
  });

  it('bridges short gaps, then forgets the hand', () => {
    const tracker = new HandTracker();
    tracker.update([rawHand('palm', { x: 0.5, y: 0.5 })], 0);
    expect(tracker.update([], 200)).toHaveLength(1);
    expect(tracker.update([], 300)).toHaveLength(0);
  });
});
