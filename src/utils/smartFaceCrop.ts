import { initFaceLandmarker } from '../services/masking';

export interface SmartFaceCropResult {
  imageBase64: string;
  originalBase64: string;
  wasAutoCropped: boolean;
  reasonAr: string | null;
  faceDetected: boolean;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const loadHtmlImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });

/**
 * Detects uniform solid/dark/grey letterbox bars (common in phone screenshots & Instagram grabs)
 * and returns the tight inner content rectangle in normalized [0..1] coordinates.
 */
function detectLetterboxContentBox(img: HTMLImageElement): {
  box: Box;
  trimmedRatio: number;
} {
  const sampleMax = 240;
  const scale = Math.min(1, sampleMax / Math.max(img.width, img.height));
  const sw = Math.max(16, Math.round(img.width * scale));
  const sh = Math.max(16, Math.round(img.height * scale));

  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { box: { x: 0, y: 0, w: 1, h: 1 }, trimmedRatio: 0 };
  }

  ctx.drawImage(img, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;

  const isRowUniform = (y: number): boolean => {
    let sumR = 0, sumG = 0, sumB = 0;
    const step = 2;
    let n = 0;
    for (let x = 0; x < sw; x += step) {
      const idx = (y * sw + x) * 4;
      sumR += data[idx];
      sumG += data[idx + 1];
      sumB += data[idx + 2];
      n++;
    }
    if (n === 0) return false;
    const mR = sumR / n, mG = sumG / n, mB = sumB / n;
    let mad = 0;
    for (let x = 0; x < sw; x += step) {
      const idx = (y * sw + x) * 4;
      mad +=
        Math.abs(data[idx] - mR) +
        Math.abs(data[idx + 1] - mG) +
        Math.abs(data[idx + 2] - mB);
    }
    const avgDiff = mad / (n * 3);
    // Uniform solid/near-solid dark or grey bar (e.g., phone status bar / letterbox)
    return avgDiff < 11;
  };

  const isColUniform = (x: number, yStart: number, yEnd: number): boolean => {
    let sumR = 0, sumG = 0, sumB = 0;
    const step = 2;
    let n = 0;
    for (let y = yStart; y < yEnd; y += step) {
      const idx = (y * sw + x) * 4;
      sumR += data[idx];
      sumG += data[idx + 1];
      sumB += data[idx + 2];
      n++;
    }
    if (n === 0) return false;
    const mR = sumR / n, mG = sumG / n, mB = sumB / n;
    let mad = 0;
    for (let y = yStart; y < yEnd; y += step) {
      const idx = (y * sw + x) * 4;
      mad +=
        Math.abs(data[idx] - mR) +
        Math.abs(data[idx + 1] - mG) +
        Math.abs(data[idx + 2] - mB);
    }
    return mad / (n * 3) < 11;
  };

  let top = 0;
  let bottom = sh - 1;
  const maxTopScan = Math.floor(sh * 0.34);
  const minBottomScan = Math.floor(sh * 0.66);

  while (top < maxTopScan && isRowUniform(top)) top++;
  while (bottom > minBottomScan && isRowUniform(bottom)) bottom--;

  // Also skip thin iOS/Android status-bar / bottom-bar strips on very tall phone screenshots (aspect > 1.78)
  const aspect = img.height / Math.max(1, img.width);
  if (aspect > 1.78) {
    top = Math.max(top, Math.round(sh * 0.055));
    bottom = Math.min(bottom, Math.round(sh * 0.92));
  }

  let left = 0;
  let right = sw - 1;
  const maxLeftScan = Math.floor(sw * 0.28);
  const minRightScan = Math.floor(sw * 0.72);
  while (left < maxLeftScan && isColUniform(left, top, bottom)) left++;
  while (right > minRightScan && isColUniform(right, top, bottom)) right--;

  const cw = Math.max(1, right - left + 1);
  const ch = Math.max(1, bottom - top + 1);
  const trimmedRatio = 1 - (cw * ch) / (sw * sh);

  return {
    box: {
      x: left / sw,
      y: top / sh,
      w: cw / sw,
      h: ch / sh
    },
    trimmedRatio
  };
}

function renderCroppedBase64(
  img: HTMLImageElement,
  cropPx: Box,
  maxDim: number = 1400,
  quality: number = 0.9
): string {
  const sx = Math.max(0, Math.min(img.width - 1, Math.round(cropPx.x)));
  const sy = Math.max(0, Math.min(img.height - 1, Math.round(cropPx.y)));
  const sw = Math.max(1, Math.min(img.width - sx, Math.round(cropPx.w)));
  const sh = Math.max(1, Math.min(img.height - sy, Math.round(cropPx.h)));

  let outW = sw;
  let outH = sh;
  if (outW > outH && outW > maxDim) {
    outH = Math.round((outH * maxDim) / outW);
    outW = maxDim;
  } else if (outH > maxDim) {
    outW = Math.round((outW * maxDim) / outH);
    outH = maxDim;
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img.src;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Smart Portrait Auto-Crop:
 * Detects phone screenshots, letterbox black/grey margins, or distant small faces via MediaPipe 478-point landmarks
 * and automatically frames a generous clinical portrait (preserving full hair/hijab, forehead, chin, neck, and shoulders)
 * so AI simulation & landmark masking receive maximum facial pixel resolution.
 */
export async function smartAutoCropPortrait(
  rawDataUrl: string,
  options?: {
    maxDim?: number;
    quality?: number;
    skipFaceCrop?: boolean; // e.g., nail-art where hands, not faces, are photographed
  }
): Promise<SmartFaceCropResult> {
  const maxDim = options?.maxDim ?? 1400;
  const quality = options?.quality ?? 0.9;

  try {
    const img = await loadHtmlImage(rawDataUrl);
    const W = img.naturalWidth || img.width;
    const H = img.naturalHeight || img.height;

    const cleanOriginal = renderCroppedBase64(img, { x: 0, y: 0, w: W, h: H }, maxDim, quality);

    if (options?.skipFaceCrop) {
      // Only strip heavy letterbox bars if present on non-face photos (e.g., nail screenshots)
      const { box: contentNorm, trimmedRatio } = detectLetterboxContentBox(img);
      if (trimmedRatio >= 0.16) {
        const trimmedImg = renderCroppedBase64(
          img,
          {
            x: contentNorm.x * W,
            y: contentNorm.y * H,
            w: contentNorm.w * W,
            h: contentNorm.h * H
          },
          maxDim,
          quality
        );
        return {
          imageBase64: trimmedImg,
          originalBase64: cleanOriginal,
          wasAutoCropped: true,
          reasonAr: 'تم قصّ الحواف السوداء لقطة الشاشة تلقائياً لوضوح أعلى',
          faceDetected: false
        };
      }
      return {
        imageBase64: cleanOriginal,
        originalBase64: cleanOriginal,
        wasAutoCropped: false,
        reasonAr: null,
        faceDetected: false
      };
    }

    const { box: contentNorm, trimmedRatio } = detectLetterboxContentBox(img);
    const aspect = H / Math.max(1, W);
    const isTallPhoneScreenshot = aspect > 1.72 || trimmedRatio >= 0.14;

    // Detect 478 facial landmarks via MediaPipe (already cached if initialized)
    let faceBox: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
    try {
      const landmarker = await initFaceLandmarker();
      if (landmarker) {
        const det = landmarker.detect(img);
        if (det.faceLandmarks && det.faceLandmarks.length > 0) {
          const lms = det.faceLandmarks[0];
          let minX = 1, maxX = 0, minY = 1, maxY = 0;
          for (const lm of lms) {
            if (lm.x < minX) minX = lm.x;
            if (lm.x > maxX) maxX = lm.x;
            if (lm.y < minY) minY = lm.y;
            if (lm.y > maxY) maxY = lm.y;
          }
          if (maxX > minX && maxY > minY) {
            faceBox = { minX, maxX, minY, maxY };
          }
        }
      }
    } catch {
      // Fallback to letterbox check below
    }

    if (faceBox) {
      const faceW = (faceBox.maxX - faceBox.minX) * W;
      const faceH = (faceBox.maxY - faceBox.minY) * H;
      const faceCenterX = ((faceBox.minX + faceBox.maxX) / 2) * W;
      const faceWidthRatio = faceW / W;
      const faceHeightRatio = faceH / H;
      const faceAreaRatio = (faceW * faceH) / (W * H);

      const isSmallOrDistantFace =
        faceWidthRatio < 0.34 || faceHeightRatio < 0.24 || faceAreaRatio < 0.095;

      if (isTallPhoneScreenshot || isSmallOrDistantFace) {
        // Generous clinical portrait framing (keeps full hijab/hair, forehead, jawline, double-chin, neck & upper shoulders)
        const desiredLeft = faceCenterX - faceW * 1.48;
        const desiredRight = faceCenterX + faceW * 1.48;
        const desiredTop = faceBox.minY * H - faceH * 0.88;
        const desiredBottom = faceBox.maxY * H + faceH * 1.15;

        // Clamp safely within inner non-letterbox content box so status bars / "Send message..." never sneak in
        const contentLeft = contentNorm.x * W;
        const contentTop = contentNorm.y * H;
        const contentRight = (contentNorm.x + contentNorm.w) * W;
        const contentBottom = (contentNorm.y + contentNorm.h) * H;

        // Ensure face itself is always inside content bounds
        const safeLeft = Math.min(contentLeft, faceBox.minX * W - faceW * 0.25);
        const safeRight = Math.max(contentRight, faceBox.maxX * W + faceW * 0.25);
        const safeTop = Math.min(contentTop, faceBox.minY * H - faceH * 0.25);
        const safeBottom = Math.max(contentBottom, faceBox.maxY * H + faceH * 0.3);

        let x1 = Math.max(Math.max(0, safeLeft), desiredLeft);
        let x2 = Math.min(Math.min(W, safeRight), desiredRight);
        let y1 = Math.max(Math.max(0, safeTop), desiredTop);
        let y2 = Math.min(Math.min(H, safeBottom), desiredBottom);

        const cw = x2 - x1;
        const ch = y2 - y1;
        const keptAreaRatio = (cw * ch) / (W * H);

        // Apply auto-crop if it meaningfully removes dead space (>= 12% saved) and keeps valid resolution
        if (cw >= 220 && ch >= 260 && keptAreaRatio <= 0.88) {
          const cropped = renderCroppedBase64(img, { x: x1, y: y1, w: cw, h: ch }, maxDim, quality);
          return {
            imageBase64: cropped,
            originalBase64: cleanOriginal,
            wasAutoCropped: true,
            reasonAr: isTallPhoneScreenshot
              ? 'تم قصّ لقطة الشاشة وتقريب الوجه تلقائياً لأعلى دقة محاكاة'
              : 'تم تقريب وتأطير الوجه تلقائياً لإظهار أدق تفاصيل البشرة والملامح',
            faceDetected: true
          };
        }
      }

      return {
        imageBase64: cleanOriginal,
        originalBase64: cleanOriginal,
        wasAutoCropped: false,
        reasonAr: null,
        faceDetected: true
      };
    }

    // No face detected by MediaPipe, but heavy screenshot letterbox bars exist -> trim bars cleanly
    if (trimmedRatio >= 0.16) {
      const trimmedImg = renderCroppedBase64(
        img,
        {
          x: contentNorm.x * W,
          y: contentNorm.y * H,
          w: contentNorm.w * W,
          h: contentNorm.h * H
        },
        maxDim,
        quality
      );
      return {
        imageBase64: trimmedImg,
        originalBase64: cleanOriginal,
        wasAutoCropped: true,
        reasonAr: 'تم قصّ الحواف الفارغة من لقطة الشاشة تلقائياً',
        faceDetected: false
      };
    }

    return {
      imageBase64: cleanOriginal,
      originalBase64: cleanOriginal,
      wasAutoCropped: false,
      reasonAr: null,
      faceDetected: false
    };
  } catch {
    return {
      imageBase64: rawDataUrl,
      originalBase64: rawDataUrl,
      wasAutoCropped: false,
      reasonAr: null,
      faceDetected: false
    };
  }
}
