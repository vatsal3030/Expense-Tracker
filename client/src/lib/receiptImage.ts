export interface PreparedReceiptImage {
  base64: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
  width: number;
  height: number;
  byteSize: number;
}

const MAX_EDGE_PX = 1600;
const MIN_EDGE_PX = 320;
const JPEG_QUALITY = 0.86;
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

/**
 * Downscales & validates a receipt image locally before uploading:
 * - Rejects unsupported files, huge (>12 MB raw), tiny (<320 px), pitch-black, or blown-out blank frames.
 * - Produces a crisp <=1600px JPEG (~200-350 KB) for fast mobile uploads while keeping digits sharp.
 */
export async function prepareReceiptImage(file: File): Promise<PreparedReceiptImage> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP photo of your receipt.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Photo is too large (over 12 MB). Please take a standard photo or crop it.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not open this image file.'));
      el.src = objectUrl;
    });

    if (img.naturalWidth < MIN_EDGE_PX || img.naturalHeight < MIN_EDGE_PX) {
      throw new Error(
        `Photo resolution is too low (${img.naturalWidth}×${img.naturalHeight}px). Move closer and take a sharper photo.`,
      );
    }

    const scale = Math.min(1, MAX_EDGE_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Your browser could not process this image.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Quick local luminance sanity check (rejects pitch-black pocket shots or pure white frames)
    const sampleSize = 64;
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sampleSize;
    sampleCanvas.height = sampleSize;
    const sCtx = sampleCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, sampleSize, sampleSize);
      const { data } = sCtx.getImageData(0, 0, sampleSize, sampleSize);
      let lumSum = 0;
      const pixels = sampleSize * sampleSize;
      for (let i = 0; i < data.length; i += 4) {
        lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const meanLum = lumSum / pixels;
      if (meanLum < 18) {
        throw new Error('This photo is too dark to read. Turn on lighting or flash and try again.');
      }
      if (meanLum > 251) {
        throw new Error('This photo appears blank or completely overexposed. Retake without glare.');
      }
    }

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const base64 = dataUrl.split(',')[1] || '';
    const byteSize = Math.floor((base64.length * 3) / 4);

    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
      width,
      height,
      byteSize,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
