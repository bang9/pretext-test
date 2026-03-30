import './style.css';

import {
  APP_TITLE,
  BASELINE_RATIO,
  CONFIDENCE_SMOOTHING,
  EMOJI_POOL,
  EMOJI_STREAM_LENGTH,
  FONT_FAMILY,
  FONT_SCALE,
  MAX_MASK_INTERVAL_GAP,
  MAX_FONT_SIZE,
  MIN_MASK_INTERVAL_WIDTH,
  MIN_FONT_SIZE,
  PERSON_CONFIDENCE_THRESHOLD,
  PROCESSING_WIDTH,
  ROW_COUNT,
  ROW_SMOOTHING,
  SEGMENTATION_INTERVAL_MS,
  STAGE_PADDING,
  TEXT_LANE_ROW_SPAN,
} from './core/config';
import {
  fitContainRect,
  smoothProjectedSlots,
  type ProjectedSlot,
  type Rect,
} from './core/geometry';
import { blendConfidenceMask, thresholdConfidenceMask } from './core/confidence-mask';
import { extractRowIntervals, keepRelevantComponents, mergeRowIntervalBands } from './core/mask';
import { buildConfidencePreviewPixels, buildMaskPreviewPixels } from './core/mask-preview';
import {
  EMOJI_MODES,
  cycleEmojiMode,
  isEmojiMode,
  resolveEmojiPool,
  toggleAccumulatedEmoji,
  type EmojiMode,
} from './core/emoji-mode';
import { buildEmojiStream } from './core/text-stream';
import {
  createPreparedLayout,
  layoutSlots,
  type PositionedTextLine,
  type PreparedLayout,
} from './core/pretext-layout';
import { createSegmenter, segmentForegroundMask } from './core/segmentation';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('App root not found');
}

app.innerHTML = `
  <main class="shell">
    <section class="intro">
      <p class="eyebrow">camera / segmentation / pretext / relayout</p>
      <h1>${APP_TITLE}</h1>
      <p class="lede">
        Stand in front of the camera. The detected silhouette is filled with a fixed no-space emoji
        stream that is reflowed slot by slot with <code>layoutNextLine()</code>.
      </p>
    </section>

    <section class="stage-panel">
      <div class="stage-grid">
        <div class="stage-stack">
          <canvas class="stage" aria-label="Live text silhouette"></canvas>
          <div class="panel-bar">
            <button class="start-button" type="button">Start Camera</button>
            <p class="status" aria-live="polite">Idle. Camera permission has not been requested yet.</p>
          </div>
        </div>

        <aside class="debug-panel">
          <div class="debug-copy">
            <p class="debug-kicker">Segmentation Debug</p>
            <p class="debug-text">The downscaled camera frame is overlaid with person confidence. Cyan marks the thresholded silhouette scan rows before the text lanes are merged for relayout.</p>
          </div>
          <canvas class="debug-view" aria-label="Segmentation debug view"></canvas>
        </aside>
      </div>
    </section>

    <section class="picker-panel" aria-label="Emoji picker">
      <div class="picker-copy">
        <p class="debug-kicker">Fill Emoji</p>
        <p class="debug-text">Starts fully filled with hearts. Press <code>?</code> to cycle between random, single, and accumulate mode.</p>
        <div class="mode-switch" aria-label="Fill mode">
          ${EMOJI_MODES.map(
            (mode, index) => `
              <button
                class="mode-chip${index === 0 ? ' is-active' : ''}"
                type="button"
                data-mode="${mode}"
                aria-pressed="${index === 0 ? 'true' : 'false'}"
              >${mode}</button>
            `
          ).join('')}
        </div>
      </div>
      <div class="phrase-strip" aria-label="Source emoji">
        ${EMOJI_POOL.map(
          (emoji, index) => `
            <button
              class="phrase-chip${index === 0 ? ' is-active' : ''}"
              type="button"
              data-emoji="${emoji}"
              aria-pressed="${index === 0 ? 'true' : 'false'}"
            >${emoji}</button>
          `
        ).join('')}
      </div>
    </section>
  </main>
`;

const stage = app.querySelector<HTMLCanvasElement>('.stage');
const debugView = app.querySelector<HTMLCanvasElement>('.debug-view');
const modeSwitch = app.querySelector<HTMLDivElement>('.mode-switch');
const phraseStrip = app.querySelector<HTMLDivElement>('.phrase-strip');
const startButton = app.querySelector<HTMLButtonElement>('.start-button');
const statusNode = app.querySelector<HTMLParagraphElement>('.status');

if (!stage || !debugView || !modeSwitch || !phraseStrip || !startButton || !statusNode) {
  throw new Error('Failed to initialize the UI');
}

const stageContext = stage.getContext('2d');
const debugContext = debugView.getContext('2d');
if (!stageContext) {
  throw new Error('2D canvas context is not available');
}
if (!debugContext) {
  throw new Error('Debug canvas context is not available');
}

const processingCanvas = document.createElement('canvas');
const processingContext = processingCanvas.getContext('2d', { willReadFrequently: true });
if (!processingContext) {
  throw new Error('Processing canvas context is not available');
}
const rawMaskCanvas = document.createElement('canvas');
const rawMaskContext = rawMaskCanvas.getContext('2d');
const selectedMaskCanvas = document.createElement('canvas');
const selectedMaskContext = selectedMaskCanvas.getContext('2d');
if (!rawMaskContext || !selectedMaskContext) {
  throw new Error('Mask preview contexts are not available');
}

const stageElement = stage;
const debugElement = debugView;
const modeSwitchElement = modeSwitch;
const phraseStripElement = phraseStrip;
const startButtonElement = startButton;
const statusElement = statusNode;
const drawingContext = stageContext;
const debug2d = debugContext;
const processing2d = processingContext;
const rawMask2d = rawMaskContext;
const selectedMask2d = selectedMaskContext;

const video = document.createElement('video');
video.autoplay = true;
video.muted = true;
video.playsInline = true;

let emojiMode: EmojiMode = 'single';
let selectedEmoji = EMOJI_POOL[0] ?? '❤️';
let accumulatedEmojis = [selectedEmoji];
let streamText = buildEmojiStream([selectedEmoji], EMOJI_STREAM_LENGTH);

let animationFrameId = 0;
let devicePixelRatioCache = Math.max(1, window.devicePixelRatio || 1);
let isRunning = false;
let lastError = '';
let lastInferenceMs = 0;
let lastSegmentAt = 0;
let latestLines: PositionedTextLine[] = [];
let latestSlots: ProjectedSlot[] = [];
let latestDebugFrame: {
  confidence: Float32Array;
  maskHeight: number;
  maskWidth: number;
  rowBands: ReturnType<typeof extractRowIntervals>;
} | null = null;
let mediaStream: MediaStream | null = null;
let previousConfidenceMask: Float32Array | null = null;
let preparedLayout: PreparedLayout | null = null;
let segmenter: Awaited<ReturnType<typeof createSegmenter>> | null = null;

function updateStatus(message: string): void {
  lastError = message;
  statusElement.textContent = message;
}

function getCanvasSize(element: HTMLCanvasElement): { height: number; width: number } {
  const bounds = element.getBoundingClientRect();

  return {
    height: Math.max(1, bounds.height),
    width: Math.max(1, bounds.width),
  };
}

function resizeCanvasElement(element: HTMLCanvasElement): void {
  const { width, height } = getCanvasSize(element);
  element.width = Math.round(width * devicePixelRatioCache);
  element.height = Math.round(height * devicePixelRatioCache);
}

function resizeStage(): void {
  const nextPixelRatio = Math.max(1, window.devicePixelRatio || 1);
  devicePixelRatioCache = nextPixelRatio;
  resizeCanvasElement(stageElement);
  resizeCanvasElement(debugElement);

  render();
}

function getVideoRect(): Rect {
  const { width: stageWidth, height: stageHeight } = getCanvasSize(stageElement);

  if (video.videoWidth <= 0 || video.videoHeight <= 0) {
    return {
      x: STAGE_PADDING,
      y: STAGE_PADDING,
      width: Math.max(0, stageWidth - STAGE_PADDING * 2),
      height: Math.max(0, stageHeight - STAGE_PADDING * 2),
    };
  }

  return fitContainRect(
    video.videoWidth,
    video.videoHeight,
    stageWidth,
    stageHeight,
    STAGE_PADDING
  );
}

function getLineHeight(videoRect: Rect): number {
  const textLaneCount = Math.ceil(ROW_COUNT / TEXT_LANE_ROW_SPAN);
  return videoRect.height / textLaneCount;
}

function updatePreparedLayout(): void {
  const videoRect = getVideoRect();
  const lineHeight = getLineHeight(videoRect);
  const fontSize = Math.max(
    MIN_FONT_SIZE,
    Math.min(MAX_FONT_SIZE, Math.floor(lineHeight * FONT_SCALE))
  );
  const font = `${fontSize}px ${FONT_FAMILY}`;

  if (preparedLayout?.font === font && preparedLayout.text === streamText) {
    return;
  }

  preparedLayout = createPreparedLayout(streamText, font);
}

function getModeLabel(mode: EmojiMode): string {
  return mode;
}

function rebuildStream(): void {
  const emojiPool = resolveEmojiPool(emojiMode, EMOJI_POOL, selectedEmoji, accumulatedEmojis);
  streamText = buildEmojiStream(emojiPool, EMOJI_STREAM_LENGTH);
  preparedLayout = null;
  updatePreparedLayout();

  if (preparedLayout && latestSlots.length > 0) {
    latestLines = layoutSlots(preparedLayout, latestSlots);
  }
}

function syncEmojiPicker(): void {
  const modeButtons = modeSwitchElement.querySelectorAll<HTMLButtonElement>('.mode-chip');
  for (const button of modeButtons) {
    const isActive = button.dataset.mode === emojiMode;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  }

  phraseStripElement.dataset.mode = emojiMode;
  const chips = phraseStripElement.querySelectorAll<HTMLButtonElement>('.phrase-chip');
  for (const chip of chips) {
    const emoji = chip.dataset.emoji ?? '';
    const isActive =
      emojiMode === 'single'
        ? emoji === selectedEmoji
        : emojiMode === 'accumulate'
          ? accumulatedEmojis.includes(emoji)
          : false;

    chip.classList.toggle('is-active', isActive);
    chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  }
}

function selectEmoji(nextEmoji: string): void {
  if (!nextEmoji || nextEmoji === selectedEmoji) {
    if (emojiMode !== 'accumulate') {
      return;
    }
  }

  selectedEmoji = nextEmoji;
  accumulatedEmojis =
    emojiMode === 'accumulate'
      ? toggleAccumulatedEmoji(accumulatedEmojis, nextEmoji)
      : [selectedEmoji];
  rebuildStream();
  syncEmojiPicker();
  render();
}

function setEmojiMode(nextMode: EmojiMode): void {
  if (nextMode === emojiMode) {
    return;
  }

  emojiMode = nextMode;
  rebuildStream();
  syncEmojiPicker();
  render();
}

function projectSlots(
  maskWidth: number,
  rowBands: ReturnType<typeof extractRowIntervals>,
  videoRect: Rect
): ProjectedSlot[] {
  const laneBands = mergeRowIntervalBands(rowBands, TEXT_LANE_ROW_SPAN, MAX_MASK_INTERVAL_GAP);
  const scaleX = videoRect.width / maskWidth;
  const lineHeight = getLineHeight(videoRect);
  const slots: ProjectedSlot[] = [];

  for (let rowIndex = 0; rowIndex < laneBands.length; rowIndex += 1) {
    const band = laneBands[rowIndex]!;
    for (let slotIndex = 0; slotIndex < band.intervals.length; slotIndex += 1) {
      const interval = band.intervals[slotIndex]!;
      slots.push({
        key: `${rowIndex}:${slotIndex}`,
        rowIndex,
        slotIndex,
        x: videoRect.x + interval.left * scaleX,
        y: videoRect.y + (rowIndex + BASELINE_RATIO) * lineHeight,
        width: interval.width * scaleX,
      });
    }
  }

  return slots;
}

function ensureProcessingCanvas(): void {
  if (video.videoWidth <= 0 || video.videoHeight <= 0) {
    return;
  }

  if (processingCanvas.width === PROCESSING_WIDTH) {
    return;
  }

  processingCanvas.width = PROCESSING_WIDTH;
  processingCanvas.height = Math.max(
    1,
    Math.round((video.videoHeight / video.videoWidth) * PROCESSING_WIDTH)
  );
}

function renderBackdrop(context: CanvasRenderingContext2D, width: number, height: number): void {
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, '#efe2d1');
  background.addColorStop(0.45, '#f8f2ea');
  background.addColorStop(1, '#d9cdc2');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = 'rgba(23, 31, 39, 0.08)';
  context.lineWidth = 1;
  for (let x = 24; x < width; x += 24) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
}

function renderStageFrame(context: CanvasRenderingContext2D, videoRect: Rect): void {
  context.strokeStyle = 'rgba(23, 31, 39, 0.16)';
  context.lineWidth = 2;
  context.strokeRect(videoRect.x, videoRect.y, videoRect.width, videoRect.height);
}

function renderLines(context: CanvasRenderingContext2D): void {
  if (!preparedLayout) {
    return;
  }

  context.fillStyle = '#172028';
  context.font = preparedLayout.font;
  context.textBaseline = 'alphabetic';

  for (const line of latestLines) {
    context.fillText(line.text, line.x, line.y);
  }
}

function renderIdleCopy(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = 'rgba(23, 31, 39, 0.72)';
  context.font = '600 20px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
  context.textAlign = 'center';
  context.fillText('Start the camera to turn movement into live relayout.', width / 2, height / 2);
  context.font = '14px "IBM Plex Mono", "SFMono-Regular", monospace';
  context.fillText('No-space emoji stream. Multi-interval slots. Canvas render.', width / 2, height / 2 + 28);
  context.textAlign = 'start';
}

function renderHud(context: CanvasRenderingContext2D, width: number): void {
  context.fillStyle = 'rgba(23, 31, 39, 0.78)';
  context.font = '12px "IBM Plex Mono", "SFMono-Regular", monospace';
  context.textBaseline = 'top';

  const lines = [
    `emoji mode ${getModeLabel(emojiMode)}`,
    `seg rows ${ROW_COUNT}`,
    `text lanes ${Math.ceil(ROW_COUNT / TEXT_LANE_ROW_SPAN)}`,
    `slots ${latestSlots.length}`,
    `seg ${lastInferenceMs.toFixed(1)}ms`,
    `mode multi-interval`,
    `delegate CPU`,
  ];

  for (let index = 0; index < lines.length; index += 1) {
    context.fillText(lines[index]!, width - 176, 20 + index * 18);
  }
}

function renderDebugPlaceholder(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = '#141b21';
  context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(245, 241, 232, 0.82)';
  context.font = '13px "IBM Plex Mono", "SFMono-Regular", monospace';
  context.textAlign = 'center';
  context.fillText('debug mask preview', width / 2, height / 2 - 8);
  context.fillText('starts after the first segmentation frame', width / 2, height / 2 + 14);
  context.textAlign = 'start';
}

function renderDebug(): void {
  const { width: cssWidth, height: cssHeight } = getCanvasSize(debugElement);

  debug2d.setTransform(1, 0, 0, 1, 0, 0);
  debug2d.clearRect(0, 0, debugElement.width, debugElement.height);
  debug2d.setTransform(devicePixelRatioCache, 0, 0, devicePixelRatioCache, 0, 0);

  if (!latestDebugFrame || processingCanvas.width === 0 || processingCanvas.height === 0) {
    renderDebugPlaceholder(debug2d, cssWidth, cssHeight);
    return;
  }

  const previewRect = fitContainRect(
    processingCanvas.width,
    processingCanvas.height,
    cssWidth,
    cssHeight,
    0
  );

  debug2d.fillStyle = '#141b21';
  debug2d.fillRect(0, 0, cssWidth, cssHeight);
  debug2d.imageSmoothingEnabled = false;
  debug2d.drawImage(
    processingCanvas,
    previewRect.x,
    previewRect.y,
    previewRect.width,
    previewRect.height
  );

  const confidencePreviewPixels = new Uint8ClampedArray(
    buildConfidencePreviewPixels(
      latestDebugFrame.confidence,
      latestDebugFrame.maskWidth,
      latestDebugFrame.maskHeight
    )
  );
  syncPreviewCanvasSize(rawMaskCanvas, latestDebugFrame.maskWidth, latestDebugFrame.maskHeight);
  rawMask2d.putImageData(
    new ImageData(
      confidencePreviewPixels,
      latestDebugFrame.maskWidth,
      latestDebugFrame.maskHeight
    ),
    0,
    0
  );

  debug2d.globalAlpha = 0.82;
  debug2d.drawImage(
    rawMaskCanvas,
    previewRect.x,
    previewRect.y,
    previewRect.width,
    previewRect.height
  );
  debug2d.globalAlpha = 0.3;
  debug2d.drawImage(
    selectedMaskCanvas,
    previewRect.x,
    previewRect.y,
    previewRect.width,
    previewRect.height
  );
  debug2d.globalAlpha = 1;

  debug2d.strokeStyle = 'rgba(122, 223, 255, 0.95)';
  debug2d.lineWidth = 1.4;
  debug2d.beginPath();
  for (const band of latestDebugFrame.rowBands) {
    const y = previewRect.y + ((band.y + 0.5) / latestDebugFrame.maskHeight) * previewRect.height;
    for (const interval of band.intervals) {
      const x1 = previewRect.x + (interval.left / latestDebugFrame.maskWidth) * previewRect.width;
      const x2 =
        previewRect.x + ((interval.right + 1) / latestDebugFrame.maskWidth) * previewRect.width;
      debug2d.moveTo(x1, y);
      debug2d.lineTo(x2, y);
    }
  }
  debug2d.stroke();

  debug2d.fillStyle = 'rgba(245, 241, 232, 0.9)';
  debug2d.font = '12px "IBM Plex Mono", "SFMono-Regular", monospace';
  debug2d.textBaseline = 'top';
  debug2d.fillText('orange: person confidence', 10, 10);
  debug2d.fillText('cyan: thresholded silhouette scan rows', 10, 28);
}

function render(): void {
  const { width: cssWidth, height: cssHeight } = getCanvasSize(stageElement);
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
  drawingContext.clearRect(0, 0, stageElement.width, stageElement.height);
  drawingContext.setTransform(devicePixelRatioCache, 0, 0, devicePixelRatioCache, 0, 0);

  renderBackdrop(drawingContext, cssWidth, cssHeight);

  const videoRect = getVideoRect();
  renderStageFrame(drawingContext, videoRect);

  if (latestLines.length === 0) {
    renderIdleCopy(drawingContext, cssWidth, cssHeight);
  } else {
    renderLines(drawingContext);
  }

  renderHud(drawingContext, cssWidth);
  renderDebug();
}

function syncPreviewCanvasSize(canvas: HTMLCanvasElement, width: number, height: number): void {
  if (canvas.width === width && canvas.height === height) {
    return;
  }

  canvas.width = width;
  canvas.height = height;
}

function updateSegmentation(now: number): void {
  if (!segmenter || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    return;
  }

  if (now - lastSegmentAt < SEGMENTATION_INTERVAL_MS) {
    return;
  }

  ensureProcessingCanvas();
  processing2d.drawImage(video, 0, 0, processingCanvas.width, processingCanvas.height);

  const segmentationStartedAt = performance.now();
  const frame = segmentForegroundMask(segmenter, processingCanvas, now);
  lastInferenceMs = performance.now() - segmentationStartedAt;
  lastSegmentAt = now;

  if (!frame) {
    latestLines = [];
    latestDebugFrame = null;
    return;
  }

  updatePreparedLayout();
  if (!preparedLayout) {
    return;
  }

  const smoothedConfidence = blendConfidenceMask(
    previousConfidenceMask,
    frame.confidence,
    CONFIDENCE_SMOOTHING
  );
  previousConfidenceMask = smoothedConfidence;
  const thresholdedMask = thresholdConfidenceMask(
    smoothedConfidence,
    PERSON_CONFIDENCE_THRESHOLD
  );
  const foreground = keepRelevantComponents(thresholdedMask, frame.width, frame.height, 0.18, 5);
  const rowBands = extractRowIntervals(
    foreground,
    frame.width,
    frame.height,
    ROW_COUNT,
    MIN_MASK_INTERVAL_WIDTH,
    MAX_MASK_INTERVAL_GAP
  );
  const projectedSlots = projectSlots(frame.width, rowBands, getVideoRect());
  syncPreviewCanvasSize(selectedMaskCanvas, frame.width, frame.height);
  const selectedPreviewPixels = new Uint8ClampedArray(
    buildMaskPreviewPixels(foreground, frame.width, frame.height, {
      background: [0, 0, 0, 0],
      foreground: [122, 223, 255, 255],
    })
  );
  selectedMask2d.putImageData(
    new ImageData(selectedPreviewPixels, frame.width, frame.height),
    0,
    0
  );
  latestDebugFrame = {
    confidence: smoothedConfidence,
    maskHeight: frame.height,
    maskWidth: frame.width,
    rowBands,
  };

  latestSlots = smoothProjectedSlots(latestSlots, projectedSlots, ROW_SMOOTHING);
  latestLines = layoutSlots(preparedLayout, latestSlots);
}

function animationLoop(now: number): void {
  if (!isRunning) {
    return;
  }

  updateSegmentation(now);
  render();
  animationFrameId = window.requestAnimationFrame(animationLoop);
}

async function startCamera(): Promise<void> {
  if (isRunning) {
    return;
  }

  startButtonElement.disabled = true;
  updateStatus('Requesting camera access…');

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        height: { ideal: 720 },
        width: { ideal: 1280 },
      },
    });

    video.srcObject = mediaStream;
    await video.play();

    updateStatus('Loading person segmentation model…');
    segmenter = await createSegmenter();
    updatePreparedLayout();

    isRunning = true;
    updateStatus('Live. Move inside the frame to reshape the text.');
    animationFrameId = window.requestAnimationFrame(animationLoop);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown camera error';
    updateStatus(`Failed to start: ${message}`);
    startButtonElement.disabled = false;
    return;
  }

  startButtonElement.disabled = true;
  startButtonElement.textContent = 'Camera Live';
}

function stopCamera(): void {
  window.cancelAnimationFrame(animationFrameId);
  isRunning = false;
  latestLines = [];
  latestSlots = [];
  latestDebugFrame = null;
  previousConfidenceMask = null;

  mediaStream?.getTracks().forEach((track) => track.stop());
  mediaStream = null;
  segmenter?.close();
  segmenter = null;
}

window.addEventListener('beforeunload', stopCamera);
window.addEventListener('resize', () => {
  resizeStage();
  updatePreparedLayout();
});

window.addEventListener('keydown', (event) => {
  if (event.key !== '?') {
    return;
  }

  event.preventDefault();
  setEmojiMode(cycleEmojiMode(emojiMode));
});

startButtonElement.addEventListener('click', () => {
  void startCamera();
});

phraseStripElement.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const chip = target.closest<HTMLButtonElement>('.phrase-chip');
  if (!chip) {
    return;
  }

  selectEmoji(chip.dataset.emoji ?? '');
});

modeSwitchElement.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const button = target.closest<HTMLButtonElement>('.mode-chip');
  if (!button) {
    return;
  }

  const nextMode = button.dataset.mode ?? '';
  if (!isEmojiMode(nextMode)) {
    return;
  }

  setEmojiMode(nextMode);
});

resizeStage();
updatePreparedLayout();
syncEmojiPicker();
render();

if (!navigator.mediaDevices?.getUserMedia) {
  updateStatus('This browser does not support camera capture.');
  startButtonElement.disabled = true;
}

if (lastError === '') {
  updateStatus('Idle. Camera permission has not been requested yet.');
}
