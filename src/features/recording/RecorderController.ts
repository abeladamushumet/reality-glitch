import {
  bitrateFor,
  containerOf,
  recordingFileName,
  type Container,
  type RecordingFormat,
} from './formats';

export interface Recording {
  url: string;
  fileName: string;
  container: Container;
  mimeType: string;
  size: number;
  duration: number;
}

export type RecorderState =
  | { status: 'idle' }
  | { status: 'recording' }
  | { status: 'paused' }
  | { status: 'saving' }
  | { status: 'ready'; recording: Recording }
  | { status: 'error'; message: string };

const CAPTURE_FPS = 30;
/** Regular chunks keep what was recorded so far if the encoder fails later. */
const CHUNK_MS = 1000;

/** Records the studio canvas, so files contain exactly what is on screen. */
export class RecorderController {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private startedAt = new Date();
  private mode = '';
  private elapsedMs = 0;
  private resumedAt: number | null = null;
  private current: Recording | null = null;
  private failure: string | null = null;

  constructor(
    private readonly onState: (state: RecorderState) => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Recorded time in seconds, without pauses. */
  get duration() {
    const running = this.resumedAt === null ? 0 : this.now() - this.resumedAt;
    return (this.elapsedMs + running) / 1000;
  }

  get isActive() {
    return this.recorder !== null;
  }

  start(canvas: HTMLCanvasElement, format: RecordingFormat, mode: string) {
    if (this.recorder) return;
    this.discard();
    this.chunks = [];
    this.failure = null;
    this.elapsedMs = 0;
    this.mode = mode;
    this.startedAt = new Date();
    try {
      this.stream = canvas.captureStream(CAPTURE_FPS);
      this.recorder = new MediaRecorder(this.stream, {
        mimeType: format.mimeType,
        videoBitsPerSecond: bitrateFor(canvas.width, canvas.height, CAPTURE_FPS),
      });
    } catch (error) {
      console.error('Recording could not start.', error);
      this.releaseStream();
      this.recorder = null;
      this.onState({
        status: 'error',
        message: 'This browser could not start recording. Try another format.',
      });
      return;
    }
    this.recorder.ondataavailable = ({ data }) => {
      if (data.size > 0) this.chunks.push(data);
    };
    this.recorder.onstop = () => this.finish();
    this.recorder.onerror = () => {
      this.failure = 'The video encoder stopped.';
      this.stop();
    };
    this.recorder.start(CHUNK_MS);
    this.resumedAt = this.now();
    this.onState({ status: 'recording' });
  }

  pause() {
    if (this.recorder?.state !== 'recording') return;
    this.recorder.pause();
    this.bankElapsed();
    this.onState({ status: 'paused' });
  }

  resume() {
    if (this.recorder?.state !== 'paused') return;
    this.recorder.resume();
    this.resumedAt = this.now();
    this.onState({ status: 'recording' });
  }

  stop() {
    if (!this.recorder) return;
    this.bankElapsed();
    this.onState({ status: 'saving' });
    // After an encoder error the recorder is already inactive and will not fire `stop` again.
    if (this.recorder.state === 'inactive') this.finish();
    else this.recorder.stop();
  }

  /** Frees the finished recording's memory. */
  discard() {
    if (this.current) URL.revokeObjectURL(this.current.url);
    this.current = null;
    if (!this.recorder) this.onState({ status: 'idle' });
  }

  private bankElapsed() {
    if (this.resumedAt !== null) this.elapsedMs += this.now() - this.resumedAt;
    this.resumedAt = null;
  }

  private finish() {
    if (!this.recorder) return;
    const mimeType = this.recorder.mimeType || this.chunks[0]?.type || 'video/webm';
    this.recorder = null;
    this.releaseStream();
    const blob = new Blob(this.chunks, { type: mimeType });
    this.chunks = [];
    if (blob.size === 0) {
      this.onState({
        status: 'error',
        message: this.failure ?? 'The recording is empty. Record for at least a second.',
      });
      return;
    }
    const container = containerOf(mimeType);
    this.current = {
      url: URL.createObjectURL(blob),
      fileName: recordingFileName(this.startedAt, this.mode, container),
      container,
      mimeType,
      size: blob.size,
      duration: this.duration,
    };
    this.onState({ status: 'ready', recording: this.current });
  }

  private releaseStream() {
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
  }
}
