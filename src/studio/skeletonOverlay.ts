import type { HandReading } from '@/features/gestures/GestureEngine';
import type { TrackedHand } from '@/features/vision/HandTracker';
import { HAND_CONNECTIONS, LANDMARK_COUNT } from '@/features/vision/landmarks';

const FINGERTIPS = new Set([4, 8, 12, 16, 20]);
const TRACKING = '#5ce1e6';
const ACTIVE = '#a487ff';

/** Draws the tracked hands on a canvas above the picture. It is never part of a recording. */
export function drawSkeleton(
  canvas: HTMLCanvasElement,
  hands: readonly TrackedHand[],
  readings: readonly HandReading[],
  mirrored: boolean,
) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const ratio = Math.min(window.devicePixelRatio, 2);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.clearRect(0, 0, width, height);

  for (const hand of hands) {
    const pose = readings.find((reading) => reading.id === hand.id)?.pose ?? 'none';
    const x = (i: number) => {
      const value = hand.image[i * 3] ?? 0;
      return (mirrored ? value : 1 - value) * width;
    };
    const y = (i: number) => (hand.image[i * 3 + 1] ?? 0) * height;

    context.strokeStyle = context.fillStyle = pose === 'none' ? TRACKING : ACTIVE;
    context.lineWidth = 2 * ratio;
    context.globalAlpha = 0.75;
    context.beginPath();
    for (const [from, to] of HAND_CONNECTIONS) {
      context.moveTo(x(from), y(from));
      context.lineTo(x(to), y(to));
    }
    context.stroke();
    context.globalAlpha = 1;
    for (let i = 0; i < LANDMARK_COUNT; i++) {
      context.beginPath();
      context.arc(x(i), y(i), (FINGERTIPS.has(i) ? 4.5 : 2.5) * ratio, 0, Math.PI * 2);
      context.fill();
    }
  }
}
