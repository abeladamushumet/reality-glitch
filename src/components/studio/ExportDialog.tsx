import { useEffect, useRef } from 'react';
import { Download } from 'lucide-react';
import { Button, ButtonLink } from '@/components/Button';
import { formatDuration, formatFileSize } from '@/features/recording/formats';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';

/** Opens by itself when a recording is ready, or when recording failed. */
export function ExportDialog() {
  const recorder = useSession((s) => s.recorder);
  const dialog = useRef<HTMLDialogElement>(null);
  const isOpen = recorder.status === 'ready' || recorder.status === 'error';

  useEffect(() => {
    if (isOpen && !dialog.current?.open) dialog.current?.showModal();
    if (!isOpen) dialog.current?.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="export-title"
      onClose={() => {
        // Escape closes the dialog without a click, and must free the video too.
        const { status } = useSession.getState().recorder;
        if (status === 'ready' || status === 'error') getStudio().discardRecording();
      }}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-md border border-line bg-panel p-6 text-ink backdrop:bg-stage/80"
    >
      {recorder.status === 'error' && (
        <>
          <h2 id="export-title" className="text-xl font-semibold">
            The recording failed
          </h2>
          <p className="mt-2 text-muted">{recorder.message}</p>
          <Button className="mt-6" onClick={() => getStudio().discardRecording()}>
            Close
          </Button>
        </>
      )}
      {recorder.status === 'ready' && (
        <>
          <h2 id="export-title" className="text-xl font-semibold">
            Your recording is ready
          </h2>
          <video
            src={recorder.recording.url}
            controls
            loop
            autoPlay
            muted
            playsInline
            className="mt-4 max-h-[55vh] w-full bg-black"
          />
          <p className="tabular mt-3 text-muted" data-testid="recording-details">
            {recorder.recording.container === 'mp4' ? 'MP4' : 'WebM'} video,{' '}
            {formatDuration(recorder.recording.duration)} long,{' '}
            {formatFileSize(recorder.recording.size)}. It exists only in this tab until you download
            it.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink
              variant="primary"
              href={recorder.recording.url}
              download={recorder.recording.fileName}
            >
              <Download size={16} aria-hidden="true" />
              Download
            </ButtonLink>
            <Button onClick={() => getStudio().discardRecording()}>Discard</Button>
          </div>
        </>
      )}
    </dialog>
  );
}
