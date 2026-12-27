import { useEffect, useState } from 'react';
import { Circle, Pause, Play, Square } from 'lucide-react';
import { Button } from '@/components/Button';
import { formatDuration, supportedFormats } from '@/features/recording/formats';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';

function Timer() {
  const [seconds, setSeconds] = useState(() => getStudio().recordingDuration);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(getStudio().recordingDuration), 200);
    return () => clearInterval(timer);
  }, []);
  return (
    <span role="timer" className="tabular min-w-10 text-right">
      {formatDuration(seconds)}
    </span>
  );
}

export function RecordControls() {
  const [formats] = useState(() => supportedFormats());
  const [chosen, setChosen] = useState(formats[0]?.label ?? '');
  const { status } = useSession((s) => s.recorder);
  const hasPicture = useSession((s) => s.source !== 'none' && !s.graphicsError);
  const studio = getStudio();

  if (status === 'recording' || status === 'paused') {
    const isPaused = status === 'paused';
    return (
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-2 pr-2">
          <Circle
            size={11}
            aria-hidden="true"
            className={isPaused ? 'text-muted' : 'fill-alert text-alert'}
          />
          {isPaused ? 'Paused' : 'Recording'}
          <Timer />
        </span>
        <Button
          className="px-3! py-2!"
          onClick={isPaused ? studio.resumeRecording : studio.pauseRecording}
        >
          {isPaused ? (
            <Play size={15} aria-hidden="true" />
          ) : (
            <Pause size={15} aria-hidden="true" />
          )}
          {isPaused ? 'Resume' : 'Pause'}
        </Button>
        <Button variant="primary" className="px-3! py-2!" onClick={studio.stopRecording}>
          <Square size={13} className="fill-current" aria-hidden="true" />
          Stop
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {formats.length > 1 && (
        <select
          aria-label="Recording format"
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
          className="hidden rounded-sm border border-line bg-raised px-2 py-1.5 text-sm sm:block"
        >
          {formats.map(({ label }) => (
            <option key={label}>{label}</option>
          ))}
        </select>
      )}
      <Button
        variant="primary"
        className="px-3! py-2!"
        disabled={!hasPicture || status === 'saving' || formats.length === 0}
        title={formats.length === 0 ? 'This browser cannot record video.' : 'Record (key R)'}
        onClick={() => studio.startRecording(formats.find((f) => f.label === chosen))}
      >
        <Circle size={13} className="fill-current" aria-hidden="true" />
        {status === 'saving' ? 'Saving' : 'Record'}
      </Button>
    </div>
  );
}
