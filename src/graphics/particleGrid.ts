export interface ParticleGrid {
  columns: number;
  rows: number;
  count: number;
}

/** Spreads particles evenly over the picture with square cells. */
export function particleGrid(targetCount: number, aspect: number): ParticleGrid {
  const rows = Math.max(1, Math.round(Math.sqrt(targetCount / aspect)));
  const columns = Math.max(1, Math.round(rows * aspect));
  return { columns, rows, count: columns * rows };
}
