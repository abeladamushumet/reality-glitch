import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { hrefFor } from '@/app/router';
import { Button, ButtonLink } from '@/components/Button';
import { CameraFields } from '@/components/CameraFields';
import { FieldGroup, Select, Slider, Switch } from '@/components/fields';
import { QUALITY_TIERS, type QualityChoice } from '@/features/diagnostics/QualityGovernor';
import { getMode } from '@/features/effects/modes';
import { LAYERS, type ParticleSettings } from '@/features/effects/params';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { DiagnosticsTable } from './DiagnosticsTable';

const TABS = ['Mode', 'Layers', 'Particles', 'Settings'] as const;
type Tab = (typeof TABS)[number];

const PANELS: Record<Tab, () => ReactNode> = {
  Mode: ModePanel,
  Layers: LayersPanel,
  Particles: ParticlesPanel,
  Settings: SettingsPanel,
};

export function ControlPanel() {
  const [tab, setTab] = useState<Tab>('Mode');
  const id = useId();
  const Panel = PANELS[tab];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length] ?? 'Mode';
    setTab(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };

  return (
    <aside
      aria-label="Controls"
      className="flex min-h-0 flex-col border-line bg-panel lg:w-[19.5rem] lg:border-l"
    >
      <div role="tablist" className="flex border-b border-line" onKeyDown={onKeyDown}>
        {TABS.map((name) => (
          <button
            key={name}
            id={`${id}-${name}`}
            type="button"
            role="tab"
            aria-selected={name === tab}
            aria-controls={`${id}-panel`}
            tabIndex={name === tab ? 0 : -1}
            onClick={() => setTab(name)}
            className={`-mb-px flex-1 border-b-2 px-1 py-3 transition-colors focus-visible:-outline-offset-2 ${
              name === tab ? 'border-violet' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${tab}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin] focus-visible:-outline-offset-2"
      >
        <Panel />
      </div>
    </aside>
  );
}

function ModePanel() {
  const { mode: modeId, overrides, intensity, setOverride, update, resetEffects } = useSettings();
  const mode = getMode(modeId);
  const isClean = !mode.acceptsGestures;
  return (
    <div className="space-y-4 px-5 py-5">
      <div>
        <h2 className="text-lg font-semibold">{mode.name}</h2>
        <p className="mt-1 leading-snug text-muted">{mode.summary}</p>
      </div>
      {isClean ? (
        <p className="leading-snug text-muted">
          Effects and gestures are off in this mode. Pick another one to use them.
        </p>
      ) : (
        <>
          <Slider
            label="Overall intensity"
            value={intensity}
            onChange={(value) => update({ intensity: value })}
          />
          {mode.controls.map(({ key, label }) => (
            <Slider
              key={key}
              label={label}
              value={overrides[modeId]?.[key] ?? mode.base[key] ?? 0}
              onChange={(value) => setOverride(key, value)}
            />
          ))}
          <Button className="w-full" onClick={resetEffects}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset effects
          </Button>
        </>
      )}
    </div>
  );
}

function LayersPanel() {
  const { mode, layers, setLayer } = useSettings();
  const disabled = !getMode(mode).acceptsGestures;
  return (
    <div className="space-y-3.5 px-5 py-5">
      <p className="leading-snug text-muted">Add any effect on top of the current mode.</p>
      {LAYERS.map(({ key, label }) => (
        <Slider
          key={key}
          label={label}
          value={layers[key] ?? 0}
          disabled={disabled}
          onChange={(value) => setLayer(key, value)}
        />
      ))}
    </div>
  );
}

const PARTICLE_CONTROLS: readonly { key: keyof ParticleSettings; label: string }[] = [
  { key: 'size', label: 'Size' },
  { key: 'life', label: 'Lifetime' },
  { key: 'turbulence', label: 'Turbulence' },
  { key: 'gravity', label: 'Gravity' },
  { key: 'trails', label: 'Trails' },
];

function ParticlesPanel() {
  const { particles, setParticle, quality, update } = useSettings();
  const count = useSession((s) => s.diagnostics?.particles);
  return (
    <div className="space-y-4 px-5 py-5">
      {PARTICLE_CONTROLS.map(({ key, label }) => (
        <Slider
          key={key}
          label={label}
          value={particles[key]}
          onChange={(value) => setParticle(key, value)}
        />
      ))}
      <QualityField value={quality} onChange={(value) => update({ quality: value })} />
      {count !== undefined && (
        <p className="tabular text-sm text-muted">{count.toLocaleString('en')} particles in use</p>
      )}
    </div>
  );
}

function QualityField(props: { value: QualityChoice; onChange: (value: QualityChoice) => void }) {
  const isRecording = useSession(
    ({ recorder }) => recorder.status === 'recording' || recorder.status === 'paused',
  );
  const options = [
    { value: 'auto' as const, label: 'Automatic' },
    ...QUALITY_TIERS.map(({ id, label, particles }) => ({
      value: id,
      label: `${label} (${Math.round(particles / 1000)}k particles)`,
    })),
  ];
  return <Select label="Quality" options={options} disabled={isRecording} {...props} />;
}

function SettingsPanel() {
  const settings = useSettings();
  const { update } = settings;
  const isRecording = useSession(
    ({ recorder }) => recorder.status === 'recording' || recorder.status === 'paused',
  );
  return (
    <>
      <FieldGroup title="Camera">
        <CameraFields disabled={isRecording} />
      </FieldGroup>
      <FieldGroup title="Gestures">
        <Switch
          label="Control with gestures"
          checked={settings.gesturesEnabled}
          onChange={(gesturesEnabled) => update({ gesturesEnabled })}
        />
        <Slider
          label="Sensitivity"
          value={settings.sensitivity}
          onChange={(sensitivity) => update({ sensitivity })}
        />
        <Switch
          label="Show tracked hands"
          hint="Never part of a recording."
          checked={settings.showSkeleton}
          onChange={(showSkeleton) => update({ showSkeleton })}
        />
        <ButtonLink href={hrefFor('calibrate')} className="w-full">
          Practice and calibrate
        </ButtonLink>
      </FieldGroup>
      <FieldGroup title="Comfort">
        <Switch
          label="Reduce motion"
          hint="Softer distortion and slower movement."
          checked={settings.reduceMotion}
          onChange={(reduceMotion) => update({ reduceMotion })}
        />
        <Switch
          label="Reduce flashing"
          hint="Glitches change at most twice a second."
          checked={settings.reduceFlashing}
          onChange={(reduceFlashing) => update({ reduceFlashing })}
        />
      </FieldGroup>
      <FieldGroup title="Performance">
        <QualityField value={settings.quality} onChange={(quality) => update({ quality })} />
        <Switch
          label="Show diagnostics"
          checked={settings.showDiagnostics}
          onChange={(showDiagnostics) => update({ showDiagnostics })}
        />
        {settings.showDiagnostics && <DiagnosticsTable />}
      </FieldGroup>
    </>
  );
}
