/** Indices into MediaPipe's 21-point hand model. */
export const HAND = {
  wrist: 0,
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20],
} as const;

export const LANDMARK_COUNT = 21;

export const HAND_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
];

export type Handedness = 'Left' | 'Right';

/** One hand as reported by the model. Points are packed as x, y, z triples. */
export interface RawHand {
  /** Image coordinates, 0 to 1, origin at the top left of the unmirrored frame. */
  image: Float32Array;
  /** Metres relative to the hand's centre. Unaffected by distance from the camera. */
  world: Float32Array;
  handedness: Handedness;
  score: number;
}
