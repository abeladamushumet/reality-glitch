import { createRandom } from '@/lib/random';
import { createTexture } from './gl/targets';

/** The atlas is an 8 x 8 grid of glyphs. The shader relies on the same number. */
export const ATLAS_GRID = 8;
const CELL = 48;
/** Strokes connect points on a 3 x 4 lattice, which keeps every character legible and related. */
const COLUMNS = [0.24, 0.5, 0.76];
const ROWS = [0.16, 0.38, 0.62, 0.84];

/**
 * Draws an invented alphabet: each character is a few straight or curved strokes
 * between lattice points. Nothing here comes from an existing script or font.
 */
export function createGlyphAtlas(gl: WebGL2RenderingContext) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_GRID * CELL;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable.');
  context.strokeStyle = '#fff';
  context.lineWidth = CELL * 0.13;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  const random = createRandom(41);
  const pick = (values: number[]) => values[Math.floor(random() * values.length)] ?? 0.5;

  for (let i = 0; i < ATLAS_GRID * ATLAS_GRID; i++) {
    const left = (i % ATLAS_GRID) * CELL;
    const top = Math.floor(i / ATLAS_GRID) * CELL;
    let x = pick(COLUMNS);
    let y = pick(ROWS);
    context.beginPath();
    context.moveTo(left + x * CELL, top + y * CELL);
    const strokes = 3 + Math.floor(random() * 3);
    for (let s = 0; s < strokes; s++) {
      const alongRow = random() < 0.5;
      const nextX = alongRow ? pick(COLUMNS) : x;
      const nextY = alongRow ? y : pick(ROWS);
      if (random() < 0.2) {
        context.quadraticCurveTo(
          left + x * CELL,
          top + nextY * CELL,
          left + nextX * CELL,
          top + nextY * CELL,
        );
      } else {
        context.lineTo(left + nextX * CELL, top + nextY * CELL);
      }
      [x, y] = [nextX, nextY];
    }
    context.stroke();
  }

  const texture = createTexture(gl);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  return texture;
}
