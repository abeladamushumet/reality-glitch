import { GestureIcon } from '@/components/GestureIcon';
import { ACTION_BY_GESTURE } from '@/features/effects/EffectDirector';
import { getMode } from '@/features/effects/modes';
import { GESTURES } from '@/features/gestures/catalog';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { ACTION_KEYS } from './shortcuts';

/**
 * Every gesture and its effect in one place. An item lights up when the tracker
 * recognises the gesture, and does the same thing when clicked.
 */
export function ActionRail() {
  const active = useSession((s) => s.activeGestures);
  const isFrozen = useSession((s) => s.frozen || s.hasMoment);
  const hasPicture = useSession((s) => s.source !== 'none');
  const mode = useSettings((s) => s.mode);
  const { acceptsGestures } = getMode(mode);

  return (
    <div
      role="group"
      aria-label="Effects you can trigger"
      className="grid grid-cols-4 border-t border-line bg-panel sm:grid-cols-7"
    >
      {GESTURES.map(({ id, name, effect }) => {
        const action = ACTION_BY_GESTURE[id];
        const isLit = active.includes(id);
        const isThaw = action === 'freeze' && isFrozen;
        return (
          <button
            key={id}
            type="button"
            data-gesture={id}
            data-active={isLit}
            disabled={!acceptsGestures || !hasPicture}
            onClick={() => getStudio().press(action)}
            title={`${name} (key ${ACTION_KEYS[action].toUpperCase()})`}
            className={`flex min-w-0 flex-col items-center gap-1 px-1 py-2 text-center xl:flex-row xl:gap-2 xl:px-3 xl:text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              isLit || isThaw ? 'bg-violet text-stage' : 'hover:bg-raised'
            }`}
          >
            <GestureIcon
              gesture={id}
              className={`h-9 shrink-0 ${isLit || isThaw ? '' : 'text-cyan'}`}
            />
            <span className="max-w-full text-sm leading-tight">{isThaw ? 'Unfreeze' : effect}</span>
          </button>
        );
      })}
    </div>
  );
}
