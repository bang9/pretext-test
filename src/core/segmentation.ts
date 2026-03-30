import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

const TASKS_VISION_WASM_ROOT =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.34/wasm';
const SELFIE_SEGMENTER_MODEL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite';

export type SegmentationFrame = {
  confidence: Float32Array;
  height: number;
  width: number;
};

export async function createSegmenter(): Promise<ImageSegmenter> {
  const vision = await FilesetResolver.forVisionTasks(TASKS_VISION_WASM_ROOT);

  return ImageSegmenter.createFromOptions(vision, {
    baseOptions: {
      delegate: 'CPU',
      modelAssetPath: SELFIE_SEGMENTER_MODEL,
    },
    outputCategoryMask: false,
    outputConfidenceMasks: true,
    runningMode: 'VIDEO',
  });
}

export function segmentForegroundMask(
  segmenter: ImageSegmenter,
  imageSource: HTMLCanvasElement,
  timestamp: number
): SegmentationFrame | null {
  let frame: SegmentationFrame | null = null;

  segmenter.segmentForVideo(imageSource, timestamp, (result) => {
    try {
      const confidenceMasks = result.confidenceMasks;
      if (!confidenceMasks || confidenceMasks.length === 0) {
        return;
      }

      const personConfidenceMask =
        confidenceMasks[Math.min(1, confidenceMasks.length - 1)]!;
      const source = personConfidenceMask.getAsFloat32Array();

      frame = {
        confidence: new Float32Array(source),
        height: personConfidenceMask.height,
        width: personConfidenceMask.width,
      };
    } finally {
      result.close();
    }
  });

  return frame;
}
