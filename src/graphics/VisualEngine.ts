import { approach } from '@/lib/math';
import type { EffectFrame } from '@/features/effects/EffectDirector';
import { EFFECT_KEYS, type ParticleSettings } from '@/features/effects/params';
import type { PersonMask } from '@/features/vision/protocol';
import { FrameHistory } from './FrameHistory';
import { Program } from './gl/program';
import { createTexture, PingPong, RenderTarget } from './gl/targets';
import { createGlyphAtlas } from './glyphAtlas';
import { particleGrid } from './particleGrid';
import { ParticleSystem, type ParticleHand } from './ParticleSystem';
import { fullscreenVertex, passes, type PassName } from './shaders';

export interface RenderQuality {
  /** Internal resolution as a fraction of the camera's. */
  scale: number;
  particles: number;
}

export interface RenderInput {
  video: HTMLVideoElement;
  hasNewFrame: boolean;
  mirror: boolean;
  segmentation: boolean;
  effects: EffectFrame;
  particles: ParticleSettings;
  /** Hands in picture coordinates, origin at the top left. */
  hands: readonly ParticleHand[];
  time: number;
  dt: number;
  reduceFlashing: boolean;
  /** Skips every effect and shows the camera as it is. */
  bypass: boolean;
}

/** Glitches change shape this often per second. WCAG allows at most three flashes. */
const TICKS_PER_SECOND = 9;
const CALM_TICKS_PER_SECOND = 1.6;
const EXPLOSION_STRENGTH = 2.1;
/** How far behind the three ghosts are, in history frames. */
const ECHO_DELAYS = [6, 14, 24] as const;

/** Render-size dependent GPU resources, rebuilt when the camera or quality changes. */
interface Surfaces {
  width: number;
  height: number;
  aspect: number;
  source: RenderTarget;
  mask: PingPong;
  motion: PingPong;
  plate: PingPong;
  composed: RenderTarget;
  trails: PingPong;
  output: RenderTarget;
  moment: RenderTarget;
  history: FrameHistory;
  particles: ParticleSystem;
}

/** In picture widths, towards the left. */
const MOMENT_STEP_ASIDE = -0.2;

export class WebGLUnavailableError extends Error {
  override name = 'WebGLUnavailableError';
}

/** The GPU pipeline. Takes a video frame and effect amounts, draws the finished picture. */
export class VisualEngine {
  private readonly gl: WebGL2RenderingContext;
  private readonly programs: Record<PassName, Program>;
  private readonly videoTexture: WebGLTexture;
  private readonly rawMask: WebGLTexture;
  private readonly glyphAtlas: WebGLTexture;
  private readonly emptyArray: WebGLVertexArrayObject;
  private surfaces: Surfaces | null = null;
  private quality: RenderQuality = { scale: 1, particles: 60_000 };
  private maskIsFresh = false;
  private momentStrength = 0;
  private hasMoment = false;
  private momentAnchor: { x: number; y: number } | null = null;
  private momentOffset = { x: 0, y: 0 };
  /** Until it is dragged, a new copy steps aside so it is not hidden behind the person. */
  private momentIsSteppingAside = false;
  private shudder = 0;
  private wasFrozen = false;
  private trailsActive = false;
  private particlesActive = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new WebGLUnavailableError('WebGL 2 is not available.');
    this.gl = gl;
    this.programs = Object.fromEntries(
      Object.entries(passes).map(([name, source]) => [
        name,
        new Program(gl, fullscreenVertex, source),
      ]),
    ) as Record<PassName, Program>;
    this.videoTexture = createTexture(gl);
    this.rawMask = createTexture(gl);
    this.glyphAtlas = createGlyphAtlas(gl);
    this.emptyArray = gl.createVertexArray();
  }

  get historyLength() {
    return this.surfaces?.history.length ?? 0;
  }

  get particleCount() {
    return this.surfaces?.particles.grid.count ?? 0;
  }

  get renderSize() {
    return this.surfaces ? { width: this.surfaces.width, height: this.surfaces.height } : null;
  }

  get rendererName() {
    const { gl } = this;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  setQuality(quality: RenderQuality) {
    this.quality = quality;
  }

  uploadMask(mask: PersonMask) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.rawMask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      mask.width,
      mask.height,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      mask.data,
    );
    this.maskIsFresh = true;
  }

  render(input: RenderInput) {
    if (this.gl.isContextLost() || !input.video.videoWidth) return;
    const surfaces = this.prepareSurfaces(input.video);
    if (input.hasNewFrame) this.uploadVideo(input.video);
    const { effects } = input;

    if (effects.frozen && !this.wasFrozen) this.shudder = 1;
    this.wasFrozen = effects.frozen;
    this.shudder = approach(this.shudder, 0, 0.12, input.dt);

    if (!effects.frozen) {
      this.updateInputs(surfaces, input);
      if (input.bypass) this.blit(surfaces.source, surfaces.output);
      else this.applyEffects(surfaces, input);
    }
    this.present(surfaces, input);
  }

  /** Forgets everything remembered from previous frames, e.g. after switching cameras. */
  resetMemory() {
    const { surfaces } = this;
    if (!surfaces) return;
    surfaces.history.reset();
    surfaces.plate.clear();
    surfaces.trails.clear();
    surfaces.particles.layer.clear();
    this.hasMoment = false;
  }

  dispose() {
    const { gl } = this;
    this.disposeSurfaces();
    for (const program of Object.values(this.programs)) program.dispose();
    for (const texture of [this.videoTexture, this.rawMask, this.glyphAtlas]) {
      gl.deleteTexture(texture);
    }
    gl.deleteVertexArray(this.emptyArray);
  }

  private prepareSurfaces(video: HTMLVideoElement): Surfaces {
    const { gl, canvas, quality } = this;
    const { videoWidth, videoHeight } = video;
    // The canvas keeps the camera's size at every quality level. Resizing it would
    // break a recording in progress.
    if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
      canvas.width = videoWidth;
      canvas.height = videoHeight;
    }
    const width = Math.round((videoWidth * quality.scale) / 2) * 2;
    const height = Math.round((videoHeight * quality.scale) / 2) * 2;
    const existing = this.surfaces;
    const aspect = videoWidth / videoHeight;
    if (existing?.width === width && existing.height === height) {
      if (existing.particles.grid.count !== particleGrid(quality.particles, aspect).count) {
        existing.particles.dispose();
        existing.particles = new ParticleSystem(gl, quality.particles, aspect, width, height);
      }
      return existing;
    }

    this.disposeSurfaces();
    const half = [width >> 1, height >> 1] as const;
    this.surfaces = {
      width,
      height,
      aspect,
      source: new RenderTarget(gl, width, height),
      mask: new PingPong(gl, ...half),
      motion: new PingPong(gl, width >> 2, height >> 2),
      plate: new PingPong(gl, ...half),
      composed: new RenderTarget(gl, width, height),
      trails: new PingPong(gl, width, height),
      output: new RenderTarget(gl, width, height),
      moment: new RenderTarget(gl, width, height),
      history: new FrameHistory(gl, aspect),
      particles: new ParticleSystem(gl, quality.particles, aspect, width, height),
    };
    this.hasMoment = false;
    return this.surfaces;
  }

  private uploadVideo(video: HTMLVideoElement) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.videoTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
  }

  /** Steps that keep running in every mode, so switching modes never starts from nothing. */
  private updateInputs(s: Surfaces, input: RenderInput) {
    const { gl } = this;
    const { reverse } = input.effects;
    const historyLayer = reverse === null ? -1 : s.history.layer(reverse * s.history.length);

    this.begin('ingest', s.source)
      .texture('u_video', 0, this.videoTexture)
      .texture('u_history', 1, s.history.texture, gl.TEXTURE_2D_ARRAY)
      .set('u_historyLayer', historyLayer)
      .set('u_mirror', input.mirror);
    this.drawFullscreen();

    this.begin('mask', s.mask.write)
      .texture('u_rawMask', 0, this.rawMask)
      .texture('u_previous', 1, s.mask.read.texture)
      .texture('u_source', 2, s.source.texture)
      .texture('u_history', 3, s.history.texture, gl.TEXTURE_2D_ARRAY)
      .set('u_historyLayer', historyLayer)
      .set('u_texel', [1 / s.mask.write.width, 1 / s.mask.write.height])
      .set('u_mirror', input.mirror)
      .set('u_available', input.segmentation && this.maskIsFresh)
      .set('u_blend', 1 - Math.exp(-input.dt / 0.05));
    this.drawFullscreen();
    s.mask.swap();
    const mask = s.mask.read.texture;

    this.begin('motion', s.motion.write)
      .texture('u_source', 0, s.source.texture)
      .texture('u_previous', 1, s.motion.read.texture)
      .set('u_decay', Math.exp(-input.dt / 0.28));
    this.drawFullscreen();
    s.motion.swap();

    if (reverse !== null) return;
    this.begin('plate', s.plate.write)
      .texture('u_source', 0, s.source.texture)
      .texture('u_mask', 1, mask)
      .texture('u_previous', 2, s.plate.read.texture)
      .set('u_rate', 1 - Math.exp(-input.dt / 0.9))
      .set('u_aspect', s.aspect)
      .set('u_time', input.time);
    this.drawFullscreen();
    s.plate.swap();

    if (s.history.beginCapture(input.dt)) {
      this.programs.store.use().texture('u_source', 0, s.source.texture).texture('u_mask', 1, mask);
      this.drawFullscreen();
    }
  }

  private applyEffects(s: Surfaces, input: RenderInput) {
    const { gl } = this;
    const { effects, time, dt } = input;
    const { amounts } = effects;
    const mask = s.mask.read.texture;
    const tickRate = input.reduceFlashing ? CALM_TICKS_PER_SECOND : TICKS_PER_SECOND;
    const origin = [effects.breakupOrigin.x, 1 - effects.breakupOrigin.y] as const;
    const cells = [s.particles.grid.columns, s.particles.grid.rows] as const;

    this.updateMoment(s, effects, dt);

    const compose = this.begin('compose', s.composed)
      .texture('u_source', 0, s.source.texture)
      .texture('u_mask', 1, mask)
      .texture('u_motion', 2, s.motion.read.texture)
      .texture('u_plate', 3, s.plate.read.texture)
      .texture('u_moment', 4, s.moment.texture)
      .texture('u_history', 5, s.history.texture, gl.TEXTURE_2D_ARRAY)
      .set('u_time', time)
      .set('u_aspect', s.aspect)
      .set('u_tickRate', tickRate)
      .set('u_cells', cells)
      .set('u_origin', origin)
      .set('u_breakup', effects.breakup)
      .set('u_rgbKick', effects.rgbKick)
      .set(
        'u_echoLayers',
        ECHO_DELAYS.map((delay) => s.history.layer(delay)),
      )
      .set('u_hasMoment', this.momentStrength)
      .set('u_momentOffset', [this.momentOffset.x, this.momentOffset.y]);
    for (const key of EFFECT_KEYS) compose.set(`u_${key}`, amounts[key]);
    this.drawFullscreen();

    let picture = s.composed.texture;
    if (amounts.trails > 0.01) {
      if (!this.trailsActive) this.blit(s.composed, s.trails.read);
      // Expressed per second, so trails have the same length at 30 and 144 FPS.
      const keep = Math.pow(0.9 * amounts.trails, dt * 24);
      this.begin('trails', s.trails.write)
        .texture('u_current', 0, s.composed.texture)
        .texture('u_previous', 1, s.trails.read.texture)
        .set('u_keep', keep);
      this.drawFullscreen();
      s.trails.swap();
      picture = s.trails.read.texture;
    }
    this.trailsActive = amounts.trails > 0.01;

    const particlesVisible = this.renderParticles(s, input, origin);

    const finish = this.begin('finish', s.output)
      .texture('u_picture', 0, picture)
      .texture('u_particles', 1, s.particles.layer.read.texture)
      .texture('u_mask', 2, mask)
      .texture('u_glyphAtlas', 3, this.glyphAtlas)
      .set('u_time', time)
      .set('u_aspect', s.aspect)
      .set('u_tickRate', tickRate)
      .set('u_calm', input.reduceFlashing ? 1 : 0)
      .set('u_particlesVisible', particlesVisible ? 1 : 0);
    for (const key of ['glyphs', 'outline', 'noise', 'scanlines'] as const) {
      finish.set(`u_${key}`, amounts[key]);
    }
    this.drawFullscreen();
  }

  private renderParticles(s: Surfaces, input: RenderInput, origin: readonly [number, number]) {
    const { effects, particles: settings, time, dt } = input;
    const pointCloud = effects.amounts.pointCloud;
    const active = effects.breakup > 0.004 || pointCloud > 0.01 || effects.explosion !== null;
    // One extra stretch after everything settled lets the last particles land and fade.
    if (!active && !this.particlesActive) return false;
    if (active !== this.particlesActive && active) s.particles.layer.clear();
    this.particlesActive = active;

    const mask = s.mask.read.texture;
    const { attractPoint, explosion } = effects;
    s.particles.step(
      {
        dt,
        time,
        breakup: effects.breakup,
        origin,
        hands: input.hands.map((hand) => ({ ...hand, y: 1 - hand.y, vy: -hand.vy })),
        attract: [attractPoint.x, 1 - attractPoint.y, effects.attract],
        explosion: explosion ? [explosion.x, 1 - explosion.y, EXPLOSION_STRENGTH] : [0, 0, 0],
        settings,
      },
      s.source.texture,
      mask,
    );
    s.particles.render({
      time,
      pointCloud,
      settings,
      mask,
      fade: (keep, previous) => {
        this.programs.fade
          .use()
          .texture('u_previous', 0, previous)
          .set('u_keep', Math.pow(keep, dt * 60));
        this.drawFullscreen();
      },
    });
    return active;
  }

  /** Captures, drags and fades the frozen cut-out used by Frozen Moment. */
  private updateMoment(s: Surfaces, effects: EffectFrame, dt: number) {
    if (effects.captureMoment) {
      this.begin('store', s.moment)
        .texture('u_source', 0, s.source.texture)
        .texture('u_mask', 1, s.mask.read.texture);
      this.drawFullscreen();
      this.hasMoment = true;
      this.momentOffset = { x: 0, y: 0 };
      this.momentIsSteppingAside = true;
    }
    if (effects.releaseMoment) this.hasMoment = false;
    this.momentStrength = approach(this.momentStrength, this.hasMoment ? 1 : 0, 0.12, dt);

    if (effects.attract > 0.5 && this.hasMoment) {
      this.momentIsSteppingAside = false;
      const point = { x: effects.attractPoint.x, y: 1 - effects.attractPoint.y };
      this.momentAnchor ??= {
        x: point.x - this.momentOffset.x,
        y: point.y - this.momentOffset.y,
      };
      this.momentOffset = { x: point.x - this.momentAnchor.x, y: point.y - this.momentAnchor.y };
    } else {
      this.momentAnchor = null;
      if (this.momentIsSteppingAside) {
        this.momentOffset.x = approach(this.momentOffset.x, MOMENT_STEP_ASIDE, 0.45, dt);
      }
    }
  }

  private present(s: Surfaces, input: RenderInput) {
    const { gl, canvas } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    this.programs.present
      .use()
      .texture('u_frame', 0, s.output.texture)
      .set('u_time', input.time)
      .set('u_shudder', this.shudder < 0.01 || input.reduceFlashing ? 0 : this.shudder);
    this.drawFullscreen();
  }

  private begin(pass: PassName, target: RenderTarget) {
    target.bind();
    return this.programs[pass].use();
  }

  private drawFullscreen() {
    this.gl.bindVertexArray(this.emptyArray);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private blit(from: RenderTarget, to: RenderTarget) {
    const { gl } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.framebuffer);
    gl.blitFramebuffer(
      0,
      0,
      from.width,
      from.height,
      0,
      0,
      to.width,
      to.height,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
  }

  private disposeSurfaces() {
    if (!this.surfaces) return;
    for (const value of Object.values(this.surfaces) as (number | { dispose(): void })[]) {
      if (typeof value !== 'number') value.dispose();
    }
    this.surfaces = null;
  }
}
