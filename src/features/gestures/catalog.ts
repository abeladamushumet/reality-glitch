export type HoldGesture = 'point' | 'palm' | 'fist' | 'pinch';
export type MotionGesture = 'swipe-left' | 'swipe-right' | 'spread';
export type GestureId = HoldGesture | MotionGesture;

export interface GestureInfo {
  id: GestureId;
  name: string;
  effect: string;
  how: string;
}

export const GESTURES: readonly GestureInfo[] = [
  {
    id: 'point',
    name: 'Index finger',
    effect: 'Glitch',
    how: 'Raise your index finger and keep the others folded. The glitch lasts as long as you hold it.',
  },
  {
    id: 'palm',
    name: 'Open palm',
    effect: 'Particle breakup',
    how: 'Show your open palm. You break up from where your hand is.',
  },
  {
    id: 'pinch',
    name: 'Pinch',
    effect: 'Gather particles',
    how: 'Touch thumb and index finger, keep the others open, and move to pull the particles along.',
  },
  {
    id: 'fist',
    name: 'Closed fist',
    effect: 'Freeze',
    how: 'Close your hand to freeze the scene. Open your palm to unfreeze it.',
  },
  {
    id: 'swipe-left',
    name: 'Swipe left',
    effect: 'Reverse',
    how: 'Sweep one hand to your left to play the last moments backwards.',
  },
  {
    id: 'swipe-right',
    name: 'Swipe right',
    effect: 'RGB displacement',
    how: 'Sweep one hand to your right to pull the colour channels apart.',
  },
  {
    id: 'spread',
    name: 'Two hands apart',
    effect: 'Explosion',
    how: 'Bring both hands together in front of you, then pull them apart quickly.',
  },
];
