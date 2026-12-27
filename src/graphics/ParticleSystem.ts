import { createRandom } from '@/lib/random';
import type { ParticleSettings } from '@/features/effects/params';
import { Program } from './gl/program';
import { PingPong } from './gl/targets';
import { particleGrid, type ParticleGrid } from './particleGrid';
import { particleShaders } from './shaders';

const FLOATS_PER_PARTICLE = 11;
const STRIDE = FLOATS_PER_PARTICLE * 4;
/** Attribute location, component count, byte offset: motion, state, colour. */
const ATTRIBUTES = [
  [0, 4, 0],
  [1, 4, 16],
  [2, 3, 32],
] as const;

export interface ParticleHand {
  x: number;
  y: number;
  vx: number;
  vy: number;
  force: number;
}

export interface ParticleForces {
  dt: number;
  time: number;
  breakup: number;
  origin: readonly [number, number];
  hands: readonly ParticleHand[];
  attract: readonly [number, number, number];
  explosion: readonly [number, number, number];
  settings: ParticleSettings;
}

/**
 * One particle per grid cell of the picture. State lives in two vertex buffers
 * that take turns as input and output of transform feedback, so the CPU never
 * touches individual particles.
 */
export class ParticleSystem {
  readonly grid: ParticleGrid;
  readonly layer: PingPong;
  private readonly update: Program;
  private readonly draw: Program;
  private readonly buffers: [WebGLBuffer, WebGLBuffer];
  private readonly arrays: [WebGLVertexArrayObject, WebGLVertexArrayObject];
  private readonly feedback: WebGLTransformFeedback;
  private current: 0 | 1 = 0;
  private readonly handData = new Float32Array(8);
  private readonly handForce = new Float32Array(2);

  constructor(
    private readonly gl: WebGL2RenderingContext,
    count: number,
    private readonly aspect: number,
    width: number,
    height: number,
  ) {
    this.grid = particleGrid(count, aspect);
    this.layer = new PingPong(gl, width, height);
    this.update = new Program(gl, particleShaders.update, particleShaders.updateFragment, [
      'v_motion',
      'v_state',
      'v_color',
    ]);
    this.draw = new Program(gl, particleShaders.draw, particleShaders.drawFragment);
    this.feedback = gl.createTransformFeedback();
    const initial = this.initialState();
    this.buffers = [this.createBuffer(initial), this.createBuffer(initial)];
    this.arrays = [this.createArray(this.buffers[0]), this.createArray(this.buffers[1])];
  }

  step(forces: ParticleForces, source: WebGLTexture, mask: WebGLTexture) {
    const { gl, grid } = this;
    const next = this.current === 0 ? 1 : 0;
    this.handForce.fill(0);
    forces.hands.slice(0, 2).forEach((hand, i) => {
      this.handData.set([hand.x, hand.y, hand.vx, hand.vy], i * 4);
      this.handForce[i] = hand.force;
    });

    this.update
      .use()
      .texture('u_source', 0, source)
      .texture('u_mask', 1, mask)
      .set('u_cells', [grid.columns, grid.rows])
      .set('u_aspect', this.aspect)
      .set('u_origin', forces.origin)
      .set('u_breakup', forces.breakup)
      .set('u_dt', forces.dt)
      .set('u_time', forces.time)
      .set('u_gravity', forces.settings.gravity)
      .set('u_turbulence', forces.settings.turbulence)
      .set('u_life', forces.settings.life)
      .set('u_hands', this.handData)
      .set('u_handForce', this.handForce)
      .set('u_attract', forces.attract)
      .set('u_explosion', forces.explosion);

    gl.bindVertexArray(this.arrays[this.current]);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.feedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.buffers[next]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, grid.count);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    this.current = next;
  }

  /** Draws the particles over a faded copy of the previous frame's layer. */
  render(options: {
    time: number;
    pointCloud: number;
    settings: ParticleSettings;
    mask: WebGLTexture;
    fade: (keep: number, previous: WebGLTexture) => void;
  }) {
    const { gl, grid, layer } = this;
    const { settings } = options;
    layer.write.bind();
    if (settings.trails > 0.01) options.fade(0.55 + settings.trails * 0.4, layer.read.texture);
    else layer.write.clear();

    // Points shrink as the grid gets finer, so a low-quality cloud still covers the body.
    const cellHeight = layer.write.height / grid.rows;
    this.draw
      .use()
      .texture('u_mask', 0, options.mask)
      .set('u_cells', [grid.columns, grid.rows])
      .set('u_aspect', this.aspect)
      .set('u_time', options.time)
      .set('u_life', settings.life)
      .set('u_pointCloud', options.pointCloud)
      .set('u_pointSize', cellHeight * (0.6 + settings.size * 1.6));
    gl.bindVertexArray(this.arrays[this.current]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, grid.count);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    layer.swap();
  }

  dispose() {
    const { gl } = this;
    this.layer.dispose();
    this.update.dispose();
    this.draw.dispose();
    gl.deleteTransformFeedback(this.feedback);
    for (const buffer of this.buffers) gl.deleteBuffer(buffer);
    for (const array of this.arrays) gl.deleteVertexArray(array);
  }

  private initialState() {
    const random = createRandom(9);
    const data = new Float32Array(this.grid.count * FLOATS_PER_PARTICLE);
    for (let i = 0; i < this.grid.count; i++) data[i * FLOATS_PER_PARTICLE + 6] = random();
    return data;
  }

  private createBuffer(data: Float32Array<ArrayBuffer>) {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY);
    return buffer;
  }

  private createArray(buffer: WebGLBuffer) {
    const { gl } = this;
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [location, size, offset] of ATTRIBUTES) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE, offset);
    }
    gl.bindVertexArray(null);
    // A buffer may not stay bound as ARRAY_BUFFER while it is a feedback target.
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return array;
  }
}
