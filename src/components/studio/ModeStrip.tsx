import { MODES } from '@/features/effects/modes';
import { useSettings } from '@/stores/settings';

export function ModeStrip() {
  const mode = useSettings((s) => s.mode);
  const update = useSettings((s) => s.update);
  return (
    <div
      role="group"
      aria-label="Visual mode"
      className="grid grid-cols-2 border-t border-line bg-panel sm:grid-cols-4 lg:grid-cols-8"
    >
      {MODES.map(({ id, name, summary }, i) => {
        const isCurrent = id === mode;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isCurrent}
            title={`${summary} (key ${i + 1})`}
            onClick={() => update({ mode: id })}
            className={`border-t-2 truncate px-3 py-3 text-left font-display text-[0.88rem] leading-tight transition-colors ${
              isCurrent
                ? 'border-violet bg-raised font-bold text-ink [font-stretch:82%]'
                : 'border-transparent text-muted [font-stretch:82%] hover:text-ink'
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
