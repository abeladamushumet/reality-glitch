import { describe, expect, it } from 'vitest';
import {
  bitrateFor,
  containerOf,
  formatDuration,
  formatFileSize,
  recordingFileName,
  supportedFormats,
} from '@/features/recording/formats';

describe('supportedFormats', () => {
  it('offers only what the browser can record', () => {
    const firefox = supportedFormats(
      (type) => type.startsWith('video/webm') && !type.includes('vp9'),
    );
    expect(firefox.map((f) => f.label)).toEqual(['WebM (VP8)']);
    expect(supportedFormats(() => false)).toEqual([]);
  });

  it('lists each codec once', () => {
    const labels = supportedFormats(() => true).map((f) => f.label);
    expect(labels).toEqual(['MP4 (H.264)', 'WebM (VP9)', 'WebM (VP8)']);
  });

  it('falls back to a bare container when no codec is confirmed', () => {
    expect(supportedFormats((type) => type === 'video/mp4').map((f) => f.label)).toEqual(['MP4']);
  });
});

describe('file details', () => {
  it('names files after what was really recorded', () => {
    const date = new Date(2026, 0, 5, 9, 3, 7);
    expect(containerOf('video/webm;codecs=vp9')).toBe('webm');
    expect(containerOf('video/mp4;codecs=avc1.640028')).toBe('mp4');
    expect(recordingFileName(date, 'matrix', 'webm')).toBe(
      'reality-glitch-matrix-2026-01-05-090307.webm',
    );
  });

  it('formats time and size', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(75.9)).toBe('1:15');
    expect(formatFileSize(400)).toBe('1 KB');
    expect(formatFileSize(2_450_000)).toBe('2.5 MB');
  });

  it('keeps the bitrate within a sane range', () => {
    expect(bitrateFor(320, 240)).toBe(4_000_000);
    expect(bitrateFor(3840, 2160)).toBe(20_000_000);
    expect(bitrateFor(1920, 1080)).toBeGreaterThan(bitrateFor(1280, 720));
  });
});
