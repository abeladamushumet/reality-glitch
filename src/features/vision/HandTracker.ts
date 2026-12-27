import type { Point } from '@/lib/math';
import { HAND, type Handedness, type RawHand } from './landmarks';
import { OneEuroFilter } from './OneEuroFilter';

export interface TrackedHand {
  id: number;
  handedness: Handedness;
  score: number;
  /**
   * Smoothed image landmarks in the performer's mirror view: moving towards
   * your own left always decreases x, whatever the preview shows.
   */
  image: Float32Array;
  world: Float32Array;
  palm: Point;
  firstSeen: number;
  lastSeen: number;
}

interface Track extends TrackedHand {
  imageFilter: OneEuroFilter;
  worldFilter: OneEuroFilter;
}

/** Tolerates a few dropped detections before a hand counts as gone. */
const LOST_AFTER_MS = 260;
/** A detection further than this from a track (in frame widths) is a different hand. */
const MAX_JUMP = 0.38;

const PALM_POINTS = [HAND.wrist, HAND.index[0], HAND.middle[0], HAND.ring[0], HAND.pinky[0]];

export function palmCentre(image: Float32Array): Point {
  let x = 0;
  let y = 0;
  for (const i of PALM_POINTS) {
    x += image[i * 3] ?? 0;
    y += image[i * 3 + 1] ?? 0;
  }
  return { x: x / PALM_POINTS.length, y: y / PALM_POINTS.length };
}

function mirrorInPlace(image: Float32Array) {
  for (let i = 0; i < image.length; i += 3) image[i] = 1 - (image[i] ?? 0);
}

/** Gives detections a stable identity over time and removes jitter. */
export class HandTracker {
  private tracks: Track[] = [];
  private nextId = 1;

  update(detections: RawHand[], timeMs: number): readonly TrackedHand[] {
    const unmatched = new Set(this.tracks);
    for (const detection of detections) {
      mirrorInPlace(detection.image);
      const palm = palmCentre(detection.image);
      const track = this.closest(palm, detection.handedness, unmatched) ?? this.open(timeMs);
      unmatched.delete(track);
      track.image = track.imageFilter.filter(detection.image, timeMs);
      track.world = track.worldFilter.filter(detection.world, timeMs);
      track.palm = palmCentre(track.image);
      track.handedness = detection.handedness;
      track.score = detection.score;
      track.lastSeen = timeMs;
    }
    this.tracks = this.tracks.filter((track) => timeMs - track.lastSeen <= LOST_AFTER_MS);
    return this.tracks;
  }

  reset() {
    this.tracks = [];
  }

  private closest(palm: Point, handedness: Handedness, candidates: Set<Track>) {
    let best: Track | undefined;
    let bestCost = MAX_JUMP;
    for (const track of candidates) {
      const distance = Math.hypot(track.palm.x - palm.x, track.palm.y - palm.y);
      // Labels flicker when hands cross, so a mismatch is a penalty and not a veto.
      const cost = distance + (track.handedness === handedness ? 0 : 0.12);
      if (cost < bestCost) {
        best = track;
        bestCost = cost;
      }
    }
    return best;
  }

  private open(timeMs: number): Track {
    const track: Track = {
      id: this.nextId++,
      handedness: 'Right',
      score: 0,
      image: new Float32Array(),
      world: new Float32Array(),
      palm: { x: 0, y: 0 },
      firstSeen: timeMs,
      lastSeen: timeMs,
      imageFilter: new OneEuroFilter(),
      // World landmarks are in metres, so speeds are far smaller than in image space.
      worldFilter: new OneEuroFilter(2, 60),
    };
    this.tracks.push(track);
    return track;
  }
}
