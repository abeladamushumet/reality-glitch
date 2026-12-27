import { describe, expect, it, vi } from 'vitest';
import {
  CameraController,
  type CameraDevice,
  type CameraState,
} from '@/features/camera/CameraController';

class FakeTrack extends EventTarget {
  readyState: MediaStreamTrackState = 'live';
  label = 'Test camera';
  constructor(private readonly settings: MediaTrackSettings) {
    super();
  }
  getSettings = () => this.settings;
  stop = vi.fn(() => {
    this.readyState = 'ended';
  });
  unplug() {
    this.readyState = 'ended';
    this.dispatchEvent(new Event('ended'));
  }
}

function setUp() {
  const tracks: FakeTrack[] = [];
  const devices = Object.assign(new EventTarget(), {
    getUserMedia: vi.fn(() => {
      // Like many laptops: 1080p was asked for, 720p is what comes back.
      const track = new FakeTrack({ width: 1280, height: 720, frameRate: 30, deviceId: 'a' });
      tracks.push(track);
      return Promise.resolve({
        getTracks: () => [track],
        getVideoTracks: () => [track],
      } as unknown as MediaStream);
    }),
    enumerateDevices: vi.fn(() =>
      Promise.resolve([
        { kind: 'videoinput', deviceId: 'a', label: 'Test camera' },
        { kind: 'audioinput', deviceId: 'm', label: 'Microphone' },
        { kind: 'videoinput', deviceId: 'b', label: '' },
      ] as MediaDeviceInfo[]),
    ),
  });
  const states: CameraState[] = [];
  const streams: (MediaStream | null)[] = [];
  let listed: CameraDevice[] = [];
  const controller = new CameraController(
    {
      onState: (state) => states.push(state),
      onStream: (stream) => streams.push(stream),
      onDevices: (found) => (listed = found),
    },
    devices,
    true,
  );
  return { controller, devices, tracks, states, streams, listed: () => listed };
}

describe('camera lifecycle', () => {
  it('reports the resolution the camera really delivers', async () => {
    const { controller, states } = setUp();
    await controller.start({ resolution: '1080p' });
    expect(states.map((s) => s.status)).toEqual(['starting', 'live']);
    expect(states.at(-1)).toMatchObject({ settings: { width: 1280, height: 720 } });
  });

  it('lists cameras only, and names the ones without a label', async () => {
    const { controller, listed } = setUp();
    await controller.start({ resolution: '720p' });
    expect(listed()).toEqual([
      { deviceId: 'a', label: 'Test camera' },
      { deviceId: 'b', label: 'Camera 2' },
    ]);
  });

  it('does not restart for an identical request', async () => {
    const { controller, devices } = setUp();
    await controller.start({ resolution: '720p' });
    await controller.start({ resolution: '720p' });
    expect(devices.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('stops the old camera before opening the next one', async () => {
    const { controller, tracks } = setUp();
    await controller.start({ resolution: '720p' });
    await controller.start({ resolution: '720p', deviceId: 'b' });
    expect(tracks[0]?.stop).toHaveBeenCalled();
    expect(tracks[1]?.readyState).toBe('live');
  });

  it('stops every track on stop', async () => {
    const { controller, tracks, states, streams } = setUp();
    await controller.start({ resolution: '720p' });
    controller.stop();
    expect(tracks.every((track) => track.readyState === 'ended')).toBe(true);
    expect(streams.at(-1)).toBeNull();
    expect(states.at(-1)).toEqual({ status: 'idle' });
  });

  it('releases a camera that opens after the user already left', async () => {
    const { controller, tracks, states } = setUp();
    const starting = controller.start({ resolution: '720p' });
    controller.stop();
    await starting;
    expect(tracks[0]?.stop).toHaveBeenCalled();
    expect(states.at(-1)).toEqual({ status: 'idle' });
  });

  it('explains a denied permission', async () => {
    const { controller, devices, states } = setUp();
    devices.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
    await controller.start({ resolution: '720p' });
    expect(states.at(-1)).toMatchObject({
      status: 'error',
      problem: { code: 'permission-denied' },
    });
  });

  it('comes back by itself when an unplugged camera returns', async () => {
    const { controller, devices, tracks, states } = setUp();
    await controller.start({ resolution: '720p' });
    tracks[0]?.unplug();
    expect(states.at(-1)).toMatchObject({ problem: { code: 'disconnected' } });
    devices.dispatchEvent(new Event('devicechange'));
    await vi.waitFor(() => expect(states.at(-1)?.status).toBe('live'));
  });
});
