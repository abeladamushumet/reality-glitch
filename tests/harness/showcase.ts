/**
 * Renders the performer clip through the studio's own models, gesture engine and
 * GPU pipeline, one frame at a time. Used for demo footage, because real-time
 * capture on a machine without a GPU would drop most frames.
 */
import { FilesetResolver, HandLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import { ChaosSequencer } from '@/features/effects/ChaosSequencer';
import { EffectDirector, type ActionId } from '@/features/effects/EffectDirector';
import type { ModeId } from '@/features/effects/modes';
import { DEFAULT_PARTICLES } from '@/features/effects/params';
import { GestureEngine } from '@/features/gestures/GestureEngine';
import { HandTracker, type TrackedHand } from '@/features/vision/HandTracker';
import { VisualEngine } from '@/graphics/VisualEngine';
import { HandMotions } from '@/studio/HandMotions';

const pack = (points: { x: number; y: number; z: number }[]) =>
  new Float32Array(points.flatMap(({ x, y, z }) => [x, y, z]));

const canvas = document.createElement('canvas');
document.body.append(canvas);
const video = document.createElement('video');
video.muted = true;
video.src = '/demo/performer.webm';

const wasm = await FilesetResolver.forVisionTasks('/mediapipe');
const handModel = await HandLandmarker.createFromOptions(wasm, {
  baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'CPU' },
  runningMode: 'VIDEO',
  numHands: 2,
});
const segmenter = await ImageSegmenter.createFromOptions(wasm, {
  baseOptions: { modelAssetPath: '/models/selfie_segmenter_landscape.tflite', delegate: 'CPU' },
  runningMode: 'VIDEO',
  outputConfidenceMasks: true,
  outputCategoryMask: false,
});

let engine: VisualEngine;
let director: EffectDirector;
let gestures: GestureEngine;
let tracker: HandTracker;
let motions: HandMotions;
let hands: readonly TrackedHand[] = [];
let clock = 0;

function reset(particles: number) {
  engine ??= new VisualEngine(canvas);
  engine.resetMemory();
  engine.setQuality({ scale: 1, particles });
  director = new EffectDirector(() => engine.historyLength, new ChaosSequencer(5));
  gestures = new GestureEngine();
  tracker = new HandTracker();
  motions = new HandMotions();
}

async function frame(time: number, dt: number, mode: ModeId, capture: boolean) {
  clock += dt;
  const seeked = new Promise((done) => video.addEventListener('seeked', done, { once: true }));
  video.currentTime = time + 0.001;
  await seeked;
  const timestamp = clock * 1000;

  const found = handModel.detectForVideo(video, timestamp);
  hands = tracker.update(
    found.landmarks.map((landmarks, i) => ({
      image: pack(landmarks),
      world: pack(found.worldLandmarks[i] ?? []),
      handedness: found.handedness[i]?.[0]?.categoryName === 'Left' ? 'Left' : 'Right',
      score: found.handedness[i]?.[0]?.score ?? 0,
    })),
    timestamp,
  );
  segmenter.segmentForVideo(video, timestamp, ({ confidenceMasks }) => {
    const mask = confidenceMasks?.at(-1);
    if (mask) {
      const { width, height } = mask;
      engine.uploadMask({ data: new Uint8Array(mask.getAsUint8Array()), width, height });
    }
  });
  for (const event of gestures.update(hands, timestamp, 16 / 9))
    director.handleGesture(event, mode);
  for (const reading of gestures.readings) {
    if (reading.pose === 'pinch') director.moveHold('pinch', reading.pinchPoint);
    if (reading.pose === 'palm') director.moveHold('palm', reading.palm);
  }
  engine.render({
    video,
    hasNewFrame: true,
    mirror: true,
    segmentation: true,
    effects: director.update(dt, {
      mode,
      overrides: {},
      layers: {},
      intensity: 1,
      reduceMotion: false,
      reduceFlashing: false,
    }),
    particles: DEFAULT_PARTICLES,
    hands: motions.update(hands, gestures.readings, true, dt),
    time: clock,
    dt,
    reduceFlashing: false,
    bypass: mode === 'clean',
  });
  return capture ? canvas.toDataURL('image/jpeg', 0.93) : null;
}

declare global {
  interface Window {
    showcase: {
      reset: typeof reset;
      frame: typeof frame;
      press: (action: ActionId, mode: ModeId) => void;
      ready: boolean;
    };
  }
}
window.showcase = {
  reset,
  frame,
  press: (action, mode) => void director.press(action, mode),
  ready: true,
};
