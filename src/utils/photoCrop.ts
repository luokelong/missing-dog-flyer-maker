import type { PhotoCrop } from '../types/print';

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_PREFIX = 'image/';

export interface PhotoProcessResult {
  rawDataUrl: string;
  croppedDataUrl: string;
}

/**
 * Read a user-selected File into a data URL with strict type and size validation.
 */
export function readPhotoFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type || !file.type.startsWith(ALLOWED_IMAGE_MIME_PREFIX)) {
      reject(new Error('Please choose a JPG, PNG, or WebP image file.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('Image file is larger than 12 MB. Please choose a smaller photo.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read the selected image file.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Unable to read the selected image file.'));
    };
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file.'));
    img.src = src;
  });
}

/**
 * Crop a user-uploaded dog photo to the exact portrait aspect ratio of the SVG photo frame.
 * Pre-cropping guarantees zero distortion and 100% consistent rendering in both browser preview
 * and svg2pdf.js PDF compilation (which does not support CSS object-fit or complex clip paths).
 */
export async function cropPhotoToFrame(
  sourceDataUrl: string,
  targetAspect: number,
  cropAlign: PhotoCrop
): Promise<string> {
  const img = await loadImageElement(sourceDataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  if (!srcW || !srcH) {
    throw new Error('Selected image has invalid dimensions.');
  }

  const safeAspect = Number.isFinite(targetAspect) && targetAspect > 0.2 ? targetAspect : 0.74;
  const srcAspect = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcAspect > safeAspect) {
    // Source photo is wider than the portrait frame: crop horizontally
    sw = srcH * safeAspect;
    const maxOffsetX = Math.max(0, srcW - sw);
    if (cropAlign === 'top') {
      sx = maxOffsetX * 0.2;
    } else if (cropAlign === 'bottom') {
      sx = maxOffsetX * 0.8;
    } else {
      sx = maxOffsetX * 0.5;
    }
  } else {
    // Source photo is taller than the portrait frame: crop vertically
    sh = srcW / safeAspect;
    const maxOffsetY = Math.max(0, srcH - sh);
    if (cropAlign === 'top') {
      sy = 0;
    } else if (cropAlign === 'bottom') {
      sy = maxOffsetY;
    } else {
      sy = maxOffsetY * 0.5;
    }
  }

  // Output at print-crisp resolution (~240-300 DPI for a ~3.6 in wide photo box)
  const outW = 840;
  const outH = Math.max(400, Math.round(outW / safeAspect));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize image cropper in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  return canvas.toDataURL('image/jpeg', 0.86);
}
