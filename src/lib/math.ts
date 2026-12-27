export interface Point {
  x: number;
  y: number;
}

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

export function smoothstep(edge0: number, edge1: number, value: number) {
  const t = clamp((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent approach: covers ~63% of the remaining distance every `tau` seconds. */
export function approach(current: number, target: number, tau: number, dt: number) {
  return tau <= 0 ? target : lerp(current, target, 1 - Math.exp(-dt / tau));
}
