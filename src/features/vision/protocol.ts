import type { RawHand } from './landmarks';

export interface PersonMask {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface VisionConfig {
  wasmPath: string;
  handModelPath: string;
  segmenterModelPath: string;
}

export type VisionRequest =
  | { type: 'init'; config: VisionConfig }
  | { type: 'frame'; bitmap: ImageBitmap; timestamp: number; segment: boolean };

export type Delegate = 'GPU' | 'CPU';

export type VisionResponse =
  | { type: 'ready'; hands: Delegate | null; segmentation: Delegate | null }
  | {
      type: 'result';
      timestamp: number;
      hands: RawHand[];
      mask: PersonMask | null;
      handsMs: number;
      segmentationMs: number;
    }
  | { type: 'frame-error'; message: string };

/** How confident the model must be before a hand is reported or kept. */
export const HAND_CONFIDENCE = { detection: 0.55, presence: 0.55, tracking: 0.5 } as const;

/** Long edge of the frame sent for inference. Both models downscale further internally. */
export const INFERENCE_WIDTH = 512;
