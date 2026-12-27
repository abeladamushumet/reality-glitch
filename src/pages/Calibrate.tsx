import { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { hrefFor } from '@/app/router';
import { Button, ButtonLink } from '@/components/Button';
import { Slider } from '@/components/fields';
import { GestureIcon } from '@/components/GestureIcon';
import { Logo } from '@/components/Logo';
import { Stage } from '@/components/Stage';
import { TrackingStatus } from '@/components/TrackingStatus';
import { GESTURES } from '@/features/gestures/catalog';
import { PinchCalibration, type CalibrationStep } from '@/features/gestures/PinchCalibration';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';

export function Calibrate() {
  const counts = useSession((s) => s.gestureCounts);
  const recognised = GESTURES.filter(({ id }) => counts[id]).length;

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16">
      <header className="py-5">
        <Logo />
      </header>
      <main>
        <h1 className="display-type text-4xl [font-stretch:115%]">Practice the gestures</h1>
        <p className="mt-3 max-w-xl leading-relaxed text-muted">
          Try each one in front of the camera. It is ticked off as soon as the tracker recognises
          it. You can skip any of them: every effect also has a button and a key.
        </p>
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem]">
          <div>
            <div className="aspect-video border border-line">
              <Stage effects={false} />
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-muted">
              <TrackingStatus />
              <span className="tabular">
                {recognised} of {GESTURES.length} recognised
              </span>
            </div>
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <PinchTuner />
              <SensitivityTuner />
            </div>
          </div>
          <div>
            <GestureChecklist />
            <ButtonLink variant="primary" href={hrefFor('studio')} className="mt-6 w-full">
              Continue to the studio
              <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          </div>
        </div>
      </main>
    </div>
  );
}

function GestureChecklist() {
  const counts = useSession((s) => s.gestureCounts);
  const active = useSession((s) => s.activeGestures);
  return (
    <ul className="divide-y divide-line border-y border-line">
      {GESTURES.map(({ id, name, effect, how }) => {
        const isDone = Boolean(counts[id]);
        const isActive = active.includes(id);
        return (
          <li
            key={id}
            data-gesture={id}
            data-recognised={isDone}
            className={`flex items-start gap-4 px-2 py-3 transition-colors ${isActive ? 'bg-raised' : ''}`}
          >
            <GestureIcon
              gesture={id}
              className={`h-12 shrink-0 ${isActive ? 'text-violet' : 'text-cyan'}`}
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {name} <span className="ml-1.5 font-normal text-violet">{effect}</span>
              </p>
              <p className="mt-0.5 text-sm leading-snug text-muted">{how}</p>
            </div>
            <span className="w-5 pt-0.5">
              {isDone && <Check size={18} className="text-cyan" aria-label="Recognised" />}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const STEP_TEXT: Record<CalibrationStep, string> = {
  open: 'Hold your hand open and still.',
  pinch: 'Now touch thumb and index finger, and hold.',
  done: 'Done. Pinches are now measured against your hand.',
  failed: 'The two poses looked too similar. Move closer to the camera and try again.',
};

function PinchTuner() {
  const pinch = useSettings((s) => s.pinch);
  const update = useSettings((s) => s.update);
  const canMeasure = useSession((s) => s.vision.phase === 'ready' && s.source !== 'none');
  const [run, setRun] = useState<{ step: CalibrationStep; progress: number } | null>(null);
  const isMeasuring = run?.step === 'open' || run?.step === 'pinch';

  useEffect(() => {
    if (!isMeasuring) return;
    const calibration = new PinchCalibration();
    getStudio().observePinch((ratio) => {
      calibration.addSample(ratio);
      setRun({ step: calibration.step, progress: calibration.progress });
      if (calibration.result) update({ pinch: calibration.result });
    });
    return () => getStudio().observePinch(null);
  }, [isMeasuring, update]);

  return (
    <section>
      <h2 className="text-lg font-semibold">Fit the pinch to your hand</h2>
      <p className="mt-1 min-h-11 leading-snug text-muted" role="status">
        {run ? STEP_TEXT[run.step] : 'Do this if pinching is missed or happens by accident.'}
      </p>
      {isMeasuring && (
        <progress
          value={run.progress}
          className="mt-2 h-1 w-full accent-violet"
          aria-label="Measuring"
        />
      )}
      <div className="mt-3 flex gap-3">
        <Button
          disabled={!canMeasure || isMeasuring}
          onClick={() => setRun({ step: 'open', progress: 0 })}
        >
          {isMeasuring ? 'Measuring' : 'Measure my hand'}
        </Button>
        {pinch && !isMeasuring && (
          <Button
            variant="quiet"
            onClick={() => {
              update({ pinch: null });
              setRun(null);
            }}
          >
            Use default
          </Button>
        )}
      </div>
    </section>
  );
}

function SensitivityTuner() {
  const sensitivity = useSettings((s) => s.sensitivity);
  const update = useSettings((s) => s.update);
  return (
    <section>
      <h2 className="text-lg font-semibold">Set the sensitivity</h2>
      <p className="mt-1 mb-3 min-h-11 leading-snug text-muted">
        Raise it if gestures are missed. Lower it if effects start on their own.
      </p>
      <Slider
        label="Sensitivity"
        value={sensitivity}
        onChange={(value) => update({ sensitivity: value })}
      />
    </section>
  );
}
