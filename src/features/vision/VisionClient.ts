import {
  INFERENCE_WIDTH,
  type Delegate,
  type VisionConfig,
  type VisionRequest,
  type VisionResponse,
} from './protocol';

export type VisionStatus =
  | { phase: 'off' }
  | { phase: 'loading' }
  | { phase: 'ready'; hands: Delegate | null; segmentation: Delegate | null }
  | { phase: 'failed'; reason: string };

export type VisionResult = Extract<VisionResponse, { type: 'result' }>;

interface Callbacks {
  onStatus: (status: VisionStatus) => void;
  onResult: (result: VisionResult) => void;
}

const MAX_CONSECUTIVE_ERRORS = 20;

/**
 * Main-thread side of the inference worker. Only one frame is ever in flight:
 * if the models are slower than the camera, frames are skipped, never queued.
 */
export class VisionClient {
  private worker: Worker | null = null;
  private ready = false;
  private busy = false;
  private hasSegmentation = false;
  private lastTimestamp = 0;
  private lastSubmitted = 0;
  private frameCount = 0;
  private errorStreak = 0;
  /** Minimum milliseconds between inferences. The quality governor raises it on slow machines. */
  minInterval = 33;
  /** Segment every nth inferred frame. */
  segmentEvery = 1;

  constructor(
    private readonly callbacks: Callbacks,
    private readonly config: VisionConfig,
    private readonly createWorker: () => Worker = () =>
      new Worker(new URL('./vision.worker.ts', import.meta.url), { type: 'module' }),
  ) {}

  start() {
    if (this.worker) return;
    this.callbacks.onStatus({ phase: 'loading' });
    this.worker = this.createWorker();
    this.worker.onmessage = ({ data }: MessageEvent<VisionResponse>) => this.receive(data);
    this.worker.onerror = (event) => this.fail(event.message || 'The vision worker stopped.');
    this.post({ type: 'init', config: this.config });
  }

  restart() {
    this.stop();
    this.start();
  }

  stop() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = this.busy = false;
    this.errorStreak = 0;
    this.callbacks.onStatus({ phase: 'off' });
  }

  /** Offers a frame for inference. Returns false when it was skipped. */
  async submit(video: HTMLVideoElement, now: number): Promise<boolean> {
    if (!this.ready || this.busy || now - this.lastSubmitted < this.minInterval) return false;
    if (!video.videoWidth) return false;
    this.busy = true;
    this.lastSubmitted = now;
    try {
      const scale = Math.min(1, INFERENCE_WIDTH / Math.max(video.videoWidth, video.videoHeight));
      const bitmap = await createImageBitmap(video, {
        resizeWidth: Math.round(video.videoWidth * scale),
        resizeHeight: Math.round(video.videoHeight * scale),
        resizeQuality: 'low',
      });
      if (!this.worker) {
        bitmap.close();
        return false;
      }
      // MediaPipe rejects timestamps that do not strictly increase.
      const timestamp = Math.max(this.lastTimestamp + 1, Math.round(now));
      this.lastTimestamp = timestamp;
      const segment = this.hasSegmentation && this.frameCount++ % this.segmentEvery === 0;
      this.post({ type: 'frame', bitmap, timestamp, segment }, [bitmap]);
      return true;
    } catch {
      // The video can lose its frame between the check and the grab, e.g. while switching cameras.
      this.busy = false;
      return false;
    }
  }

  private receive(message: VisionResponse) {
    if (message.type === 'ready') {
      if (!message.hands && !message.segmentation) {
        this.fail('The vision models could not be loaded.');
        return;
      }
      this.ready = true;
      this.hasSegmentation = message.segmentation !== null;
      this.callbacks.onStatus({
        phase: 'ready',
        hands: message.hands,
        segmentation: message.segmentation,
      });
      return;
    }
    this.busy = false;
    if (message.type === 'result') {
      this.errorStreak = 0;
      this.callbacks.onResult(message);
    } else if (++this.errorStreak >= MAX_CONSECUTIVE_ERRORS) {
      this.fail(message.message);
    }
  }

  private fail(reason: string) {
    this.worker?.terminate();
    this.worker = null;
    this.ready = this.busy = false;
    this.callbacks.onStatus({ phase: 'failed', reason });
  }

  private post(message: VisionRequest, transfer: Transferable[] = []) {
    this.worker?.postMessage(message, transfer);
  }
}
