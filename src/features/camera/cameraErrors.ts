export type CameraErrorCode =
  | 'unsupported'
  | 'insecure-context'
  | 'permission-denied'
  | 'not-found'
  | 'in-use'
  | 'disconnected'
  | 'constraints'
  | 'unknown';

export interface CameraProblem {
  code: CameraErrorCode;
  title: string;
  help: string;
}

const PROBLEMS: Record<CameraErrorCode, Omit<CameraProblem, 'code'>> = {
  unsupported: {
    title: 'This browser cannot open a camera',
    help: 'Use a current version of Chrome, Edge, Firefox or Safari.',
  },
  'insecure-context': {
    title: 'The camera needs a secure page',
    help: 'Open the studio over HTTPS or from localhost. Browsers block cameras on plain HTTP.',
  },
  'permission-denied': {
    title: 'Camera access is blocked',
    help: 'Allow the camera from the icon in the address bar, then try again. On Windows, also check Settings > Privacy & security > Camera.',
  },
  'not-found': {
    title: 'No camera found',
    help: 'Connect a camera and try again, or use the sample clip to explore the studio.',
  },
  'in-use': {
    title: 'Another app is using the camera',
    help: 'Close video calls and other tabs that use the camera, then try again.',
  },
  disconnected: {
    title: 'The camera was disconnected',
    help: 'Reconnect it, or choose another camera.',
  },
  constraints: {
    title: 'The camera rejected those settings',
    help: 'Choose another resolution or camera.',
  },
  unknown: {
    title: 'The camera did not start',
    help: 'Reconnect the camera or restart the browser, then try again.',
  },
};

export const cameraProblem = (code: CameraErrorCode): CameraProblem => ({
  code,
  ...PROBLEMS[code],
});

const CODE_BY_ERROR_NAME: Record<string, CameraErrorCode> = {
  NotAllowedError: 'permission-denied',
  SecurityError: 'permission-denied',
  NotFoundError: 'not-found',
  DevicesNotFoundError: 'not-found',
  NotReadableError: 'in-use',
  TrackStartError: 'in-use',
  AbortError: 'in-use',
  OverconstrainedError: 'constraints',
};

export function classifyCameraError(error: unknown): CameraProblem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  return cameraProblem(CODE_BY_ERROR_NAME[name] ?? 'unknown');
}
