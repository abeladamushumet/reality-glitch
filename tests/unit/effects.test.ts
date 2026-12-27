import { describe, expect, it } from 'vitest';
import { ChaosSequencer } from '@/features/effects/ChaosSequencer';
import {
  EffectDirector,
  MIN_REVERSE_FRAMES,
  type DirectorSettings,
} from '@/features/effects/EffectDirector';
import { MODES, type ModeId } from '@/features/effects/modes';
import { EFFECT_KEYS } from '@/features/effects/params';

const settings = (mode: ModeId, extra: Partial<DirectorSettings> = {}): DirectorSettings => ({
  mode,
  overrides: {},
  layers: {},
  intensity: 1,
  reduceMotion: false,
  reduceFlashing: false,
  ...extra,
});

function run(director: EffectDirector, seconds: number, config: DirectorSettings) {
  for (let t = 0; t < seconds; t += 1 / 60) director.update(1 / 60, config);
  return director.frame;
}

const POINT = { x: 0.7, y: 0.4 };

describe('modes', () => {
  it('has eight modes with different resting looks', () => {
    expect(MODES).toHaveLength(8);
    const looks = MODES.filter(({ id }) => id !== 'chaos' && id !== 'clean').map(({ base }) =>
      JSON.stringify(base),
    );
    expect(new Set(looks).size).toBe(looks.length);
  });

  it('leaves the clean camera untouched whatever else is set', () => {
    const director = new EffectDirector(() => 48);
    expect(director.press('explode', 'clean')).toBe('ignored');
    const frame = run(director, 1, settings('clean', { layers: { noise: 1, tear: 1 } }));
    for (const key of EFFECT_KEYS) expect(frame.amounts[key]).toBeLessThan(0.01);
  });
});

describe('EffectDirector', () => {
  it('keeps amounts inside 0 to 1 when everything is turned up', () => {
    const director = new EffectDirector(() => 48);
    director.press('glitch', 'reality-break');
    const layers = Object.fromEntries(EFFECT_KEYS.map((key) => [key, 1]));
    const { amounts } = run(director, 1, settings('reality-break', { layers }));
    for (const key of EFFECT_KEYS) {
      expect(amounts[key]).toBeGreaterThanOrEqual(0);
      expect(amounts[key]).toBeLessThanOrEqual(1);
    }
  });

  it('glitches while the finger is up and settles after it goes down', () => {
    const director = new EffectDirector(() => 48);
    const config = settings('reality-break');
    const resting = run(director, 2, config).amounts.tear;
    director.handleGesture({ type: 'start', gesture: 'point', point: POINT }, 'reality-break');
    expect(run(director, 3, config).amounts.tear).toBeGreaterThan(resting + 0.5);
    director.handleGesture({ type: 'end', gesture: 'point', point: POINT }, 'reality-break');
    expect(run(director, 3, config).amounts.tear).toBeCloseTo(resting, 1);
  });

  it('breaks up from the hand and reassembles after letting go', () => {
    const director = new EffectDirector(() => 48);
    const config = settings('reality-break');
    director.handleGesture({ type: 'start', gesture: 'palm', point: POINT }, 'reality-break');
    expect(run(director, 3, config).breakup).toBeGreaterThan(0.95);
    expect(director.frame.breakupOrigin).toEqual(POINT);
    director.handleGesture({ type: 'end', gesture: 'palm', point: POINT }, 'reality-break');
    expect(run(director, 1, config).breakup).toBeGreaterThan(0.9);
    expect(run(director, 8, config).breakup).toBeLessThan(0.01);
  });

  it('thaws on an open palm without breaking up', () => {
    const director = new EffectDirector(() => 48);
    const config = settings('reality-break');
    director.handleGesture({ type: 'start', gesture: 'fist', point: POINT }, 'reality-break');
    expect(run(director, 1, config).frozen).toBe(true);
    director.handleGesture({ type: 'end', gesture: 'fist', point: POINT }, 'reality-break');
    expect(run(director, 1, config).frozen).toBe(true);
    director.handleGesture({ type: 'start', gesture: 'palm', point: POINT }, 'reality-break');
    const frame = run(director, 1, config);
    expect(frame.frozen).toBe(false);
    expect(frame.breakup).toBe(0);
  });

  it('toggles freezing from the button', () => {
    const director = new EffectDirector(() => 48);
    director.press('freeze', 'matrix');
    expect(director.frame.frozen).toBe(true);
    director.press('freeze', 'matrix');
    expect(director.frame.frozen).toBe(false);
  });

  it('captures the person instead of freezing everything in Frozen Moment', () => {
    const director = new EffectDirector(() => 48);
    director.press('freeze', 'frozen-moment');
    const config = settings('frozen-moment');
    expect(director.update(1 / 60, config).captureMoment).toBe(true);
    expect(director.update(1 / 60, config).captureMoment).toBe(false);
    expect(director.frame.frozen).toBe(false);
  });

  it('refuses to reverse without enough history, and ends by itself', () => {
    let frames = MIN_REVERSE_FRAMES - 1;
    const director = new EffectDirector(() => frames);
    expect(director.press('reverse', 'chaos')).toBe('no-history');
    frames = MIN_REVERSE_FRAMES;
    expect(director.press('reverse', 'chaos')).toBe('done');
    expect(run(director, 0.5, settings('chaos')).reverse).toBeGreaterThan(0);
    expect(run(director, 2, settings('chaos')).reverse).toBeNull();
  });

  it('sends an explosion for exactly one frame', () => {
    const director = new EffectDirector(() => 48);
    director.press('explode', 'digital-ghost');
    expect(director.update(1 / 60, settings('digital-ghost')).explosion).not.toBeNull();
    expect(director.update(1 / 60, settings('digital-ghost')).explosion).toBeNull();
  });

  it('softens distortion when motion is reduced', () => {
    const layers = { tear: 1, scanlines: 1 };
    const full = run(new EffectDirector(() => 0), 2, settings('matrix', { layers })).amounts;
    const calm = run(
      new EffectDirector(() => 0),
      2,
      settings('matrix', { layers, reduceMotion: true }),
    ).amounts;
    expect(calm.tear).toBeLessThan(full.tear * 0.5);
    expect(calm.scanlines).toBeCloseTo(full.scanlines);
  });
});

describe('ChaosSequencer', () => {
  const countChanges = (calm: boolean) => {
    const chaos = new ChaosSequencer(3);
    let previous = chaos.update(0, calm);
    let changes = 0;
    for (let t = 0; t < 60; t += 0.1) {
      const next = chaos.update(0.1, calm);
      if (next !== previous) {
        expect(Object.keys(next)).not.toEqual(Object.keys(previous));
        changes++;
      }
      previous = next;
    }
    return changes;
  };

  it('moves on every few seconds and never repeats a scene', () => {
    expect(countChanges(false)).toBeGreaterThan(10);
  });

  it('changes less often when flashing is reduced', () => {
    expect(countChanges(true)).toBeLessThan(countChanges(false));
  });
});
