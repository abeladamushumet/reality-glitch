import { Camera } from 'lucide-react';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';
import { Button } from './Button';

/** Shown while there is no picture: asks for the camera, or explains why it did not open. */
export function SourcePrompt() {
  const camera = useSession((s) => s.camera);
  const problem = camera.status === 'error' ? camera.problem : null;
  const isStarting = camera.status === 'starting';

  return (
    <div className="absolute max-w-md px-6 text-center" role={problem ? 'alert' : undefined}>
      <h2 className="text-xl font-semibold">
        {problem?.title ?? (isStarting ? 'Waiting for the camera' : 'The camera is off')}
      </h2>
      <p className="mt-2 leading-relaxed text-muted">
        {problem?.help ??
          (isStarting
            ? 'If your browser asks, choose Allow.'
            : 'Your picture is processed on this device and never uploaded.')}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button
          variant="primary"
          disabled={isStarting}
          onClick={() => void getStudio().startCamera()}
        >
          <Camera size={16} aria-hidden="true" />
          {problem ? 'Try again' : 'Turn on camera'}
        </Button>
        <Button onClick={() => void getStudio().startSample()}>Use the sample clip</Button>
      </div>
    </div>
  );
}
