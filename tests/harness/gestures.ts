/**
 * Steps the performer clip through the real hand model and gesture engine at a
 * fixed frame rate. Timestamps come from the clip and not from the clock, so the
 * outcome does not depend on how fast the test machine is.
 */
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { GestureEngine, type GestureEvent } from '@/features/gestures/GestureEngine';
import { tuneGestures } from '@/features/gestures/tuning';
import { HandTracker } from '@/features/vision/HandTracker';
import type { RawHand } from '@/features/vision/landmarks';
import { HAND_CONFIDENCE } from '@/features/vision/protocol';

export interface RecordedEvent {
  time: number;
  type: GestureEvent['type'];
  gesture: GestureEvent['gesture'];
}

const pack = (points: { x: number; y: number; z: number }[]) =>
  new Float32Array(points.flatMap(({ x, y, z }) => [x, y, z]));

async function run(fps: number, sensitivity: number) {
  const fileset = await FilesetResolver.forVisionTasks('/mediapipe');
  const model = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: HAND_CONFIDENCE.detection,
    minHandPresenceConfidence: HAND_CONFIDENCE.presence,
    minTrackingConfidence: HAND_CONFIDENCE.tracking,
  });
  const video = document.createElement('video');
  video.muted = true;
  video.src = '/demo/performer.webm';
  await new Promise((resolve) => video.addEventListener('loadeddata', resolve, { once: true }));

  const tracker = new HandTracker();
  const engine = new GestureEngine();
  engine.tuning = tuneGestures(sensitivity);
  const events: RecordedEvent[] = [];
  let framesWithHands = 0;
  const frames = Math.floor(video.duration * fps);

  for (let i = 0; i < frames; i++) {
    const seeked = new Promise((resolve) =>
      video.addEventListener('seeked', resolve, { once: true }),
    );
    video.currentTime = i / fps + 0.001;
    await seeked;
    const timeMs = (i / fps) * 1000 + 1;
    const result = model.detectForVideo(video, timeMs);
    const hands: RawHand[] = result.landmarks.map((landmarks, h) => ({
      image: pack(landmarks),
      world: pack(result.worldLandmarks[h] ?? []),
      handedness: result.handedness[h]?.[0]?.categoryName === 'Left' ? 'Left' : 'Right',
      score: result.handedness[h]?.[0]?.score ?? 0,
    }));
    if (hands.length > 0) framesWithHands++;
    for (const event of engine.update(tracker.update(hands, timeMs), timeMs, 16 / 9)) {
      events.push({ time: i / fps, type: event.type, gesture: event.gesture });
    }
  }
  model.close();
  return { events, frames, framesWithHands };
}

declare global {
  interface Window {
    runGestures: typeof run;
  }
}
window.runGestures = run;
