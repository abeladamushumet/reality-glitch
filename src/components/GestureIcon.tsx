import { HAND_CONNECTIONS } from '@/features/vision/landmarks';
import type { GestureId } from '@/features/gestures/catalog';
import { POSE_LANDMARKS, type PoseIcon } from './poseLandmarks';

function HandSkeleton({ pose, transform }: { pose: PoseIcon; transform?: string }) {
  const points = POSE_LANDMARKS[pose];
  const lines = HAND_CONNECTIONS.map(([from, to]) => {
    const [x1, y1] = points[from] ?? [0, 0];
    const [x2, y2] = points[to] ?? [0, 0];
    return `M${x1} ${y1}L${x2} ${y2}`;
  });
  return (
    <g transform={transform}>
      <path d={lines.join('')} fill="none" stroke="currentColor" strokeWidth={3.4} opacity={0.6} />
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i > 0 && i % 4 === 0 ? 5 : 3} fill="currentColor" />
      ))}
    </g>
  );
}

function Arrow({ d }: { d: string }) {
  return (
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** Draws a gesture as the 21 landmarks the tracker sees. Decorative: always pair with text. */
export function GestureIcon({ gesture, className }: { gesture: GestureId; className?: string }) {
  return (
    <svg viewBox="-20 0 140 100" className={className} aria-hidden="true">
      {gesture === 'swipe-left' && (
        <>
          <HandSkeleton pose="palm" transform="translate(28 6) scale(.9)" />
          <Arrow d="M22 50H-12M0 38L-12 50L0 62" />
        </>
      )}
      {gesture === 'swipe-right' && (
        <>
          <HandSkeleton pose="palm" transform="translate(-18 6) scale(.9)" />
          <Arrow d="M78 50H112M100 38L112 50L100 62" />
        </>
      )}
      {gesture === 'spread' && (
        <>
          <HandSkeleton pose="palm" transform="translate(-28 26) scale(.62)" />
          <HandSkeleton pose="palm" transform="translate(128 26) scale(-.62 .62)" />
          <Arrow d="M38 14H8M17 5L8 14L17 23M62 14H92M83 5L92 14L83 23" />
        </>
      )}
      {(gesture === 'point' || gesture === 'palm' || gesture === 'pinch') && (
        <HandSkeleton pose={gesture} />
      )}
      {gesture === 'fist' && <HandSkeleton pose="fist" transform="translate(-30 -62) scale(1.6)" />}
    </svg>
  );
}
