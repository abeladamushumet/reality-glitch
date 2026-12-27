import { useEffect } from 'react';
import type { ActionId } from '@/features/effects/EffectDirector';
import { MODES } from '@/features/effects/modes';
import { getStudio } from '@/studio/StudioRuntime';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';

export const ACTION_KEYS: Record<ActionId, string> = {
  glitch: 'g',
  breakup: 'b',
  attract: 'p',
  freeze: 'f',
  reverse: 'z',
  rgb: 'x',
  explode: 'e',
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input:not([type=range]), select, textarea');

/** Single-key control: 1 to 8 pick a mode, letters trigger effects, R records. */
export function useStudioShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
      const key = event.key.toLowerCase();
      const mode = MODES[Number(key) - 1];
      if (mode) {
        useSettings.getState().update({ mode: mode.id });
        return;
      }
      if (key === 'r') {
        const { status } = useSession.getState().recorder;
        if (status === 'recording' || status === 'paused') getStudio().stopRecording();
        else if (status !== 'saving') getStudio().startRecording();
        return;
      }
      const action = (Object.keys(ACTION_KEYS) as ActionId[]).find((id) => ACTION_KEYS[id] === key);
      if (action) getStudio().press(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
