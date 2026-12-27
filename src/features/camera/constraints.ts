export type ResolutionId = '720p' | '1080p';

export const RESOLUTIONS: Record<ResolutionId, { width: number; height: number; label: string }> = {
  '720p': { width: 1280, height: 720, label: '720p' },
  '1080p': { width: 1920, height: 1080, label: '1080p' },
};

export interface CameraRequest {
  resolution: ResolutionId;
  deviceId?: string | undefined;
  facingMode?: 'user' | 'environment' | undefined;
}

/**
 * Resolution and frame rate are `ideal`, so a camera that cannot reach them
 * still opens at its best mode. The chosen device is `exact`: silently opening
 * a different camera than the one selected would be worse than an error.
 */
export function buildConstraints(request: CameraRequest): MediaStreamConstraints {
  const { width, height } = RESOLUTIONS[request.resolution];
  return {
    audio: false,
    video: {
      width: { ideal: width },
      height: { ideal: height },
      frameRate: { ideal: 30 },
      ...(request.deviceId
        ? { deviceId: { exact: request.deviceId } }
        : { facingMode: request.facingMode ?? 'user' }),
    },
  };
}

export const isSameRequest = (a: CameraRequest, b: CameraRequest) =>
  a.resolution === b.resolution && a.deviceId === b.deviceId && a.facingMode === b.facingMode;
