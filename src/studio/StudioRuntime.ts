import { clamp } from '@/lib/math';
import { CameraController } from '@/features/camera/CameraController';
import { Average, RateMeter } from '@/features/diagnostics/RateMeter';
import { QualityGovernor } from '@/features/diagnostics/QualityGovernor';
import { EffectDirector, type ActionId } from '@/features/effects/EffectDirector';
import type { GestureId } from '@/features/gestures/catalog';
import { GestureEngine, type GestureEvent } from '@/features/gestures/GestureEngine';
import { DEFAULT_PINCH, tuneGestures } from '@/features/gestures/tuning';
import { supportedFormats, type RecordingFormat } from '@/features/recording/formats';
import { RecorderController } from '@/features/recording/RecorderController';
import { HandTracker, type TrackedHand } from '@/features/vision/HandTracker';
import { VisionClient, type VisionResult } from '@/features/vision/VisionClient';
import { VisualEngine, WebGLUnavailableError } from '@/graphics/VisualEngine';
import { useSession, type Session } from '@/stores/session';
import { useSettings, type Settings } from '@/stores/settings';
import { HandMotions, toPicture } from './HandMotions';
import { drawSkeleton } from './skeletonOverlay';

const asset = (path: string) => new URL(path, document.baseURI).href;

const DIAGNOSTICS_INTERVAL_MS = 500;
/** Longer gaps mean the tab was hidden. Simulating them in one step would fling particles away. */
const MAX_FRAME_SECONDS = 1 / 15;
const MOTION_GESTURE_DISPLAY_MS = 900;

/**
 * Connects the camera, inference, gestures, effects and GPU, and drives them
 * from one animation loop. High-frequency data stays in here; the interface
 * only hears about it when something it displays has changed.
 */
export class StudioRuntime {
  private readonly video = document.createElement('video');
  private readonly camera: CameraController;
  private readonly vision: VisionClient;
  private readonly tracker = new HandTracker();
  private readonly gestures = new GestureEngine();
  private readonly director = new EffectDirector(() => this.engine?.historyLength ?? 0);
  private readonly governor = new QualityGovernor(useSettings.getState().quality);
  private readonly recorder = new RecorderController((state) => this.report({ recorder: state }));

  private engine: VisualEngine | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private overlay: HTMLCanvasElement | null = null;
  /** Setup and practice screens show the plain camera, but still recognise gestures. */
  private withEffects = true;
  private frameRequest = 0;
  private videoCallback = 0;
  private lastFrameTime = 0;
  private effectTime = 0;
  private hasNewFrame = false;

  private hands: readonly TrackedHand[] = [];
  private readonly motions = new HandMotions();
  private motionGestures = new Map<GestureId, number>();

  private readonly renderRate = new RateMeter();
  private readonly inferenceRate = new RateMeter(30);
  private readonly handsMs = new Average();
  private readonly segmentationMs = new Average();
  private readonly latencyMs = new Average();
  private lastDiagnostics = 0;
  private noticeId = 0;
  private samplesListener: ((pinchRatio: number) => void) | null = null;

  constructor() {
    Object.assign(this.video, { muted: true, playsInline: true, loop: true });
    this.camera = new CameraController({
      onState: (camera) => this.report({ camera }),
      onDevices: (devices) => this.report({ devices }),
      onStream: (stream) => this.attachStream(stream),
    });
    this.vision = new VisionClient(
      {
        onStatus: (vision) => {
          this.report({ vision });
          if (vision.phase !== 'ready') this.forgetHands();
        },
        onResult: (result) => this.receiveVision(result),
      },
      {
        wasmPath: asset('mediapipe'),
        handModelPath: asset('models/hand_landmarker.task'),
        segmenterModelPath: asset('models/selfie_segmenter_landscape.tflite'),
      },
    );
    this.applyTuning(useSettings.getState());
    useSettings.subscribe((next, previous) => this.settingsChanged(next, previous));
    window.addEventListener('pagehide', () => this.stop());
  }

  // ---- source ----

  async startCamera() {
    const { resolution, deviceId, facingMode } = useSettings.getState();
    if (useSession.getState().source === 'sample') this.stop();
    this.vision.start();
    await this.camera.start({ resolution, deviceId, facingMode });
  }

  /** Plays the bundled clip instead of a camera. Everything downstream is identical. */
  async startSample() {
    this.camera.stop();
    this.vision.start();
    this.video.src = asset('demo/performer.webm');
    this.engine?.resetMemory();
    await this.video.play();
    this.report({ source: 'sample' });
    this.watchVideoFrames();
  }

  /** Releases the camera, the models and anything still being recorded. */
  stop() {
    this.recorder.stop();
    this.camera.stop();
    this.releaseVideo();
    this.vision.stop();
    this.director.reset();
    this.report({ source: 'none', gestureCounts: {} });
  }

  restartVision() {
    this.vision.restart();
  }

  refreshDevices() {
    return this.camera.refreshDevices();
  }

  // ---- canvas ----

  /** Starts rendering into a canvas. Returns a function that stops and frees the GPU. */
  attach(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement | null, withEffects: boolean) {
    this.canvas = canvas;
    this.withEffects = withEffects;
    this.overlay = overlay;
    const onLost = (event: Event) => {
      // Without this the browser never restores the context.
      event.preventDefault();
      this.recorder.stop();
      this.engine = null;
      this.report({ graphicsError: 'The graphics card reset. Restoring the picture.' });
    };
    const onRestored = () => this.createEngine();
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    this.createEngine();
    this.lastFrameTime = performance.now();
    this.frameRequest = requestAnimationFrame(this.tick);

    return () => {
      cancelAnimationFrame(this.frameRequest);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      this.recorder.stop();
      this.engine?.dispose();
      this.engine = null;
      this.canvas = this.overlay = null;
      this.director.reset();
    };
  }

  // ---- actions ----

  press(action: ActionId) {
    const result = this.director.press(action, useSettings.getState().mode);
    if (result === 'no-history') this.notify('Not enough footage to reverse yet.');
  }

  /** Lets the calibration screen observe raw pinch measurements. */
  observePinch(listener: ((pinchRatio: number) => void) | null) {
    this.samplesListener = listener;
  }

  startRecording(format: RecordingFormat | undefined = supportedFormats()[0]) {
    if (!this.canvas || !this.engine) return;
    if (!format) {
      this.report({
        recorder: { status: 'error', message: 'This browser cannot record video.' },
      });
      return;
    }
    this.recorder.start(this.canvas, format, useSettings.getState().mode);
  }

  pauseRecording = () => this.recorder.pause();
  resumeRecording = () => this.recorder.resume();
  stopRecording = () => this.recorder.stop();
  discardRecording = () => this.recorder.discard();
  get recordingDuration() {
    return this.recorder.duration;
  }

  notify(text: string) {
    this.report({ notice: { id: ++this.noticeId, text } });
  }

  // ---- internals ----

  private createEngine() {
    if (!this.canvas) return;
    try {
      this.engine = new VisualEngine(this.canvas);
      this.hasNewFrame = true;
      this.applyQuality();
      this.report({ graphicsError: null });
    } catch (error) {
      console.error('The visual engine could not start.', error);
      this.report({
        graphicsError:
          error instanceof WebGLUnavailableError
            ? 'This browser has no WebGL 2, which the effects need. Turn on hardware acceleration in the browser settings, or use another browser.'
            : 'The graphics driver rejected the effects. Update the driver, or use another browser.',
      });
    }
  }

  private attachStream(stream: MediaStream | null) {
    if (!stream) {
      this.releaseVideo();
      return;
    }
    this.video.removeAttribute('src');
    this.video.srcObject = stream;
    this.engine?.resetMemory();
    this.report({ source: 'camera' });
    this.video.play().catch((error: unknown) => {
      // Replacing the stream interrupts a pending play(), which is expected when switching.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error('The camera picture could not be played.', error);
      }
    });
    this.watchVideoFrames();
  }

  private releaseVideo() {
    if (this.videoCallback) this.video.cancelVideoFrameCallback?.(this.videoCallback);
    this.videoCallback = 0;
    this.video.pause();
    this.video.srcObject = null;
    if (this.video.hasAttribute('src')) {
      this.video.removeAttribute('src');
      this.video.load();
    }
    this.forgetHands();
    this.report({ source: 'none' });
  }

  /** Marks real video frames, so a 30 FPS camera is not uploaded 144 times a second. */
  private watchVideoFrames() {
    if (!('requestVideoFrameCallback' in this.video)) return;
    if (this.videoCallback) this.video.cancelVideoFrameCallback(this.videoCallback);
    const onFrame = () => {
      this.hasNewFrame = true;
      this.videoCallback = this.video.requestVideoFrameCallback(onFrame);
    };
    this.videoCallback = this.video.requestVideoFrameCallback(onFrame);
  }

  private readonly tick = (now: number) => {
    this.frameRequest = requestAnimationFrame(this.tick);
    const elapsed = now - this.lastFrameTime;
    this.lastFrameTime = now;
    const dt = clamp(elapsed / 1000, 0.001, MAX_FRAME_SECONDS);
    const settings = useSettings.getState();
    const supportsFrameCallback = this.videoCallback !== 0;
    const newFrame = this.hasNewFrame || !supportsFrameCallback;

    if (this.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && this.engine) {
      if (newFrame) void this.vision.submit(this.video, now);

      const effects = this.director.update(dt, {
        mode: settings.mode,
        overrides: settings.overrides[settings.mode] ?? {},
        layers: settings.layers,
        intensity: settings.intensity,
        reduceMotion: settings.reduceMotion,
        reduceFlashing: settings.reduceFlashing,
      });
      // Animations slow down as a whole under reduced motion, not only in amplitude.
      this.effectTime += dt * (settings.reduceMotion ? 0.5 : 1);
      const vision = useSession.getState().vision;
      this.engine.render({
        video: this.video,
        hasNewFrame: newFrame,
        mirror: settings.mirror,
        segmentation: vision.phase === 'ready' && vision.segmentation !== null,
        effects,
        particles: settings.particles,
        hands: this.motions.update(this.hands, this.gestures.readings, settings.mirror, dt),
        time: this.effectTime,
        dt,
        reduceFlashing: settings.reduceFlashing,
        bypass: settings.mode === 'clean' || !this.withEffects,
      });
      this.hasNewFrame = false;
      this.renderRate.mark(now);
      if (this.governor.update(elapsed, this.recorder.isActive)) this.applyQuality();
    }

    if (this.overlay) {
      const visible = settings.showSkeleton && settings.gesturesEnabled ? this.hands : [];
      drawSkeleton(this.overlay, visible, this.gestures.readings, settings.mirror);
    }
    this.reportFrame(now);
  };

  private receiveVision(result: VisionResult) {
    const now = performance.now();
    this.inferenceRate.mark(now);
    this.handsMs.add(result.handsMs);
    if (result.mask) this.segmentationMs.add(result.segmentationMs);
    this.latencyMs.add(now - result.timestamp);
    if (result.mask) this.engine?.uploadMask(result.mask);

    this.hands = this.tracker.update(result.hands, result.timestamp);
    const { gesturesEnabled, mode, mirror } = useSettings.getState();
    if (!gesturesEnabled) return;
    const aspect = this.video.videoWidth / Math.max(1, this.video.videoHeight);
    const events = this.gestures.update(this.hands, result.timestamp, aspect);
    for (const event of events) this.handleGesture(event, mode, mirror);

    const first = this.gestures.readings[0];
    if (first) this.samplesListener?.(first.pinchRatio);
    for (const reading of this.gestures.readings) {
      if (reading.pose === 'pinch') {
        this.director.moveHold('pinch', toPicture(reading.pinchPoint, mirror));
      } else if (reading.pose === 'palm') {
        this.director.moveHold('palm', toPicture(reading.palm, mirror));
      }
    }
  }

  private handleGesture(event: GestureEvent, mode: Settings['mode'], mirror: boolean) {
    const placed = { ...event, point: toPicture(event.point, mirror) };
    const outcome = this.withEffects ? this.director.handleGesture(placed, mode) : 'done';
    if (event.type === 'end') return;
    if (outcome === 'no-history') this.notify('Not enough footage to reverse yet.');
    if (event.type === 'trigger') {
      this.motionGestures.set(event.gesture, performance.now() + MOTION_GESTURE_DISPLAY_MS);
    }
    useSession.setState(({ gestureCounts }) => ({
      gestureCounts: { ...gestureCounts, [event.gesture]: (gestureCounts[event.gesture] ?? 0) + 1 },
    }));
  }

  private forgetHands() {
    this.hands = [];
    this.tracker.reset();
    this.gestures.reset();
    this.inferenceRate.reset();
    this.director.reset();
  }

  private settingsChanged(next: Settings, previous: Settings) {
    if (next.mode !== previous.mode) this.director.reset();
    if (next.sensitivity !== previous.sensitivity || next.pinch !== previous.pinch) {
      this.applyTuning(next);
    }
    if (next.gesturesEnabled !== previous.gesturesEnabled) {
      this.gestures.reset();
      this.director.reset();
    }
    if (next.quality !== previous.quality) {
      this.governor.choose(next.quality);
      this.applyQuality();
    }
    // Remembered pictures would otherwise replay the wrong way round.
    if (next.mirror !== previous.mirror) this.engine?.resetMemory();
    const cameraChanged =
      next.resolution !== previous.resolution ||
      next.deviceId !== previous.deviceId ||
      next.facingMode !== previous.facingMode;
    const { source, camera } = useSession.getState();
    if (cameraChanged && (source === 'camera' || camera.status === 'error')) {
      void this.startCamera();
    }
  }

  private applyTuning({ sensitivity, pinch }: Settings) {
    this.gestures.tuning = tuneGestures(sensitivity, pinch ?? DEFAULT_PINCH);
  }

  private applyQuality() {
    const { tier } = this.governor;
    this.engine?.setQuality({ scale: tier.scale, particles: tier.particles });
    this.vision.minInterval = tier.inferenceInterval;
    this.vision.segmentEvery = tier.segmentEvery;
  }

  /** Compares before writing, so React is only woken when something visible changed. */
  private reportFrame(now: number) {
    const session = useSession.getState();
    const { frame, hasMoment } = this.director;
    const active = this.gestures.readings.flatMap((r) => (r.pose === 'none' ? [] : [r.pose]));
    const gestures: GestureId[] = [...new Set<GestureId>(active)];
    for (const [gesture, until] of this.motionGestures) {
      if (now < until) gestures.push(gesture);
      else this.motionGestures.delete(gesture);
    }
    const patch: Partial<Session> = {};
    if (gestures.join() !== session.activeGestures.join()) patch.activeGestures = gestures;
    if (this.hands.length !== session.handsVisible) patch.handsVisible = this.hands.length;
    if (frame.frozen !== session.frozen) patch.frozen = frame.frozen;
    if (hasMoment !== session.hasMoment) patch.hasMoment = hasMoment;
    if (now - this.lastDiagnostics > DIAGNOSTICS_INTERVAL_MS && this.engine) {
      this.lastDiagnostics = now;
      const size = this.engine.renderSize;
      patch.diagnostics = {
        renderFps: this.renderRate.rate(now),
        inferenceFps: this.inferenceRate.rate(now),
        handsMs: this.handsMs.value,
        segmentationMs: this.segmentationMs.value,
        latencyMs: this.latencyMs.value,
        particles: this.engine.particleCount,
        renderSize: size ? `${size.width}×${size.height}` : '',
        tier: this.governor.tier.label,
        renderer: this.engine.rendererName,
      };
    }
    if (Object.keys(patch).length > 0) this.report(patch);
  }

  private report(patch: Partial<Session>) {
    useSession.setState(patch);
  }
}

let runtime: StudioRuntime | null = null;

/** Stops the camera and models if the studio was ever opened. */
export function stopStudio() {
  runtime?.stop();
}

/** The studio is a single long-lived object: one camera, one set of models, one GPU pipeline. */
export function getStudio() {
  runtime ??= new StudioRuntime();
  return runtime;
}
