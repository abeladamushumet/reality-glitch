import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecorderController, type RecorderState } from '@/features/recording/RecorderController';

class FakeMediaRecorder {
  static latest: FakeMediaRecorder;
  static chunk = new Blob(['frame']);
  state: RecordingState = 'inactive';
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: MediaStream, options: MediaRecorderOptions) {
    this.mimeType = options.mimeType ?? '';
    FakeMediaRecorder.latest = this;
  }
  start() {
    this.state = 'recording';
  }
  pause() {
    this.state = 'paused';
  }
  resume() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: FakeMediaRecorder.chunk });
    this.onstop?.();
  }
}

const FORMAT = { mimeType: 'video/webm;codecs=vp9', container: 'webm', label: 'WebM' } as const;

function setUp() {
  const track = { stop: vi.fn() };
  const canvas = {
    width: 1280,
    height: 720,
    captureStream: vi.fn(() => ({ getTracks: () => [track] })),
  } as unknown as HTMLCanvasElement;
  const states: RecorderState[] = [];
  const clock = { time: 0 };
  const recorder = new RecorderController(
    (state) => states.push(state),
    () => clock.time,
  );
  return { recorder, canvas, states, clock, track };
}

beforeEach(() => {
  FakeMediaRecorder.chunk = new Blob(['frame']);
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

describe('RecorderController', () => {
  it('records the canvas and hands over a file', () => {
    const { recorder, canvas, states, clock, track } = setUp();
    recorder.start(canvas, FORMAT, 'matrix');
    clock.time = 4000;
    recorder.stop();
    expect(canvas.captureStream).toHaveBeenCalled();
    expect(states.at(-1)).toMatchObject({
      status: 'ready',
      recording: { container: 'webm', duration: 4, size: 5 },
    });
    expect(track.stop).toHaveBeenCalled();
  });

  it('does not count pauses', () => {
    const { recorder, canvas, clock } = setUp();
    recorder.start(canvas, FORMAT, 'matrix');
    clock.time = 2000;
    recorder.pause();
    clock.time = 9000;
    recorder.resume();
    clock.time = 10_000;
    expect(recorder.duration).toBe(3);
  });

  it('uses the extension of the format the browser really produced', () => {
    const { recorder, canvas, states } = setUp();
    recorder.start(canvas, { ...FORMAT, mimeType: 'video/mp4', container: 'mp4' }, 'chaos');
    FakeMediaRecorder.latest.mimeType = 'video/webm;codecs=vp8';
    recorder.stop();
    const last = states.at(-1);
    expect(last?.status === 'ready' && last.recording.fileName).toMatch(/\.webm$/);
  });

  it('keeps what was recorded when the encoder fails', () => {
    const { recorder, canvas, states } = setUp();
    recorder.start(canvas, FORMAT, 'chaos');
    FakeMediaRecorder.latest.ondataavailable?.({ data: new Blob(['earlier']) });
    FakeMediaRecorder.latest.state = 'inactive';
    FakeMediaRecorder.latest.onerror?.();
    expect(states.at(-1)?.status).toBe('ready');
    expect(recorder.isActive).toBe(false);
  });

  it('reports an empty recording instead of offering a broken file', () => {
    const { recorder, canvas, states } = setUp();
    FakeMediaRecorder.chunk = new Blob([]);
    recorder.start(canvas, FORMAT, 'chaos');
    recorder.stop();
    expect(states.at(-1)?.status).toBe('error');
  });

  it('frees the video when it is discarded', () => {
    const { recorder, canvas, states } = setUp();
    recorder.start(canvas, FORMAT, 'chaos');
    recorder.stop();
    recorder.discard();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:recording');
    expect(states.at(-1)).toEqual({ status: 'idle' });
  });
});
