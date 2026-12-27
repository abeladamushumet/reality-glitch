import { createRandom } from '@/lib/random';
import type { EffectAmounts, EffectKey } from './params';

/**
 * Hand-picked combinations. Random amounts for every effect at once turn into
 * grey mush, so chance only picks the recipe, its strengths and its duration.
 */
const RECIPES: readonly Partial<EffectAmounts>[] = [
  { tear: 0.8, rgbSplit: 0.6, noise: 0.4 },
  { wave: 0.9, aberration: 0.8, trails: 0.5 },
  { pixelate: 0.6, scanlines: 0.6, aberration: 0.5 },
  { ghost: 0.9, displace: 0.6, backdrop: 0.4 },
  { personOnly: 1, silhouette: 0.9, dissolve: 0.35, outline: 0.7 },
  { motionWarp: 1, trails: 0.7, rgbSplit: 0.3 },
  { glyphs: 0.75, tear: 0.35 },
  { outline: 0.9, displace: 0.4, backdrop: 0.6 },
];

const MIN_SECONDS = 2.6;
const MAX_SECONDS = 5.2;
/** With reduced flashing, scenes change less often than any flash guideline threshold. */
const CALM_FACTOR = 2;

export class ChaosSequencer {
  private readonly random: () => number;
  private remaining = 0;
  private index = -1;
  amounts: Partial<EffectAmounts> = {};

  constructor(seed = Date.now()) {
    this.random = createRandom(seed);
  }

  update(dt: number, calm: boolean) {
    this.remaining -= dt;
    if (this.remaining > 0) return this.amounts;

    const duration = MIN_SECONDS + this.random() * (MAX_SECONDS - MIN_SECONDS);
    this.remaining = duration * (calm ? CALM_FACTOR : 1);
    // Step by at least one so the same recipe never plays twice in a row.
    const step = 1 + Math.floor(this.random() * (RECIPES.length - 1));
    this.index = (Math.max(this.index, 0) + step) % RECIPES.length;
    const next: Partial<EffectAmounts> = {};
    for (const [key, amount] of Object.entries(RECIPES[this.index] ?? {})) {
      next[key as EffectKey] = amount * (0.7 + this.random() * 0.3);
    }
    this.amounts = next;
    return this.amounts;
  }
}
