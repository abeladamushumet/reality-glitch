import { describe, expect, it } from 'vitest';
import { classifyCameraError } from '@/features/camera/cameraErrors';
import { buildConstraints, isSameRequest } from '@/features/camera/constraints';

const video = (request: Parameters<typeof buildConstraints>[0]) =>
  buildConstraints(request).video as MediaTrackConstraints;

describe('buildConstraints', () => {
  it('asks for a resolution without insisting on it', () => {
    expect(video({ resolution: '1080p' })).toMatchObject({
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      facingMode: 'user',
    });
  });

  it('insists on the chosen device and never asks for sound', () => {
    const constraints = video({ resolution: '720p', deviceId: 'abc', facingMode: 'user' });
    expect(constraints.deviceId).toEqual({ exact: 'abc' });
    expect(constraints.facingMode).toBeUndefined();
    expect(buildConstraints({ resolution: '720p' }).audio).toBe(false);
  });

  it('compares requests by value', () => {
    expect(isSameRequest({ resolution: '720p' }, { resolution: '720p' })).toBe(true);
    expect(isSameRequest({ resolution: '720p' }, { resolution: '1080p' })).toBe(false);
  });
});

describe('classifyCameraError', () => {
  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['NotFoundError', 'not-found'],
    ['NotReadableError', 'in-use'],
    ['OverconstrainedError', 'constraints'],
    ['SomethingElse', 'unknown'],
  ])('turns %s into advice for %s', (name, code) => {
    const problem = classifyCameraError(new DOMException('', name));
    expect(problem.code).toBe(code);
    expect(problem.help.length).toBeGreaterThan(20);
  });
});
