import { useSession } from '@/stores/session';
import { getStudio } from '@/studio/StudioRuntime';

export function describeTracking(
  vision: ReturnType<typeof useSession.getState>['vision'],
  hands: number,
) {
  switch (vision.phase) {
    case 'off':
      return 'Hand tracking is off';
    case 'loading':
      return 'Loading hand tracking';
    case 'failed':
      return 'Hand tracking failed';
    case 'ready':
      if (!vision.hands) return 'Hand tracking failed';
      if (hands === 0) return 'Looking for hands';
      return hands === 1 ? 'Tracking 1 hand' : `Tracking ${hands} hands`;
  }
}

/** One line on what the tracker sees right now, with a way out when it is broken. */
export function TrackingStatus() {
  const vision = useSession((s) => s.vision);
  const hands = useSession((s) => s.handsVisible);
  const isBroken = vision.phase === 'failed' || (vision.phase === 'ready' && !vision.hands);
  const isTracking = vision.phase === 'ready' && hands > 0;

  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${isBroken ? 'bg-alert' : isTracking ? 'bg-cyan' : 'bg-line'}`}
      />
      {describeTracking(vision, hands)}
      {isBroken && (
        <button
          type="button"
          className="rounded-sm underline underline-offset-4 hover:text-ink"
          onClick={() => getStudio().restartVision()}
        >
          Retry
        </button>
      )}
    </span>
  );
}
