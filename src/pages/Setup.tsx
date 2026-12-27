import { ArrowRight } from 'lucide-react';
import { hrefFor } from '@/app/router';
import { Button, ButtonLink } from '@/components/Button';
import { CameraFields } from '@/components/CameraFields';
import { Logo } from '@/components/Logo';
import { Stage } from '@/components/Stage';
import { TrackingStatus } from '@/components/TrackingStatus';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';

const TROUBLESHOOTING = [
  {
    question: 'The browser never asks for permission',
    answer:
      'It remembers an earlier answer. Select the icon left of the address, allow the camera for this page, and reload.',
  },
  {
    question: 'The picture is black',
    answer:
      'Check for a privacy shutter on the camera, and close other apps that may be using it, such as Teams or Zoom.',
  },
  {
    question: 'My hands are not found',
    answer:
      'Sit about an arm’s length from the camera, light your hands from the front, and keep the whole hand in the picture.',
  },
] as const;

export function Setup() {
  const source = useSession((s) => s.source);
  const isLive = source !== 'none';

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16">
      <header className="py-5">
        <Logo />
      </header>
      <main>
        <h1 className="display-type text-4xl [font-stretch:115%]">Set up your camera</h1>
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_19rem]">
          <div>
            <div className="aspect-video border border-line">
              <Stage effects={false} />
            </div>
            <div className="mt-3 flex min-h-6 flex-wrap justify-between gap-x-6 gap-y-1 text-muted">
              {isLive && <TrackingStatus />}
              {source === 'sample' && <span>This is the sample clip, not your camera.</span>}
            </div>
          </div>
          <div className="space-y-5">
            <CameraFields />
            <div className="space-y-3 border-t border-line pt-5">
              {isLive ? (
                <>
                  <ButtonLink variant="primary" href={hrefFor('calibrate')} className="w-full">
                    Practice the gestures
                    <ArrowRight size={16} aria-hidden="true" />
                  </ButtonLink>
                  <ButtonLink href={hrefFor('studio')} className="w-full">
                    Go straight to the studio
                  </ButtonLink>
                  <Button variant="quiet" className="w-full" onClick={() => getStudio().stop()}>
                    Turn off camera
                  </Button>
                </>
              ) : (
                <p className="leading-relaxed text-muted">
                  Turn on the camera to see a preview. You can change the camera and resolution at
                  any time.
                </p>
              )}
            </div>
          </div>
        </div>
        <section className="mt-12 max-w-2xl">
          <h2 className="text-xl font-semibold">If something is not working</h2>
          <div className="mt-3 divide-y divide-line border-y border-line">
            {TROUBLESHOOTING.map(({ question, answer }) => (
              <details key={question} className="group py-3">
                <summary className="rounded-sm">{question}</summary>
                <p className="mt-2 leading-relaxed text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
