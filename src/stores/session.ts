import { create } from 'zustand';
import type { CameraDevice, CameraState } from '@/features/camera/CameraController';
import type { GestureId } from '@/features/gestures/catalog';
import type { RecorderState } from '@/features/recording/RecorderController';
import type { VisionStatus } from '@/features/vision/VisionClient';

export interface Diagnostics {
  renderFps: number;
  inferenceFps: number;
  handsMs: number;
  segmentationMs: number;
  /** From grabbing a camera frame to having its hands, in milliseconds. */
  latencyMs: number;
  particles: number;
  renderSize: string;
  tier: string;
  renderer: string;
}

export type SourceKind = 'none' | 'camera' | 'sample';

export interface Session {
  source: SourceKind;
  camera: CameraState;
  devices: CameraDevice[];
  vision: VisionStatus;
  recorder: RecorderState;
  /** Gestures happening right now. */
  activeGestures: readonly GestureId[];
  /** How often each gesture was recognised since the studio opened. */
  gestureCounts: Partial<Record<GestureId, number>>;
  handsVisible: number;
  frozen: boolean;
  hasMoment: boolean;
  notice: { id: number; text: string } | null;
  graphicsError: string | null;
  diagnostics: Diagnostics | null;
}

export const initialSession: Session = {
  source: 'none',
  camera: { status: 'idle' },
  devices: [],
  vision: { phase: 'off' },
  recorder: { status: 'idle' },
  activeGestures: [],
  gestureCounts: {},
  handsVisible: 0,
  frozen: false,
  hasMoment: false,
  notice: null,
  graphicsError: null,
  diagnostics: null,
};

/** What the running studio reports to the interface. Written by the runtime only. */
export const useSession = create<Session>()(() => initialSession);
