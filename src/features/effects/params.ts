/** Continuous effect amounts, each 0 (off) to 1 (full). These map directly to shader uniforms. */
export const EFFECT_KEYS = [
  'aberration',
  'rgbSplit',
  'pixelate',
  'noise',
  'tear',
  'scanlines',
  'wave',
  'displace',
  'motionWarp',
  'silhouette',
  'dissolve',
  'trails',
  'ghost',
  'outline',
  'glyphs',
  'pointCloud',
  'backdrop',
  'personOnly',
  'frozenSplit',
  'frozenEchoes',
] as const;

export type EffectKey = (typeof EFFECT_KEYS)[number];
export type EffectAmounts = Record<EffectKey, number>;

export const noEffects = (): EffectAmounts =>
  Object.fromEntries(EFFECT_KEYS.map((key) => [key, 0])) as EffectAmounts;

/** Effects offered as manual layers that can be added on top of any mode. */
export const LAYERS: readonly { key: EffectKey; label: string }[] = [
  { key: 'aberration', label: 'Chromatic aberration' },
  { key: 'rgbSplit', label: 'RGB separation' },
  { key: 'pixelate', label: 'Pixelation' },
  { key: 'noise', label: 'Digital noise' },
  { key: 'tear', label: 'Screen tearing' },
  { key: 'scanlines', label: 'Scanlines' },
  { key: 'wave', label: 'Wave' },
  { key: 'displace', label: 'Displacement' },
  { key: 'motionWarp', label: 'Motion distortion' },
  { key: 'trails', label: 'Motion trails' },
  { key: 'ghost', label: 'Ghosting' },
  { key: 'dissolve', label: 'Digital dissolve' },
  { key: 'outline', label: 'Neon outline' },
  { key: 'silhouette', label: 'Silhouette distortion' },
];

export interface ParticleSettings {
  size: number;
  gravity: number;
  turbulence: number;
  life: number;
  trails: number;
}

export const DEFAULT_PARTICLES: ParticleSettings = {
  size: 0.4,
  gravity: 0.25,
  turbulence: 0.5,
  life: 0.5,
  trails: 0.35,
};
