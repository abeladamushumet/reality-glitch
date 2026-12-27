export type Container = 'webm' | 'mp4';

export interface RecordingFormat {
  mimeType: string;
  container: Container;
  label: string;
}

/** MP4 comes first because it plays everywhere and most devices encode H.264 in hardware. */
const CANDIDATES: readonly RecordingFormat[] = [
  { mimeType: 'video/mp4;codecs=avc1.640028', container: 'mp4', label: 'MP4 (H.264)' },
  { mimeType: 'video/mp4;codecs=avc1.42E01F', container: 'mp4', label: 'MP4 (H.264)' },
  { mimeType: 'video/mp4', container: 'mp4', label: 'MP4' },
  { mimeType: 'video/webm;codecs=vp9', container: 'webm', label: 'WebM (VP9)' },
  { mimeType: 'video/webm;codecs=vp8', container: 'webm', label: 'WebM (VP8)' },
  { mimeType: 'video/webm', container: 'webm', label: 'WebM' },
];

const browserSupport = (mimeType: string) =>
  typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mimeType);

/** The formats this browser can really record, best first, at most one per codec label. */
export function supportedFormats(isSupported = browserSupport): RecordingFormat[] {
  const formats: RecordingFormat[] = [];
  for (const candidate of CANDIDATES) {
    const covered = formats.some(
      (f) =>
        f.label === candidate.label ||
        (f.container === candidate.container && !candidate.mimeType.includes('codecs')),
    );
    if (!covered && isSupported(candidate.mimeType)) formats.push(candidate);
  }
  return formats;
}

/** Trusts what the recorder says it wrote over what was requested. */
export const containerOf = (mimeType: string): Container =>
  mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';

export function recordingFileName(startedAt: Date, mode: string, container: Container) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${startedAt.getFullYear()}-${pad(startedAt.getMonth() + 1)}-${pad(startedAt.getDate())}`;
  const time = `${pad(startedAt.getHours())}${pad(startedAt.getMinutes())}${pad(startedAt.getSeconds())}`;
  return `reality-glitch-${mode}-${date}-${time}.${container}`;
}

export function formatDuration(totalSeconds: number) {
  const seconds = Math.floor(totalSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number) {
  return bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** Aims for clean gradients and noise, which are what glitch footage is made of. */
export function bitrateFor(width: number, height: number, fps = 30) {
  return Math.round(Math.min(20_000_000, Math.max(4_000_000, width * height * fps * 0.28)));
}
