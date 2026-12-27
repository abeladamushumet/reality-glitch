import { describe, expect, it } from 'vitest';
import { EffectDirector } from '@/features/effects/EffectDirector';
import { GestureEngine, type GestureEvent } from '@/features/gestures/GestureEngine';
import type { TrackedHand } from '@/features/vision/HandTracker';
import { trackedHand } from '../unit/hands';

/** Feeds hands at 30 readings per second into the engine and on to the director. */
function perform(durationMs: number, handsAt: (t: number) => TrackedHand[]) {
  const engine = new GestureEngine();
  const director = new EffectDirector(() => 48);
  const events: GestureEvent[] = [];
  let sawExplosion = false;
  for (let t = 0; t <= durationMs; t += 33) {
    for (const event of engine.update(handsAt(t), t, 16 / 9)) {
      events.push(event);
      director.handleGesture(event, 'reality-break');
    }
    const frame = director.update(0.033, {
      mode: 'reality-break',
      overrides: {},
      layers: {},
      intensity: 1,
      reduceMotion: false,
      reduceFlashing: false,
    });
    sawExplosion ||= frame.explosion !== null;
  }
  return {
    frame: director.frame,
    sawExplosion,
    names: events.map((e) => `${e.type} ${e.gesture}`),
  };
}

const CENTRE = { x: 0.6, y: 0.5 };

describe('recorded hands drive the right effect', () => {
  it('index finger starts one glitch and holds it', () => {
    const { names, frame } = perform(1500, () => [trackedHand('point', CENTRE)]);
    expect(names).toEqual(['start point']);
    expect(frame.amounts.tear).toBeGreaterThan(0.9);
  });

  it('open palm breaks the person up around the hand', () => {
    const { names, frame } = perform(2500, () => [trackedHand('palm', CENTRE)]);
    expect(names).toEqual(['start palm']);
    expect(frame.breakup).toBeGreaterThan(0.9);
  });

  it('pinch attracts particles to the fingertips', () => {
    const { names, frame } = perform(1000, () => [trackedHand('pinch', CENTRE)]);
    expect(names).toEqual(['start pinch']);
    expect(frame.attract).toBeGreaterThan(0.9);
    expect(frame.attractPoint.x).toBeCloseTo(CENTRE.x);
  });

  it('fist freezes', () => {
    expect(perform(800, () => [trackedHand('fist', CENTRE)]).frame.frozen).toBe(true);
  });

  it('swipes left to reverse and right to split the colours', () => {
    const across = (from: number, to: number) => (t: number) => [
      trackedHand('palm', { x: from + (to - from) * Math.min(1, t / 260), y: 0.5 }),
    ];
    const left = perform(330, across(0.8, 0.3));
    expect(left.names).toEqual(['trigger swipe-left']);
    expect(left.frame.reverse).not.toBeNull();
    const right = perform(330, across(0.2, 0.7));
    expect(right.names).toEqual(['trigger swipe-right']);
    expect(right.frame.rgbKick).toBeGreaterThan(0.5);
  });

  it('two hands pulling apart explode, without counting as swipes', () => {
    const { names, sawExplosion } = perform(600, (t) => {
      const travel = 0.28 * Math.min(1, t / 330);
      return [
        trackedHand('palm', { x: 0.42 - travel, y: 0.5 }, 1),
        trackedHand('palm', { x: 0.58 + travel, y: 0.5 }, 2),
      ];
    });
    expect(names).toContain('trigger spread');
    expect(names.join()).not.toContain('swipe');
    expect(sawExplosion).toBe(true);
  });

  it('ends a held gesture when the hand disappears', () => {
    const { names } = perform(1200, (t) => (t < 600 ? [trackedHand('point', CENTRE)] : []));
    expect(names).toEqual(['start point', 'end point']);
  });

  it('does nothing without hands', () => {
    expect(perform(1000, () => []).names).toEqual([]);
  });
});
