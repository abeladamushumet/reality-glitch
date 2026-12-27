import type { EffectAmounts, EffectKey } from './params';

export type ModeId =
  | 'reality-break'
  | 'digital-ghost'
  | 'matrix'
  | 'human-glitch'
  | 'particle-universe'
  | 'frozen-moment'
  | 'chaos'
  | 'clean';

export interface ModeControl {
  key: EffectKey;
  label: string;
}

export interface VisualMode {
  id: ModeId;
  name: string;
  summary: string;
  /** Effect amounts at rest, before gestures add to them. */
  base: Partial<EffectAmounts>;
  /** What a held glitch adds in this mode. */
  glitch: Partial<EffectAmounts>;
  /** The amounts worth adjusting in this mode, shown as sliders. */
  controls: readonly ModeControl[];
  /** Gestures do nothing in a mode that must leave the picture untouched. */
  acceptsGestures: boolean;
}

const SIGNATURE_GLITCH: Partial<EffectAmounts> = {
  tear: 0.95,
  rgbSplit: 0.6,
  aberration: 0.7,
  noise: 0.6,
  displace: 0.35,
  pixelate: 0.18,
};

export const MODES: readonly VisualMode[] = [
  {
    id: 'reality-break',
    name: 'Reality Break',
    summary: 'A steady signal that tears apart when you raise a finger.',
    base: { aberration: 0.22, scanlines: 0.25, noise: 0.08, tear: 0.12 },
    glitch: SIGNATURE_GLITCH,
    controls: [
      { key: 'tear', label: 'Tearing' },
      { key: 'aberration', label: 'Aberration' },
      { key: 'noise', label: 'Noise' },
      { key: 'scanlines', label: 'Scanlines' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'digital-ghost',
    name: 'Digital Ghost',
    summary: 'Tinted copies of you, a few moments behind.',
    base: { ghost: 0.85, trails: 0.6, backdrop: 0.45 },
    glitch: { rgbSplit: 0.4, wave: 0.6, noise: 0.3 },
    controls: [
      { key: 'ghost', label: 'Echo strength' },
      { key: 'trails', label: 'Trail length' },
      { key: 'backdrop', label: 'Dim the room' },
      { key: 'wave', label: 'Drift' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'matrix',
    name: 'Matrix Mode',
    summary: 'You, redrawn in falling characters from an invented alphabet.',
    base: { glyphs: 1, outline: 0.15 },
    glitch: { tear: 0.7, displace: 0.5, glyphs: 0.2 },
    controls: [
      { key: 'glyphs', label: 'Character cover' },
      { key: 'outline', label: 'Outline' },
      { key: 'displace', label: 'Displacement' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'human-glitch',
    name: 'Human Glitch',
    summary: 'Only you break up. The room stays still.',
    base: { personOnly: 1, silhouette: 0.6, rgbSplit: 0.3, dissolve: 0.16, outline: 0.35 },
    glitch: { silhouette: 0.5, dissolve: 0.35, tear: 0.6, rgbSplit: 0.4 },
    controls: [
      { key: 'silhouette', label: 'Body distortion' },
      { key: 'dissolve', label: 'Dissolve' },
      { key: 'outline', label: 'Outline' },
      { key: 'rgbSplit', label: 'RGB separation' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'particle-universe',
    name: 'Particle Universe',
    summary: 'You become a cloud of points that your hands can push around.',
    base: { pointCloud: 1, backdrop: 0.92, personOnly: 1 },
    glitch: { displace: 0.5, rgbSplit: 0.5, aberration: 0.5 },
    controls: [
      { key: 'pointCloud', label: 'Point cover' },
      { key: 'backdrop', label: 'Dim the room' },
      { key: 'outline', label: 'Outline' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'frozen-moment',
    name: 'Frozen Moment',
    summary: 'Make a fist to leave a frozen copy of yourself. Pinch to move it.',
    base: { backdrop: 0.4, frozenSplit: 0.35, frozenEchoes: 0.3 },
    glitch: { frozenSplit: 0.6, tear: 0.3 },
    controls: [
      { key: 'frozenSplit', label: 'Colour split' },
      { key: 'frozenEchoes', label: 'Repeats' },
      { key: 'backdrop', label: 'Dim the room' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'chaos',
    name: 'Chaos Mode',
    summary: 'Drifts between combinations of effects on its own.',
    base: {},
    glitch: SIGNATURE_GLITCH,
    controls: [
      { key: 'noise', label: 'Noise' },
      { key: 'outline', label: 'Outline' },
    ],
    acceptsGestures: true,
  },
  {
    id: 'clean',
    name: 'Clean Camera',
    summary: 'The camera picture with nothing added.',
    base: {},
    glitch: {},
    controls: [],
    acceptsGestures: false,
  },
];

export function getMode(id: ModeId): VisualMode {
  const mode = MODES.find((m) => m.id === id);
  if (!mode) throw new Error(`Unknown visual mode: ${id}`);
  return mode;
}
