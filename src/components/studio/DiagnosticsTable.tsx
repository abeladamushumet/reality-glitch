import { useSession } from '@/stores/session';

const ms = (value: number) => `${value.toFixed(1)} ms`;

export function DiagnosticsTable() {
  const data = useSession((s) => s.diagnostics);
  const vision = useSession((s) => s.vision);
  if (!data) return <p className="text-sm text-muted">Waiting for the first frames.</p>;

  const ready = vision.phase === 'ready' ? vision : null;
  const rows: [string, string][] = [
    ['Rendering', `${data.renderFps.toFixed(0)} FPS`],
    ['Hand tracking', `${data.inferenceFps.toFixed(0)} per second`],
    ['Tracking runs on', ready?.hands ?? 'Not running'],
    ['Segmentation runs on', ready?.segmentation ?? 'Not running'],
    ['Finding hands', ms(data.handsMs)],
    ['Finding the person', ms(data.segmentationMs)],
    ['Camera to gesture', ms(data.latencyMs)],
    ['Quality', data.tier],
    ['Render size', data.renderSize],
    ['Particles', data.particles.toLocaleString('en')],
  ];
  return (
    <dl
      className="tabular grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm"
      data-testid="diagnostics"
    >
      {rows.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-muted">{name}</dt>
          <dd className="text-right">{value}</dd>
        </div>
      ))}
      <dt className="text-muted">Graphics</dt>
      <dd className="text-right break-words">{data.renderer}</dd>
    </dl>
  );
}
