import { describe, expect, it } from 'vitest';
import { QualityGovernor } from '@/features/diagnostics/QualityGovernor';
import { RateMeter } from '@/features/diagnostics/RateMeter';
import { particleGrid } from '@/graphics/particleGrid';

function feed(governor: QualityGovernor, frameMs: number, seconds: number, locked = false) {
  for (let t = 0; t < seconds * 1000; t += frameMs) governor.update(frameMs, locked);
  return governor.tier.id;
}

describe('QualityGovernor', () => {
  it('steps down when frames run late', () => {
    expect(feed(new QualityGovernor(), 45, 5.5)).toBe('light');
    expect(feed(new QualityGovernor(), 45, 60)).toBe('minimal');
  });

  it('steps up only after a long stretch of headroom', () => {
    const governor = new QualityGovernor();
    expect(feed(governor, 16, 8)).toBe('balanced');
    expect(feed(governor, 16, 10)).toBe('high');
  });

  it('does not return to a level that was too slow', () => {
    const governor = new QualityGovernor('auto', 0);
    feed(governor, 40, 5);
    expect(governor.tier.id).toBe('balanced');
    expect(feed(governor, 16, 60)).toBe('balanced');
  });

  it('never changes while recording or when a level was chosen by hand', () => {
    expect(feed(new QualityGovernor(), 80, 30, true)).toBe('balanced');
    expect(feed(new QualityGovernor('high'), 80, 30)).toBe('high');
  });
});

describe('RateMeter', () => {
  it('measures a steady rate and drops to zero when the source stalls', () => {
    const meter = new RateMeter(30);
    for (let i = 0; i < 100; i++) meter.mark(i * 40);
    expect(meter.rate(99 * 40)).toBeCloseTo(25);
    expect(meter.rate(99 * 40 + 2000)).toBe(0);
  });
});

describe('particleGrid', () => {
  it.each([
    [110_000, 16 / 9],
    [11_000, 4 / 3],
    [26_000, 9 / 16],
  ])('covers the picture with about %i square cells', (count, aspect) => {
    const grid = particleGrid(count, aspect);
    expect(Math.abs(grid.count - count) / count).toBeLessThan(0.02);
    expect(grid.columns / grid.rows).toBeCloseTo(aspect, 1);
  });
});
