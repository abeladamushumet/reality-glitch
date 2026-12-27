import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CameraRequest, ResolutionId } from '@/features/camera/constraints';
import type { QualityChoice } from '@/features/diagnostics/QualityGovernor';
import type { ModeId } from '@/features/effects/modes';
import {
  DEFAULT_PARTICLES,
  type EffectAmounts,
  type EffectKey,
  type ParticleSettings,
} from '@/features/effects/params';
import type { PinchThresholds } from '@/features/gestures/tuning';

export interface Settings {
  mode: ModeId;
  overrides: Partial<Record<ModeId, Partial<EffectAmounts>>>;
  layers: Partial<EffectAmounts>;
  intensity: number;
  particles: ParticleSettings;
  resolution: ResolutionId;
  deviceId: string | undefined;
  facingMode: CameraRequest['facingMode'];
  mirror: boolean;
  sensitivity: number;
  pinch: PinchThresholds | null;
  gesturesEnabled: boolean;
  quality: QualityChoice;
  reduceMotion: boolean;
  reduceFlashing: boolean;
  showSkeleton: boolean;
  showDiagnostics: boolean;
}

interface Actions {
  update: (patch: Partial<Settings>) => void;
  setOverride: (key: EffectKey, value: number) => void;
  setLayer: (key: EffectKey, value: number) => void;
  setParticle: (key: keyof ParticleSettings, value: number) => void;
  resetEffects: () => void;
}

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useSettings = create<Settings & Actions>()(
  persist(
    (set) => ({
      mode: 'reality-break',
      overrides: {},
      layers: {},
      intensity: 1,
      particles: DEFAULT_PARTICLES,
      resolution: '720p',
      deviceId: undefined,
      facingMode: undefined,
      mirror: true,
      sensitivity: 0.5,
      pinch: null,
      gesturesEnabled: true,
      quality: 'auto',
      reduceMotion: prefersReducedMotion(),
      reduceFlashing: prefersReducedMotion(),
      showSkeleton: true,
      showDiagnostics: false,

      update: (patch) => set(patch),
      setOverride: (key, value) =>
        set((s) => ({
          overrides: { ...s.overrides, [s.mode]: { ...s.overrides[s.mode], [key]: value } },
        })),
      setLayer: (key, value) => set((s) => ({ layers: { ...s.layers, [key]: value } })),
      setParticle: (key, value) => set((s) => ({ particles: { ...s.particles, [key]: value } })),
      resetEffects: () =>
        set((s) => ({
          overrides: { ...s.overrides, [s.mode]: {} },
          layers: {},
          intensity: 1,
          particles: DEFAULT_PARTICLES,
        })),
    }),
    {
      name: 'reality-glitch-settings',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // The camera ID identifies hardware on this device, so it only lives as long as the tab.
      partialize: ({ deviceId, ...rest }) => rest,
    },
  ),
);
