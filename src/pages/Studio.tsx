import { ActionRail } from '@/components/studio/ActionRail';
import { ControlPanel } from '@/components/studio/ControlPanel';
import { ExportDialog } from '@/components/studio/ExportDialog';
import { ModeStrip } from '@/components/studio/ModeStrip';
import { RecordControls } from '@/components/studio/RecordControls';
import { useStudioShortcuts } from '@/components/studio/shortcuts';
import { Logo } from '@/components/Logo';
import { Stage } from '@/components/Stage';
import { TrackingStatus } from '@/components/TrackingStatus';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';

export function Studio() {
  useStudioShortcuts();
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-[34rem]">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-panel px-4 py-2">
        <Logo />
        <div className="flex flex-wrap gap-x-6 text-sm text-muted">
          <SourceStatus />
          <TrackingStatus />
        </div>
        <div className="ml-auto">
          <RecordControls />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <h1 className="sr-only">Studio</h1>
          <div className="aspect-video min-h-0 lg:aspect-auto lg:flex-1">
            <Stage>
              <FreezeHint />
              <FrameRate />
            </Stage>
          </div>
          <ActionRail />
          <ModeStrip />
        </main>
        <ControlPanel />
      </div>
      <ExportDialog />
    </div>
  );
}

function SourceStatus() {
  const source = useSession((s) => s.source);
  const camera = useSession((s) => s.camera);
  if (source === 'sample') return <span>Sample clip, not a camera</span>;
  if (camera.status !== 'live') return <span>Camera off</span>;
  const { label, width, height } = camera.settings;
  return (
    <span className="tabular max-w-72 truncate" title={label}>
      {label || 'Camera'}, {width} × {height}
    </span>
  );
}

function FreezeHint() {
  const isFrozen = useSession((s) => s.frozen);
  const hasMoment = useSession((s) => s.hasMoment);
  if (!isFrozen && !hasMoment) return null;
  return (
    <p className="absolute bottom-4 rounded-sm bg-stage/85 px-3 py-2 text-sm">
      {isFrozen
        ? 'Frozen. Open your palm or press F to continue.'
        : 'Moment captured. Pinch to move it, open your palm to release it.'}
    </p>
  );
}

function FrameRate() {
  const isShown = useSettings((s) => s.showDiagnostics);
  const fps = useSession((s) => s.diagnostics?.renderFps);
  if (!isShown || fps === undefined) return null;
  return (
    <p className="tabular absolute top-3 right-3 rounded-sm bg-stage/85 px-2 py-1 text-sm">
      {fps.toFixed(0)} FPS
    </p>
  );
}
