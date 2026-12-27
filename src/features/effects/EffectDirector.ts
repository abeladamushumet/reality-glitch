import { approach, clamp, type Point } from '@/lib/math';
import type { GestureEvent } from '@/features/gestures/GestureEngine';
import type { GestureId } from '@/features/gestures/catalog';
import { ChaosSequencer } from './ChaosSequencer';
import { getMode, type ModeId } from './modes';
import { EFFECT_KEYS, noEffects, type EffectAmounts, type EffectKey } from './params';

export type ActionId = 'glitch' | 'breakup' | 'attract' | 'freeze' | 'reverse' | 'rgb' | 'explode';

export const ACTION_BY_GESTURE: Record<GestureId, ActionId> = {
  point: 'glitch',
  palm: 'breakup',
  pinch: 'attract',
  fist: 'freeze',
  'swipe-left': 'reverse',
  'swipe-right': 'rgb',
  spread: 'explode',
};

export interface DirectorSettings {
  mode: ModeId;
  /** Per-mode slider overrides. */
  overrides: Partial<EffectAmounts>;
  /** Manual layers, added on top of the mode. */
  layers: Partial<EffectAmounts>;
  intensity: number;
  reduceMotion: boolean;
  reduceFlashing: boolean;
}

/** Everything the renderer needs to know about effects for one frame. */
export interface EffectFrame {
  amounts: EffectAmounts;
  /** 0 = intact, 1 = the whole subject has broken into particles. */
  breakup: number;
  breakupOrigin: Point;
  attract: number;
  attractPoint: Point;
  /** Set for exactly one frame. */
  explosion: Point | null;
  rgbKick: number;
  frozen: boolean;
  /** 0 to 1 through reversed playback, or null when time runs forwards. */
  reverse: number | null;
  /** Set for exactly one frame, when Frozen Moment should capture the subject. */
  captureMoment: boolean;
  releaseMoment: boolean;
}

export type ActionResult = 'done' | 'ignored' | 'no-history';

const BUTTON_HOLD_SECONDS = 1.6;
const BREAKUP_LINGER_SECONDS = 2.2;
const EXPLOSION_LINGER_SECONDS = 2.8;
const RGB_KICK_SECONDS = 1.3;
export const REVERSE_SECONDS = 1.7;
/** Reversing less than this looks like a stutter, not a rewind. */
export const MIN_REVERSE_FRAMES = 12;
/** Reduced motion scales everything that moves the picture around. */
const MOTION_KEYS: ReadonlySet<EffectKey> = new Set([
  'tear',
  'wave',
  'displace',
  'motionWarp',
  'silhouette',
]);

/** Combines mode, sliders, gestures and buttons into one smooth set of effect amounts. */
export class EffectDirector {
  readonly frame: EffectFrame = {
    amounts: noEffects(),
    breakup: 0,
    breakupOrigin: { x: 0.5, y: 0.5 },
    attract: 0,
    attractPoint: { x: 0.5, y: 0.5 },
    explosion: null,
    rgbKick: 0,
    frozen: false,
    reverse: null,
    captureMoment: false,
    releaseMoment: false,
  };
  hasMoment = false;
  private glitch = 0;
  /** Seconds left per held action; Infinity while a gesture is being held. */
  private holds: Record<'glitch' | 'breakup' | 'attract', number> = {
    glitch: 0,
    breakup: 0,
    attract: 0,
  };
  private pendingExplosion: Point | null = null;
  private pendingCapture = false;
  private pendingRelease = false;
  /** The palm that thaws a frozen scene should not also break it into particles. */
  private ignorePalm = false;

  constructor(
    private readonly historyLength: () => number,
    private readonly chaos = new ChaosSequencer(),
  ) {}

  handleGesture(event: GestureEvent, mode: ModeId): ActionResult {
    if (!getMode(mode).acceptsGestures) return 'ignored';
    if (event.type === 'end') {
      this.endHold(event.gesture);
      return 'done';
    }
    if (event.gesture === 'palm' && (this.frame.frozen || this.hasMoment)) {
      this.ignorePalm = true;
      this.thaw();
      return 'done';
    }
    // A frozen scene waits for its palm; anything else would act on an invisible picture.
    if (this.frame.frozen && event.gesture !== 'fist') return 'ignored';
    if (event.gesture === 'fist' && this.frame.frozen) return 'ignored';
    return this.perform(
      ACTION_BY_GESTURE[event.gesture],
      event.point,
      mode,
      event.type === 'start',
    );
  }

  /** Runs an action from the interface. Unlike a fist, the freeze button toggles. */
  press(action: ActionId, mode: ModeId): ActionResult {
    if (!getMode(mode).acceptsGestures) return 'ignored';
    if (action === 'freeze' && (this.frame.frozen || this.hasMoment)) {
      this.thaw();
      return 'done';
    }
    return this.perform(action, { x: 0.5, y: 0.45 }, mode, false);
  }

  /** Follows the hand while a gesture is held. */
  moveHold(gesture: 'palm' | 'pinch', point: Point) {
    if (gesture === 'pinch') this.frame.attractPoint = point;
    else if (this.holds.breakup === Infinity) this.frame.breakupOrigin = point;
  }

  thaw() {
    this.frame.frozen = false;
    if (this.hasMoment) this.pendingRelease = true;
    this.hasMoment = false;
  }

  /** Clears anything still running, e.g. when the mode changes. */
  reset() {
    this.thaw();
    this.holds = { glitch: 0, breakup: 0, attract: 0 };
    this.frame.reverse = null;
    this.frame.rgbKick = 0;
    this.ignorePalm = false;
  }

  update(dt: number, settings: DirectorSettings): EffectFrame {
    const { frame, holds } = this;
    frame.explosion = this.pendingExplosion;
    frame.captureMoment = this.pendingCapture;
    frame.releaseMoment = this.pendingRelease;
    this.pendingExplosion = null;
    this.pendingCapture = this.pendingRelease = false;

    for (const key of ['glitch', 'breakup', 'attract'] as const) {
      holds[key] = Math.max(0, holds[key] - dt);
    }
    // Gathering needs particles to gather, so a pinch keeps the breakup going.
    if (holds.attract > 0) holds.breakup = Math.max(holds.breakup, BREAKUP_LINGER_SECONDS);

    this.glitch = approach(
      this.glitch,
      holds.glitch > 0 ? 1 : 0,
      holds.glitch > 0 ? 0.07 : 0.3,
      dt,
    );
    frame.breakup = approach(
      frame.breakup,
      holds.breakup > 0 ? 1 : 0,
      holds.breakup > 0 ? 0.55 : 0.8,
      dt,
    );
    frame.attract = approach(frame.attract, holds.attract > 0 ? 1 : 0, 0.12, dt);
    frame.rgbKick = Math.max(0, frame.rgbKick - dt / RGB_KICK_SECONDS);
    if (frame.reverse !== null) {
      frame.reverse += dt / REVERSE_SECONDS;
      if (frame.reverse >= 1) frame.reverse = null;
    }
    this.blendAmounts(dt, settings);
    return frame;
  }

  private blendAmounts(dt: number, settings: DirectorSettings) {
    const mode = getMode(settings.mode);
    const isClean = !mode.acceptsGestures;
    const wandering =
      settings.mode === 'chaos'
        ? this.chaos.update(dt, settings.reduceFlashing || settings.reduceMotion)
        : null;

    for (const key of EFFECT_KEYS) {
      const base = (settings.overrides[key] ?? mode.base[key] ?? 0) + (wandering?.[key] ?? 0);
      const layered = Math.max(base, settings.layers[key] ?? 0);
      let target = (layered + (mode.glitch[key] ?? 0) * this.glitch) * settings.intensity;
      if (settings.reduceMotion && MOTION_KEYS.has(key)) target *= 0.35;
      // Structural switches describe what a mode is, so the intensity slider must not fade them.
      if (key === 'personOnly' || key === 'pointCloud') target = base;
      if (isClean) target = 0;
      // Held glitches have their own attack; everything else crossfades between modes.
      const tau = this.glitch > 0.05 ? 0.05 : 0.22;
      this.frame.amounts[key] = approach(this.frame.amounts[key], clamp(target), tau, dt);
    }
    if (isClean) {
      this.frame.breakup = 0;
      this.frame.rgbKick = 0;
    }
  }

  private perform(action: ActionId, point: Point, mode: ModeId, held: boolean): ActionResult {
    const duration = held ? Infinity : BUTTON_HOLD_SECONDS;
    switch (action) {
      case 'glitch':
        this.holds.glitch = duration;
        break;
      case 'breakup':
        this.frame.breakupOrigin = point;
        this.holds.breakup = held ? Infinity : BUTTON_HOLD_SECONDS + BREAKUP_LINGER_SECONDS;
        break;
      case 'attract':
        this.frame.attractPoint = point;
        this.holds.attract = duration;
        break;
      case 'rgb':
        this.frame.rgbKick = 1;
        break;
      case 'explode':
        this.pendingExplosion = point;
        this.frame.breakupOrigin = point;
        this.frame.breakup = 1;
        this.holds.breakup = Math.max(this.holds.breakup, EXPLOSION_LINGER_SECONDS);
        break;
      case 'reverse':
        if (this.historyLength() < MIN_REVERSE_FRAMES) return 'no-history';
        if (this.frame.reverse !== null) return 'ignored';
        this.frame.reverse = 0;
        break;
      case 'freeze':
        if (mode === 'frozen-moment') {
          this.pendingCapture = true;
          this.hasMoment = true;
        } else {
          this.frame.frozen = true;
        }
        break;
    }
    return 'done';
  }

  private endHold(gesture: GestureId) {
    if (gesture === 'point') this.holds.glitch = 0;
    if (gesture === 'pinch') this.holds.attract = 0;
    if (gesture === 'palm') {
      if (!this.ignorePalm && this.holds.breakup === Infinity) {
        this.holds.breakup = BREAKUP_LINGER_SECONDS;
      }
      this.ignorePalm = false;
    }
  }
}
