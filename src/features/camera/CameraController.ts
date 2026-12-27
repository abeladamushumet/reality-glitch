import { cameraProblem, classifyCameraError, type CameraProblem } from './cameraErrors';
import { buildConstraints, isSameRequest, type CameraRequest } from './constraints';

export interface NegotiatedSettings {
  width: number;
  height: number;
  frameRate: number | null;
  deviceId: string | null;
  facingMode: string | null;
  label: string;
}

export type CameraState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'live'; settings: NegotiatedSettings }
  | { status: 'error'; problem: CameraProblem };

export interface CameraDevice {
  deviceId: string;
  label: string;
}

type MediaDevicesLike = Pick<
  MediaDevices,
  'getUserMedia' | 'enumerateDevices' | 'addEventListener' | 'removeEventListener'
>;

interface Listeners {
  onState: (state: CameraState) => void;
  onDevices: (devices: CameraDevice[]) => void;
  onStream: (stream: MediaStream | null) => void;
}

/** Owns the camera stream: opening, switching, recovery and release. */
export class CameraController {
  private stream: MediaStream | null = null;
  private activeRequest: CameraRequest | null = null;
  private lostDevice = false;
  /** Bumped on every start and stop, so a slow getUserMedia cannot revive a cancelled session. */
  private session = 0;

  constructor(
    private readonly listeners: Listeners,
    private readonly mediaDevices: MediaDevicesLike | undefined = navigator.mediaDevices,
    private readonly secureContext = window.isSecureContext,
  ) {
    this.mediaDevices?.addEventListener('devicechange', this.handleDeviceChange);
  }

  async start(request: CameraRequest) {
    if (!this.secureContext) return this.fail(cameraProblem('insecure-context'));
    if (!this.mediaDevices?.getUserMedia) return this.fail(cameraProblem('unsupported'));
    if (this.isLive && this.activeRequest && isSameRequest(this.activeRequest, request)) return;

    const session = ++this.session;
    // Many webcams refuse a second stream, so the old one has to go first.
    this.releaseStream();
    this.listeners.onState({ status: 'starting' });

    try {
      const stream = await this.mediaDevices.getUserMedia(buildConstraints(request));
      if (session !== this.session) {
        stopTracks(stream);
        return;
      }
      this.adopt(stream, request);
      await this.refreshDevices();
    } catch (error) {
      if (session === this.session) this.fail(classifyCameraError(error));
    }
  }

  stop() {
    this.session++;
    this.lostDevice = false;
    this.activeRequest = null;
    this.releaseStream();
    this.listeners.onState({ status: 'idle' });
  }

  async refreshDevices() {
    if (!this.mediaDevices?.enumerateDevices) return;
    const all = await this.mediaDevices.enumerateDevices();
    const cameras = all
      .filter((device) => device.kind === 'videoinput' && device.deviceId !== '')
      .map((device, i) => ({
        deviceId: device.deviceId,
        label: device.label || `Camera ${i + 1}`,
      }));
    this.listeners.onDevices(cameras);
  }

  dispose() {
    this.mediaDevices?.removeEventListener('devicechange', this.handleDeviceChange);
    this.stop();
  }

  private get isLive() {
    return this.stream?.getVideoTracks()[0]?.readyState === 'live';
  }

  private adopt(stream: MediaStream, request: CameraRequest) {
    const track = stream.getVideoTracks()[0];
    if (!track) {
      stopTracks(stream);
      return this.fail(cameraProblem('not-found'));
    }
    this.stream = stream;
    this.activeRequest = request;
    this.lostDevice = false;
    // `ended` fires when the device goes away, not when we call stop() ourselves.
    track.addEventListener('ended', () => {
      if (this.stream !== stream) return;
      this.lostDevice = true;
      this.releaseStream();
      this.fail(cameraProblem('disconnected'));
    });
    this.listeners.onStream(stream);
    this.listeners.onState({ status: 'live', settings: readSettings(track) });
  }

  private readonly handleDeviceChange = () => {
    void this.refreshDevices();
    if (this.lostDevice && this.activeRequest) void this.start(this.activeRequest);
  };

  private releaseStream() {
    if (!this.stream) return;
    stopTracks(this.stream);
    this.stream = null;
    this.listeners.onStream(null);
  }

  private fail(problem: CameraProblem) {
    this.listeners.onState({ status: 'error', problem });
  }
}

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

/** What the camera actually delivers, which is often not what was asked for. */
function readSettings(track: MediaStreamTrack): NegotiatedSettings {
  const settings = track.getSettings();
  return {
    width: settings.width ?? 0,
    height: settings.height ?? 0,
    frameRate: settings.frameRate ?? null,
    deviceId: settings.deviceId ?? null,
    facingMode: settings.facingMode ?? null,
    label: track.label,
  };
}
