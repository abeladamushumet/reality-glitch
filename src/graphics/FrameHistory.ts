/** Frames are stored small: echoes and rewinds are blurred by motion anyway. */
const WIDTH = 640;
export const HISTORY_FRAMES = 48;
export const HISTORY_FPS = 24;

/**
 * The last two seconds of video in one texture array, with the person mask in
 * the alpha channel. Memory is allocated once and never grows (about 44 MB at 16:9).
 */
export class FrameHistory {
  readonly texture: WebGLTexture;
  readonly width = WIDTH;
  readonly height: number;
  private readonly framebuffer: WebGLFramebuffer;
  private newest = -1;
  private sinceCapture = 0;
  length = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    aspect: number,
  ) {
    this.height = Math.round(WIDTH / aspect);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, WIDTH, this.height, HISTORY_FRAMES);
    for (const parameter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, parameter, gl.LINEAR);
    }
    for (const parameter of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, parameter, gl.CLAMP_TO_EDGE);
    }
    this.framebuffer = gl.createFramebuffer();
  }

  /** Binds the next slot for drawing when one is due, and reports whether it did. */
  beginCapture(dt: number) {
    this.sinceCapture += dt;
    if (this.sinceCapture < 1 / HISTORY_FPS) return false;
    // Carry the remainder, but never let a long pause trigger a burst of captures.
    this.sinceCapture = Math.min(this.sinceCapture - 1 / HISTORY_FPS, 1 / HISTORY_FPS);
    this.newest = (this.newest + 1) % HISTORY_FRAMES;
    this.length = Math.min(this.length + 1, HISTORY_FRAMES);
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.texture, 0, this.newest);
    gl.viewport(0, 0, this.width, this.height);
    return true;
  }

  /** Texture layer holding the frame from `framesAgo` captures back. */
  layer(framesAgo: number) {
    const age = Math.min(Math.max(0, Math.round(framesAgo)), Math.max(0, this.length - 1));
    return (((this.newest - age) % HISTORY_FRAMES) + HISTORY_FRAMES) % HISTORY_FRAMES;
  }

  reset() {
    this.length = 0;
    this.newest = -1;
  }

  dispose() {
    this.gl.deleteFramebuffer(this.framebuffer);
    this.gl.deleteTexture(this.texture);
  }
}
