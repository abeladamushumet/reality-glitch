import { useEffect } from 'react';
import { Notice } from '@/components/Notice';
import { Calibrate } from '@/pages/Calibrate';
import { Landing } from '@/pages/Landing';
import { Setup } from '@/pages/Setup';
import { Studio } from '@/pages/Studio';
import { stopStudio } from '@/studio/StudioRuntime';
import { useRoute, type Route } from './router';

const TITLES: Record<Route, string> = {
  home: 'Reality Glitch',
  setup: 'Camera setup | Reality Glitch',
  calibrate: 'Practice gestures | Reality Glitch',
  studio: 'Studio | Reality Glitch',
};

export function App() {
  const route = useRoute();

  useEffect(() => {
    document.title = TITLES[route];
    window.scrollTo(0, 0);
    // Setup, practice and studio share one running camera. The home page never has one.
    if (route === 'home') stopStudio();
  }, [route]);

  return (
    <>
      {route === 'home' && <Landing />}
      {route === 'setup' && <Setup />}
      {route === 'calibrate' && <Calibrate />}
      {route === 'studio' && <Studio />}
      <Notice />
    </>
  );
}
