import {
  FilesetResolver,
  HandLandmarker,
  ImageSegmenter,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { LANDMARK_COUNT, type RawHand } from './landmarks';
import {
  HAND_CONFIDENCE,
  type Delegate,
  type PersonMask,
  type VisionConfig,
  type VisionRequest,
  type VisionResponse,
} from './protocol';

type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

let handLandmarker: HandLandmarker | null = null;
let segmenter: ImageSegmenter | null = null;

const send = (message: VisionResponse, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

/**
 * Without hardware acceleration browsers emulate WebGL on the CPU. The models then
 * run several times slower "on the GPU" than on their optimised CPU path.
 */
function hasRealGpu() {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
}

/** GPU inference is faster, but some drivers refuse it inside a worker. */
async function withFallback<T>(
  name: string,
  fileset: WasmFileset,
  create: (delegate: Delegate, runtime: WasmFileset) => Promise<T>,
) {
  for (const delegate of hasRealGpu() ? (['GPU', 'CPU'] as const) : (['CPU'] as const)) {
    // Each task consumes the factory that the runtime script defines when it is evaluated,
    // and an ES module is evaluated once per URL. A distinct query loads a fresh copy.
    const runtime = {
      ...fileset,
      wasmLoaderPath: `${fileset.wasmLoaderPath}?for=${encodeURIComponent(`${name} ${delegate}`)}`,
    };
    try {
      return { task: await create(delegate, runtime), delegate };
    } catch (error) {
      console.warn(`${name} could not start on the ${delegate}.`, error);
    }
  }
  return null;
}

async function initialise(config: VisionConfig) {
  const fileset = await FilesetResolver.forVisionTasks(config.wasmPath, true);
  const hands = await withFallback('Hand tracking', fileset, (delegate, runtime) =>
    HandLandmarker.createFromOptions(runtime, {
      baseOptions: { modelAssetPath: config.handModelPath, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: HAND_CONFIDENCE.detection,
      minHandPresenceConfidence: HAND_CONFIDENCE.presence,
      minTrackingConfidence: HAND_CONFIDENCE.tracking,
    }),
  );
  const segmentation = await withFallback('Person segmentation', fileset, (delegate, runtime) =>
    ImageSegmenter.createFromOptions(runtime, {
      baseOptions: { modelAssetPath: config.segmenterModelPath, delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    }),
  );
  handLandmarker = hands?.task ?? null;
  segmenter = segmentation?.task ?? null;
  send({
    type: 'ready',
    hands: hands?.delegate ?? null,
    segmentation: segmentation?.delegate ?? null,
  });
}

function pack(points: readonly Pick<NormalizedLandmark, 'x' | 'y' | 'z'>[]) {
  const packed = new Float32Array(LANDMARK_COUNT * 3);
  points.forEach((point, i) => packed.set([point.x, point.y, point.z], i * 3));
  return packed;
}

function detectHands(bitmap: ImageBitmap, timestamp: number): RawHand[] {
  if (!handLandmarker) return [];
  const result = handLandmarker.detectForVideo(bitmap, timestamp);
  return result.landmarks.flatMap((landmarks, i) => {
    const world = result.worldLandmarks[i];
    const category = result.handedness[i]?.[0];
    if (!world || !category) return [];
    return {
      image: pack(landmarks),
      world: pack(world),
      handedness: category.categoryName === 'Left' ? 'Left' : 'Right',
      score: category.score,
    };
  });
}

function segmentPerson(bitmap: ImageBitmap, timestamp: number): PersonMask | null {
  let mask: PersonMask | null = null;
  segmenter?.segmentForVideo(bitmap, timestamp, (result) => {
    const confidence = result.confidenceMasks?.at(-1);
    if (!confidence) return;
    mask = {
      data: new Uint8Array(confidence.getAsUint8Array()),
      width: confidence.width,
      height: confidence.height,
    };
  });
  return mask;
}

function processFrame(bitmap: ImageBitmap, timestamp: number, segment: boolean) {
  try {
    const started = performance.now();
    const hands = detectHands(bitmap, timestamp);
    const handsDone = performance.now();
    const mask = segment ? segmentPerson(bitmap, timestamp) : null;
    const transfer = hands.flatMap((hand) => [hand.image.buffer, hand.world.buffer]);
    if (mask) transfer.push(mask.data.buffer as ArrayBuffer);
    send(
      {
        type: 'result',
        timestamp,
        hands,
        mask,
        handsMs: handsDone - started,
        segmentationMs: mask ? performance.now() - handsDone : 0,
      },
      transfer,
    );
  } catch (error) {
    send({ type: 'frame-error', message: error instanceof Error ? error.message : String(error) });
  } finally {
    bitmap.close();
  }
}

self.addEventListener('message', ({ data }: MessageEvent<VisionRequest>) => {
  if (data.type === 'init') {
    initialise(data.config).catch((error: unknown) => {
      console.error('The vision runtime failed to load.', error);
      send({ type: 'ready', hands: null, segmentation: null });
    });
  } else {
    processFrame(data.bitmap, data.timestamp, data.segment);
  }
});
