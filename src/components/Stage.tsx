import { useEffect, useRef, type ReactNode } from 'react';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';
import { SourcePrompt } from './SourcePrompt';

interface StageProps {
  /** Setup and practice screens show the plain camera picture. */
  effects?: boolean;
  children?: ReactNode;
}

/** The live picture, with tracked hands drawn above it. */
export function Stage({ effects = true, children }: StageProps) {
  const picture = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const source = useSession((s) => s.source);
  const graphicsError = useSession((s) => s.graphicsError);

  useEffect(() => {
    if (!picture.current) return;
    return getStudio().attach(picture.current, overlay.current, effects);
  }, [effects]);

  const isShowing = source !== 'none' && !graphicsError;
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black">
      <canvas
        ref={picture}
        width={1280}
        height={720}
        role="img"
        aria-label="Live picture"
        className={`h-full w-full object-contain ${isShowing ? '' : 'invisible'}`}
      />
      <OverlayFrame hidden={!isShowing}>
        <canvas ref={overlay} aria-hidden="true" className="h-full w-full" />
      </OverlayFrame>
      {graphicsError && (
        <p role="alert" className="absolute max-w-md p-6 text-center leading-relaxed">
          {graphicsError}
        </p>
      )}
      {!graphicsError && source === 'none' && <SourcePrompt />}
      {isShowing && children}
    </div>
  );
}

/** Matches the letterboxing that object-contain gives the picture below it. */
function OverlayFrame({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  const settings = useSession((s) => (s.camera.status === 'live' ? s.camera.settings : null));
  const width = settings?.width || 16;
  const height = settings?.height || 9;
  return (
    <div
      className={`pointer-events-none absolute inset-0 [container-type:size] ${hidden ? 'invisible' : ''}`}
    >
      <div
        className="absolute top-1/2 left-1/2 -translate-1/2"
        style={{
          aspectRatio: `${width} / ${height}`,
          width: `min(100cqw, calc(100cqh * ${width / height}))`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
