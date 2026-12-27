import { describe, expect, it } from 'vitest';
import { SpreadDetector, SwipeDetector } from '@/features/gestures/motion';
import { tuneGestures } from '@/features/gestures/tuning';

const tuning = tuneGestures(0.5);
const ASPECT = 16 / 9;

/** Moves a palm in a straight line at 30 readings per second and collects what was detected. */
function sweep(
  detector: SwipeDetector,
  from: [number, number],
  to: [number, number],
  startMs: number,
  durationMs: number,
) {
  const found: string[] = [];
  const steps = Math.round(durationMs / 33);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const palm = { x: from[0] + (to[0] - from[0]) * t, y: from[1] + (to[1] - from[1]) * t };
    const swipe = detector.update(palm, startMs + i * 33, ASPECT, tuning);
    if (swipe) found.push(swipe);
  }
  return found;
}

describe('SwipeDetector', () => {
  it('reports the direction of a quick sweep once', () => {
    expect(sweep(new SwipeDetector(), [0.8, 0.5], [0.3, 0.5], 0, 300)).toEqual(['swipe-left']);
    expect(sweep(new SwipeDetector(), [0.2, 0.5], [0.7, 0.5], 0, 300)).toEqual(['swipe-right']);
  });

  it('ignores slow movement', () => {
    expect(sweep(new SwipeDetector(), [0.8, 0.5], [0.3, 0.5], 0, 2500)).toEqual([]);
  });

  it('ignores vertical and diagonal movement', () => {
    expect(sweep(new SwipeDetector(), [0.5, 0.9], [0.5, 0.1], 0, 300)).toEqual([]);
    expect(sweep(new SwipeDetector(), [0.7, 0.9], [0.4, 0.2], 0, 300)).toEqual([]);
  });

  it('does not read the return stroke as the opposite swipe', () => {
    const detector = new SwipeDetector();
    expect(sweep(detector, [0.8, 0.5], [0.3, 0.5], 0, 300)).toEqual(['swipe-left']);
    expect(sweep(detector, [0.3, 0.5], [0.8, 0.5], 400, 300)).toEqual([]);
    expect(sweep(detector, [0.8, 0.5], [0.3, 0.5], 1900, 300)).toEqual(['swipe-left']);
  });
});

describe('SpreadDetector', () => {
  const run = (positions: (t: number) => [number, number], durationMs: number) => {
    const detector = new SpreadDetector();
    let count = 0;
    for (let t = 0; t <= durationMs; t += 33) {
      const [left, right] = positions(t / durationMs);
      if (detector.update({ x: left, y: 0.5 }, { x: right, y: 0.5 }, t, tuning)) count++;
    }
    return count;
  };

  it('fires once when two hands pull apart', () => {
    expect(run((t) => [0.45 - 0.25 * t, 0.55 + 0.25 * t], 400)).toBe(1);
  });

  it('does not fire for two hands that are only visible', () => {
    expect(run((t) => [0.2 + 0.01 * Math.sin(t * 40), 0.8], 2000)).toBe(0);
  });

  it('does not fire when hands come together or only one of them moves', () => {
    expect(run((t) => [0.2 + 0.25 * t, 0.8 - 0.25 * t], 400)).toBe(0);
    expect(run((t) => [0.4, 0.5 + 0.45 * t], 400)).toBe(0);
  });
});
