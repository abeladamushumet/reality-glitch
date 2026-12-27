import type { Point } from '@/lib/math';
import type { TrackedHand } from '@/features/vision/HandTracker';
import { HAND } from '@/features/vision/landmarks';
import type { GestureId, HoldGesture, MotionGesture } from './catalog';
import { measureHand } from './geometry';
import { SpreadDetector, SwipeDetector } from './motion';
import { classifyPose, PoseStabiliser, type Pose } from './poses';
import { tuneGestures, type GestureTuning } from './tuning';

export type GestureEvent =
  | { type: 'start' | 'end'; gesture: HoldGesture; point: Point }
  | { type: 'trigger'; gesture: MotionGesture; point: Point };

export interface HandReading {
  id: number;
  pose: Pose;
  palm: Point;
  pinchPoint: Point;
  pinchRatio: number;
}

interface HandState {
  stabiliser: PoseStabiliser;
  swipe: SwipeDetector;
  pose: Pose;
}

/** A pose cannot restart sooner than this after it ended, so a flicker is not a second gesture. */
const RESTART_COOLDOWN_MS: Record<HoldGesture, number> = {
  point: 250,
  palm: 250,
  pinch: 120,
  fist: 700,
};
/** Above this speed (frame widths per second) the hand is travelling, not posing. */
const TRAVEL_SPEED = 1.1;
/** Hands open at the end of a sweep. Ignore poses briefly so that is not read as a palm. */
const SETTLE_AFTER_MOTION_MS = 450;

const HOLD_GESTURES: readonly HoldGesture[] = ['point', 'palm', 'fist', 'pinch'];

export class GestureEngine {
  tuning: GestureTuning = tuneGestures(0.5);
  readings: HandReading[] = [];
  private hands = new Map<number, HandState>();
  private spread = new SpreadDetector();
  private active = new Set<HoldGesture>();
  private endedAt = new Map<GestureId, number>();
  private settleUntil = 0;

  update(hands: readonly TrackedHand[], timeMs: number, aspect: number): GestureEvent[] {
    const events: GestureEvent[] = [];
    this.forgetLostHands(hands);

    this.readings = hands.map((hand) => this.read(hand, timeMs, aspect, hands.length, events));
    this.detectSpread(hands, timeMs, events);

    for (const gesture of HOLD_GESTURES) this.updateHold(gesture, timeMs, events);
    return events;
  }

  reset() {
    this.hands.clear();
    this.active.clear();
    this.readings = [];
    this.spread.reset();
  }

  private forgetLostHands(hands: readonly TrackedHand[]) {
    const visible = new Set(hands.map((hand) => hand.id));
    for (const id of this.hands.keys()) if (!visible.has(id)) this.hands.delete(id);
  }

  private read(
    hand: TrackedHand,
    timeMs: number,
    aspect: number,
    handCount: number,
    events: GestureEvent[],
  ): HandReading {
    let state = this.hands.get(hand.id);
    if (!state) {
      state = { stabiliser: new PoseStabiliser(), swipe: new SwipeDetector(), pose: 'none' };
      this.hands.set(hand.id, state);
    }
    const shape = measureHand(hand.world);
    const swipe = state.swipe.update(hand.palm, timeMs, aspect, this.tuning);
    // Two moving hands belong to the spread gesture; a pinch is dragging particles around.
    if (swipe && handCount === 1 && state.pose !== 'pinch') {
      events.push({ type: 'trigger', gesture: swipe, point: hand.palm });
      this.settleUntil = timeMs + SETTLE_AFTER_MOTION_MS;
    }

    const travelling = state.swipe.speed > TRAVEL_SPEED && state.pose === 'none';
    const settling = timeMs < this.settleUntil;
    const observed = travelling || settling ? 'none' : classifyPose(shape, this.tuning, state.pose);
    state.pose = state.stabiliser.update(observed, timeMs);

    return {
      id: hand.id,
      pose: state.pose,
      palm: hand.palm,
      pinchPoint: midpoint(hand.image, HAND.thumb[3], HAND.index[3]),
      pinchRatio: shape.pinchRatio,
    };
  }

  private detectSpread(hands: readonly TrackedHand[], timeMs: number, events: GestureEvent[]) {
    const [first, second] = hands;
    if (!first || !second) {
      this.spread.reset();
      return;
    }
    const centre = this.spread.update(first.palm, second.palm, timeMs, this.tuning);
    if (!centre) return;
    events.push({ type: 'trigger', gesture: 'spread', point: centre });
    this.settleUntil = timeMs + SETTLE_AFTER_MOTION_MS;
  }

  private updateHold(gesture: HoldGesture, timeMs: number, events: GestureEvent[]) {
    const reading = this.readings.find((r) => r.pose === gesture);
    if (reading && !this.active.has(gesture)) {
      const ended = this.endedAt.get(gesture) ?? -Infinity;
      if (timeMs - ended < RESTART_COOLDOWN_MS[gesture]) return;
      this.active.add(gesture);
      const point = gesture === 'pinch' ? reading.pinchPoint : reading.palm;
      events.push({ type: 'start', gesture, point });
    } else if (!reading && this.active.delete(gesture)) {
      this.endedAt.set(gesture, timeMs);
      events.push({ type: 'end', gesture, point: { x: 0.5, y: 0.5 } });
    }
  }
}

function midpoint(image: Float32Array, a: number, b: number): Point {
  return {
    x: ((image[a * 3] ?? 0) + (image[b * 3] ?? 0)) / 2,
    y: ((image[a * 3 + 1] ?? 0) + (image[b * 3 + 1] ?? 0)) / 2,
  };
}
