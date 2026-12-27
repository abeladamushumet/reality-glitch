import { useId, type ChangeEvent, type CSSProperties, type ReactNode } from 'react';

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** All amounts in the studio run from 0 to 1 and are shown as percentages. */
export function Slider({ label, value, onChange, disabled = false }: SliderProps) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div className={disabled ? 'opacity-45' : ''}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id}>{label}</label>
        <span className="tabular text-sm text-muted">{percent}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={percent}
        disabled={disabled}
        onChange={(event) => onChange(event.target.valueAsNumber / 100)}
        className="slider"
        style={{ '--fill': `${percent}%` } as CSSProperties}
      />
    </div>
  );
}

interface SwitchProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, hint, checked, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id}>{label}</label>
        {hint && (
          <p id={`${id}-hint`} className="text-sm leading-snug text-muted">
            {hint}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onChange(!checked)}
        className={`mt-0.5 h-5 w-9 shrink-0 rounded-sm p-0.5 transition-colors ${checked ? 'bg-violet' : 'bg-line'}`}
      >
        <span
          className={`block h-4 w-3.5 rounded-[2px] bg-ink transition-transform ${checked ? 'translate-x-[18px]' : ''}`}
        />
      </button>
    </div>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: SelectProps<T>) {
  const id = useId();
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const chosen = options.find((option) => option.value === event.target.value);
    if (chosen) onChange(chosen.value);
  };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={handleChange}
        className="w-full truncate rounded-sm border border-line bg-raised px-3 py-2 text-ink disabled:opacity-45"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b border-line px-5 py-5 last:border-b-0">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}
