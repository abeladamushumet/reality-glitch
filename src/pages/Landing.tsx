import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { hrefFor } from '@/app/router';
import { Button, ButtonLink } from '@/components/Button';
import { GestureIcon } from '@/components/GestureIcon';
import { Logo } from '@/components/Logo';
import { MODES } from '@/features/effects/modes';
import { GESTURES } from '@/features/gestures/catalog';

const REPOSITORY = 'https://github.com/abeladamushumet/reality-glitch';

export function Landing() {
  return (
    <>
      <Hero />
      <main className="mx-auto max-w-6xl px-5">
        <GestureSection />
        <ModeSection />
        <PipelineSection />
        <PrivacySection />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-muted">
          <Logo />
          <a href={REPOSITORY} className="rounded-sm underline underline-offset-4 hover:text-ink">
            Source code on GitHub
          </a>
        </div>
      </footer>
    </>
  );
}

/** The same line of type at three widths: one voice, bent the way the studio bends a picture. */
function Headline() {
  return (
    <h1 className="display-type text-[clamp(2.6rem,7.4vw,6.4rem)]">
      <span className="block [font-stretch:150%]">Your gestures.</span>
      <span className="block [font-stretch:100%]">Your reality.</span>
      <span className="block [font-stretch:58%]">Your rules.</span>
    </h1>
  );
}

function Hero() {
  const video = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    // The clip is glitchy by nature, so it only starts by itself when motion is welcome.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    video.current?.play().catch(() => setIsPlaying(false));
  }, []);

  const toggle = () => {
    if (isPlaying) video.current?.pause();
    else void video.current?.play();
  };

  return (
    <header className="relative flex min-h-[max(100dvh,36rem)] flex-col overflow-hidden">
      <video
        ref={video}
        src="./demo/hero.mp4"
        poster="./demo/hero.jpg"
        muted
        loop
        playsInline
        aria-label="A figure raises a finger and the picture glitches, opens a palm and dissolves into particles, then pinches to gather them."
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="absolute inset-0 h-full w-full object-cover object-[60%_30%] lg:left-[18%] lg:w-[82%]"
      />
      <div className="absolute inset-0 bg-linear-to-t from-stage via-stage/55 to-stage/20 lg:bg-linear-to-r lg:from-stage lg:from-22% lg:via-stage/60 lg:via-48% lg:to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-stage to-transparent" />

      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <a href={REPOSITORY} className="rounded-sm underline underline-offset-4 hover:text-violet">
          GitHub
        </a>
      </div>
      <div className="relative mx-auto mt-auto w-full max-w-6xl px-5 pb-10 lg:my-auto">
        <Headline />
        <p className="mt-7 max-w-md text-lg leading-relaxed">
          A webcam effects studio you control with your hands. Raise a finger to break the picture,
          open your palm to turn into particles, close your fist to stop time.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink variant="primary" href={hrefFor('setup')} className="px-6! py-3.5!">
            Start studio
            <ArrowRight size={17} aria-hidden="true" />
          </ButtonLink>
          <Button onClick={toggle} className="px-5! py-3.5!">
            {isPlaying ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {isPlaying ? 'Pause demo' : 'Play demo'}
          </Button>
        </div>
        <p className="mt-6 max-w-md text-sm leading-snug text-muted">
          The demo shows the studio’s own output. Its subject is a computer-generated figure,
          tracked by the same models that will track you.
        </p>
      </div>
    </header>
  );
}

function GestureSection() {
  return (
    <section className="py-20" aria-labelledby="gestures">
      <h2 id="gestures" className="display-type text-4xl [font-stretch:115%]">
        Seven gestures
      </h2>
      <p className="mt-4 max-w-xl leading-relaxed text-muted">
        The studio follows 21 points on each hand. These are the points it saw in each pose. Every
        effect also has a button and a key, so your hands are optional.
      </p>
      <ul className="mt-10 border-t border-line">
        {GESTURES.map(({ id, name, effect, how }) => (
          <li
            key={id}
            className="grid grid-cols-[5.5rem_1fr] items-center gap-x-6 gap-y-1 border-b border-line py-4 md:grid-cols-[7rem_13rem_14rem_1fr]"
          >
            <GestureIcon gesture={id} className="row-span-3 h-16 text-cyan md:row-span-1" />
            <h3 className="text-lg font-semibold">{name}</h3>
            <p className="text-violet">{effect}</p>
            <p className="leading-snug text-muted">{how}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ModeSection() {
  return (
    <section className="py-20" aria-labelledby="modes">
      <h2 id="modes" className="display-type text-4xl [font-stretch:115%]">
        Eight ways to be seen
      </h2>
      <ul className="mt-10 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map(({ id, name, summary }) => (
          <li key={id}>
            <img
              src={`./demo/modes/${id}.jpg`}
              alt=""
              width={640}
              height={360}
              loading="lazy"
              className="aspect-video w-full object-cover"
            />
            <h3 className="mt-3 font-display text-[1.05rem] font-semibold">{name}</h3>
            <p className="mt-1 leading-snug text-muted">{summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PIPELINE = [
  {
    title: 'See',
    text: 'Two MediaPipe models run in a background thread. One finds up to two hands, the other separates you from the room.',
  },
  {
    title: 'Understand',
    text: 'Joint angles and hand speed are smoothed and must hold steady before they count as a gesture. A stray wave does nothing.',
  },
  {
    title: 'Break',
    text: 'GLSL shaders bend the picture, and up to 110,000 particles are simulated on the graphics card through WebGL 2.',
  },
  {
    title: 'Keep',
    text: 'The browser records exactly what you see and saves it as MP4 or WebM, whichever it supports.',
  },
] as const;

function PipelineSection() {
  return (
    <section className="py-20" aria-labelledby="pipeline">
      <h2 id="pipeline" className="display-type text-4xl [font-stretch:115%]">
        From camera to chaos
      </h2>
      <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {PIPELINE.map(({ title, text }) => (
          <li key={title} className="border-t-2 border-violet pt-4">
            <h3 className="text-lg font-semibold">{title}</h3>
            <p className="mt-2 leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PrivacySection() {
  return (
    <section
      className="grid gap-8 py-20 lg:grid-cols-[1fr_1.4fr] lg:items-end"
      aria-labelledby="privacy"
    >
      <h2 id="privacy" className="display-type text-4xl [font-stretch:115%]">
        Your camera stays yours
      </h2>
      <div className="space-y-4 text-lg leading-relaxed">
        <p>
          The camera starts only when you ask for it. Every frame is processed on this device, and
          nothing is uploaded: there is no server, no account and no analytics.
        </p>
        <p className="text-muted">
          Recordings exist only in your browser tab until you download them. The studio recognises
          hands and outlines, never who you are.
        </p>
        <ButtonLink variant="primary" href={hrefFor('setup')} className="mt-2 px-6! py-3.5!">
          Start studio
          <ArrowRight size={17} aria-hidden="true" />
        </ButtonLink>
      </div>
    </section>
  );
}
