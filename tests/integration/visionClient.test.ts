import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VisionRequest, VisionResponse } from '@/features/vision/protocol';
import { VisionClient, type VisionStatus } from '@/features/vision/VisionClient';

class FakeWorker {
  onmessage: ((event: { data: VisionResponse }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  received: VisionRequest[] = [];
  terminate = vi.fn();
  postMessage(message: VisionRequest) {
    this.received.push(message);
  }
  reply(data: VisionResponse) {
    this.onmessage?.({ data });
  }
  get frames() {
    return this.received.filter((message) => message.type === 'frame');
  }
}

const result = (timestamp: number): VisionResponse => ({
  type: 'result',
  timestamp,
  hands: [],
  mask: null,
  handsMs: 5,
  segmentationMs: 0,
});
const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;

function setUp() {
  const worker = new FakeWorker();
  const statuses: VisionStatus[] = [];
  const onResult = vi.fn();
  const client = new VisionClient(
    { onStatus: (status) => statuses.push(status), onResult },
    { wasmPath: 'w', handModelPath: 'h', segmenterModelPath: 's' },
    () => worker as unknown as Worker,
  );
  client.start();
  return { client, worker, statuses, onResult };
}

beforeEach(() => {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(() => Promise.resolve({ close: vi.fn() })),
  );
});

describe('VisionClient', () => {
  it('sends nothing until the models are ready', async () => {
    const { client, worker, statuses } = setUp();
    expect(await client.submit(video, 1000)).toBe(false);
    worker.reply({ type: 'ready', hands: 'GPU', segmentation: 'CPU' });
    expect(statuses.at(-1)).toMatchObject({ phase: 'ready', hands: 'GPU' });
    expect(await client.submit(video, 1100)).toBe(true);
  });

  it('never has more than one frame in flight', async () => {
    const { client, worker, onResult } = setUp();
    worker.reply({ type: 'ready', hands: 'GPU', segmentation: 'GPU' });
    await client.submit(video, 1000);
    expect(await client.submit(video, 1100)).toBe(false);
    worker.reply(result(1000));
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(await client.submit(video, 1200)).toBe(true);
    expect(worker.frames).toHaveLength(2);
  });

  it('respects the minimum interval and always increases timestamps', async () => {
    const { client, worker } = setUp();
    client.minInterval = 50;
    worker.reply({ type: 'ready', hands: 'GPU', segmentation: 'GPU' });
    await client.submit(video, 1000);
    worker.reply(result(1000));
    expect(await client.submit(video, 1030)).toBe(false);
    expect(await client.submit(video, 1060)).toBe(true);
    const [first, second] = worker.frames;
    expect(second && first && second.timestamp > first.timestamp).toBe(true);
  });

  it('keeps tracking hands without segmentation', async () => {
    const { client, worker } = setUp();
    worker.reply({ type: 'ready', hands: 'CPU', segmentation: null });
    await client.submit(video, 1000);
    expect(worker.frames[0]).toMatchObject({ segment: false });
  });

  it('reports a failure when no model loads or the worker crashes', () => {
    const first = setUp();
    first.worker.reply({ type: 'ready', hands: null, segmentation: null });
    expect(first.statuses.at(-1)?.phase).toBe('failed');
    const second = setUp();
    second.worker.onerror?.({ message: 'Out of memory' });
    expect(second.statuses.at(-1)).toEqual({ phase: 'failed', reason: 'Out of memory' });
    expect(second.worker.terminate).toHaveBeenCalled();
  });
});
