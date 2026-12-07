import type { ImageAdjustments } from '../types/project';
import { hexToRgb } from './palette';

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: File): ImageValidationResult {
  const hasValidMime = ALLOWED_TYPES.has(file.type.toLowerCase());
  const hasValidExt = ALLOWED_EXTENSIONS.test(file.name);
  if (!hasValidMime && !hasValidExt) {
    return {
      valid: false,
      error: `Unsupported image format "${file.name}". Please upload PNG, JPG, JPEG, or WEBP.`,
    };
  }
  if (file.size === 0) {
    return { valid: false, error: 'The selected image file is empty.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds 25 MB limit. Please choose a smaller image.',
    };
  }
  return { valid: true };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file as data URL.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image.'));
    img.src = src;
  });
}

/**
 * Pure pixel-level adjustments (brightness, contrast, saturation, sharpen, bg removal).
 * Designed to run cleanly in both Canvas and Node/Vitest environments.
 */
export function processImageDataPixels(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  adj: ImageAdjustments,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(source);
  const pixelCount = width * height;

  const brightOffset = (adj.brightness / 100) * 128;
  const cVal = (adj.contrast / 100) * 255;
  const contrastFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));
  const satFactor = 1 + adj.saturation / 100;

  // Step 1: Brightness, Contrast, Saturation
  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    const a = out[idx + 3] ?? 0;
    if (a === 0) continue;

    let r = (out[idx] ?? 0) + brightOffset;
    let g = (out[idx + 1] ?? 0) + brightOffset;
    let b = (out[idx + 2] ?? 0) + brightOffset;

    if (adj.contrast !== 0) {
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;
    }

    if (adj.saturation !== 0) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * satFactor;
      g = luma + (g - luma) * satFactor;
      b = luma + (b - luma) * satFactor;
    }

    out[idx] = clampByte(r);
    out[idx + 1] = clampByte(g);
    out[idx + 2] = clampByte(b);
  }

  // Step 2: 3x3 Unsharp convolution filter
  if (adj.sharpen > 0 && width >= 3 && height >= 3) {
    const amount = Math.min(1.5, (adj.sharpen / 100) * 1.25);
    const snap = new Uint8ClampedArray(out);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        if ((snap[idx + 3] ?? 0) === 0) continue;

        for (let ch = 0; ch < 3; ch++) {
          const center = snap[idx + ch] ?? 0;
          const up = snap[((y - 1) * width + x) * 4 + ch] ?? center;
          const down = snap[((y + 1) * width + x) * 4 + ch] ?? center;
          const left = snap[(y * width + (x - 1)) * 4 + ch] ?? center;
          const right = snap[(y * width + (x + 1)) * 4 + ch] ?? center;
          const lap = 4 * center - up - down - left - right;
          out[idx + ch] = clampByte(center + lap * amount * 0.45);
        }
      }
    }
  }

  // Step 3: Background removal or replacement
  if (adj.bgRemovalEnabled) {
    applyBackgroundRemoval(out, width, height, adj);
  }

  return out;
}

function applyBackgroundRemoval(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  adj: ImageAdjustments,
): void {
  const key = hexToRgb(adj.bgKeyColor);
  const replace = hexToRgb(adj.bgReplaceColor);
  const maxDist = (adj.bgTolerance / 100) * 441.67;

  const matchesKey = (pixelIdx: number): boolean => {
    const i = pixelIdx * 4;
    if ((data[i + 3] ?? 0) < 16) return true;
    const dr = (data[i] ?? 0) - key.r;
    const dg = (data[i + 1] ?? 0) - key.g;
    const db = (data[i + 2] ?? 0) - key.b;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= maxDist;
  };

  const applyBgAction = (pixelIdx: number): void => {
    const i = pixelIdx * 4;
    if (adj.bgReplacement === 'transparent') {
      data[i + 3] = 0;
    } else {
      data[i] = replace.r;
      data[i + 1] = replace.g;
      data[i + 2] = replace.b;
      data[i + 3] = 255;
    }
  };

  if (adj.bgRemovalMode === 'color_key') {
    const total = width * height;
    for (let p = 0; p < total; p++) {
      if (matchesKey(p)) {
        applyBgAction(p);
      }
    }
    return;
  }

  // Edge-connected BFS flood fill so interior details matching bg color stay intact
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueueIfMatch = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    if (matchesKey(p)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueueIfMatch(x, 0);
    if (height > 1) enqueueIfMatch(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfMatch(0, y);
    if (width > 1) enqueueIfMatch(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++] ?? 0;
    applyBgAction(p);
    const x = p % width;
    const y = Math.floor(p / width);

    if (x > 0) enqueueIfMatch(x - 1, y);
    if (x + 1 < width) enqueueIfMatch(x + 1, y);
    if (y > 0) enqueueIfMatch(x, y - 1);
    if (y + 1 < height) enqueueIfMatch(x, y + 1);
  }
}

export interface RenderedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  imageData: ImageData;
}

/**
 * Applies full non-destructive geometry + pixel adjustments using an offscreen Canvas.
 */
export async function renderAdjustedImage(
  originalDataUrl: string,
  adj: ImageAdjustments,
): Promise<RenderedImageResult> {
  const img = await loadImageElement(originalDataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const cropX = Math.max(0, Math.min(srcW - 1, Math.round(adj.crop.x * srcW)));
  const cropY = Math.max(0, Math.min(srcH - 1, Math.round(adj.crop.y * srcH)));
  const cropW = Math.max(1, Math.min(srcW - cropX, Math.round(adj.crop.width * srcW)));
  const cropH = Math.max(1, Math.min(srcH - cropY, Math.round(adj.crop.height * srcH)));

  const rotated90 = adj.rotation === 90 || adj.rotation === 270;
  const orientedW = rotated90 ? cropH : cropW;
  const orientedH = rotated90 ? cropW : cropH;

  const finalW =
    adj.targetWidth > 0 ? Math.max(1, Math.min(2400, Math.round(adj.targetWidth))) : orientedW;
  const finalH =
    adj.targetHeight > 0 ? Math.max(1, Math.min(2400, Math.round(adj.targetHeight))) : orientedH;

  const canvas = document.createElement('canvas');
  canvas.width = finalW;
  canvas.height = finalH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('2D canvas context is unavailable.');
  }

  // First draw cropped + oriented into an intermediate canvas if resizing separately
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = orientedW;
  tempCanvas.height = orientedH;
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) throw new Error('2D canvas context is unavailable.');

  tempCtx.save();
  tempCtx.translate(orientedW / 2, orientedH / 2);
  tempCtx.rotate((adj.rotation * Math.PI) / 180);
  tempCtx.scale(adj.flipH ? -1 : 1, adj.flipV ? -1 : 1);
  tempCtx.drawImage(
    img,
    cropX,
    cropY,
    cropW,
    cropH,
    -cropW / 2,
    -cropH / 2,
    cropW,
    cropH,
  );
  tempCtx.restore();

  ctx.imageSmoothingEnabled = finalW < orientedW || finalH < orientedH;
  ctx.drawImage(tempCanvas, 0, 0, finalW, finalH);

  const imageData = ctx.getImageData(0, 0, finalW, finalH);
  const processed = processImageDataPixels(imageData.data, finalW, finalH, adj);
  const outputImageData = new ImageData(
    new Uint8ClampedArray(processed),
    finalW,
    finalH,
  );
  ctx.putImageData(outputImageData, 0, 0);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: finalW,
    height: finalH,
    imageData: outputImageData,
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}
