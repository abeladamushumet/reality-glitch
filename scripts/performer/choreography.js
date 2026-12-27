/**
 * Timeline for the synthetic performer. Coordinates are metres in front of the
 * figure; positive x is the performer's left (image right, before mirroring).
 */
const HAND_SHAPES = {
  relaxed: { curls: [0.28, 0.32, 0.36, 0.4], thumb: 0.15, thumbIn: 0, spread: 0 },
  palm: { curls: [0, 0, 0, 0], thumb: 0, thumbIn: 0, spread: 0.1 },
  point: { curls: [0, 0.95, 0.98, 1], thumb: 0.9, thumbIn: 0.7, spread: 0 },
  fist: { curls: [0.98, 1, 1, 1], thumb: 0.9, thumbIn: 0.6, spread: 0 },
  pinch: { curls: [0.44, 0.24, 0.16, 0.1], thumb: 0.34, thumbIn: 0.72, spread: 0.04 },
};

const DOWN = [-0.3, 0.72, 0.1];

/** [time, position, shape]; positions ease between keys, shapes blend over 0.25 s. */
const RIGHT_HAND = [
  [0, DOWN, 'relaxed'],
  [1.4, DOWN, 'relaxed'],
  [2.2, [-0.3, 1.36, 0.28], 'point'],
  [4.8, [-0.27, 1.38, 0.28], 'point'],
  [5.4, [-0.31, 1.36, 0.28], 'palm'],
  [7, [-0.25, 1.4, 0.28], 'palm'],
  [8.6, [-0.3, 1.34, 0.28], 'palm'],
  [9.2, [-0.29, 1.36, 0.28], 'pinch'],
  [10.8, [-0.2, 1.42, 0.3], 'pinch'],
  [12.2, [-0.3, 1.36, 0.28], 'pinch'],
  [12.8, [-0.29, 1.36, 0.28], 'fist'],
  [14.4, [-0.29, 1.36, 0.28], 'fist'],
  [14.9, [-0.29, 1.36, 0.28], 'palm'],
  [16, [-0.29, 1.36, 0.28], 'palm'],
  [16.5, [-0.34, 1.34, 0.3], 'relaxed'],
  [17.1, [-0.34, 1.34, 0.3], 'relaxed'],
  [17.45, [0.12, 1.36, 0.34], 'relaxed'],
  [18.6, [0.12, 1.36, 0.34], 'relaxed'],
  [19.6, [0.12, 1.36, 0.34], 'relaxed'],
  [19.95, [-0.36, 1.34, 0.3], 'relaxed'],
  [20.9, [-0.36, 1.34, 0.3], 'relaxed'],
  [21.6, [-0.1, 1.32, 0.36], 'palm'],
  [22.4, [-0.1, 1.32, 0.36], 'palm'],
  [22.85, [-0.37, 1.38, 0.28], 'palm'],
  [23.8, [-0.37, 1.38, 0.28], 'palm'],
  [24.8, DOWN, 'relaxed'],
  [25, DOWN, 'relaxed'],
];

const LEFT_DOWN = [0.3, 0.72, 0.1];
const LEFT_HAND = [
  [0, LEFT_DOWN, 'relaxed'],
  [20.9, LEFT_DOWN, 'relaxed'],
  [21.6, [0.1, 1.32, 0.36], 'palm'],
  [22.4, [0.1, 1.32, 0.36], 'palm'],
  [22.85, [0.37, 1.38, 0.28], 'palm'],
  [23.8, [0.37, 1.38, 0.28], 'palm'],
  [24.8, LEFT_DOWN, 'relaxed'],
  [25, LEFT_DOWN, 'relaxed'],
];

export const DURATION_SECONDS = 25;

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function sample(track, time) {
  let i = 0;
  while (i < track.length - 2 && track[i + 1][0] <= time) i++;
  const [t0, p0, s0] = track[i];
  const [t1, p1, s1] = track[i + 1];
  const progress = Math.min(1, Math.max(0, (time - t0) / (t1 - t0)));
  const position = p0.map((v, axis) => lerp(v, p1[axis], ease(progress)));
  const blend = ease(progress);
  const from = HAND_SHAPES[s0];
  const to = HAND_SHAPES[s1];
  return {
    position,
    shape: {
      curls: from.curls.map((c, f) => lerp(c, to.curls[f], blend)),
      thumb: lerp(from.thumb, to.thumb, blend),
      thumbIn: lerp(from.thumbIn, to.thumbIn, blend),
      spread: lerp(from.spread, to.spread, blend),
    },
  };
}

export const rightHandAt = (time) => sample(RIGHT_HAND, time);
export const leftHandAt = (time) => sample(LEFT_HAND, time);
