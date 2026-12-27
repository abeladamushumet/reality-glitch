import { describe, expect, it } from 'vitest';
import { FINGERS, handSize, measureHand, pinchRatio } from '@/features/gestures/geometry';
import { recordedWorld } from './hands';

describe('finger extension on recorded hands', () => {
  it('reads every finger as straight in an open palm', () => {
    const { extension } = measureHand(recordedWorld('palm'));
    for (const finger of FINGERS) expect(extension[finger]).toBeGreaterThan(0.8);
  });

  it('reads every finger as folded in a fist', () => {
    const { extension } = measureHand(recordedWorld('fist'));
    for (const finger of FINGERS) expect(extension[finger]).toBeLessThan(0.25);
  });

  it('separates the raised index finger from the others', () => {
    const { extension } = measureHand(recordedWorld('point'));
    expect(extension.index).toBeGreaterThan(0.8);
    expect(Math.max(extension.middle, extension.ring, extension.pinky)).toBeLessThan(0.25);
  });
});

describe('pinch ratio', () => {
  it('is small when thumb and index touch, large when the hand is open', () => {
    expect(pinchRatio(recordedWorld('pinch'))).toBeLessThan(0.42);
    expect(pinchRatio(recordedWorld('palm'))).toBeGreaterThan(0.8);
  });

  it('does not depend on the size of the hand', () => {
    const hand = recordedWorld('pinch');
    const larger = hand.map((value) => value * 1.7);
    expect(handSize(larger)).toBeCloseTo(handSize(hand) * 1.7, 5);
    expect(pinchRatio(larger)).toBeCloseTo(pinchRatio(hand), 5);
  });

  it('survives a degenerate hand without dividing by zero', () => {
    const shape = measureHand(new Float32Array(63));
    expect(Number.isFinite(shape.pinchRatio)).toBe(true);
    expect(shape.extension.index).toBe(0);
  });
});
