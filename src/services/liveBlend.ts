import { ANATOMICAL_ZONE_POLYGONS, initFaceLandmarker } from './masking';

export interface LiveBlendZone {
  id: string;
  labelAr: string;
  maskZoneId: string;
}

export const DEFAULT_LIVE_BLEND_PCT = 75;

// Zones where geometric Face Mesh Morphing eliminates double-edge ghosting between 0% and 100%.
// Submental/neck (double_chin_lipo, neck_threads) and surface/wrinkle/pigment zones stay pure blend
// so hijab, neck clothing, and background NEVER pull or stretch.
const GEOMETRIC_MORPH_ZONES = new Set<string>([
  'lips',
  'brow_lift',
  'fox_eye_threads',
  'cheeks',
  'midface_threads',
  'nose',
  'chin',
  'jawline',
  'jawline_threads',
  'masseter',
  'jowl_lipo'
]);

const EYE_ANCHOR_INDICES = [33, 133, 159, 145, 362, 263, 386, 374];
const NOSE_ANCHOR_INDICES = [1, 4, 6, 168];
const INNER_MOUTH_INDICES = [13, 14, 78, 308, 82, 312, 87, 317];

type Point2D = { x: number; y: number };

interface MorphField {
  // Dense per-pixel displacement from Before (A) to After (B) in working pixels, masked smoothly to 0 outside zone
  dx: Float32Array;
  dy: Float32Array;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const FACE_OVAL_LOOP = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109
];

const MAKEUP_EYES_LOOPS: number[][] = [
  [70, 63, 105, 66, 107, 55, 193, 244, 233, 232, 231, 230, 229, 228, 31, 226, 143, 156, 46, 53],
  [300, 293, 334, 296, 336, 285, 417, 464, 453, 452, 451, 450, 449, 448, 261, 446, 372, 383, 276, 283]
];

const MAKEUP_LIPS_LOOPS: number[][] = [
  [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
];

export interface LiveBlendSession {
  width: number;
  height: number;
  beforeImg: HTMLImageElement;
  afterImg: HTMLImageElement;
  beforePixels: Uint8ClampedArray;
  afterPixels: Uint8ClampedArray;
  landmarks: Point2D[] | null;
  afterLandmarks: Point2D[] | null;
  zones: LiveBlendZone[];
  zoneMasks: Map<string, Uint8Array>;
  morphFields: Map<string, MorphField>;
  hasActiveMeshMorph: boolean;
  outputBuffer: ImageData;
}

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const drawScaledLoop = (
  ctx: CanvasRenderingContext2D,
  landmarks: Point2D[],
  loop: number[],
  w: number,
  h: number,
  expandScale: number,
  extendDownPct = 0,
  extendUpPct = 0,
  extendOutwardPct = 0,
  strokeWidthPx = 0
) => {
  const pts: Point2D[] = [];
  let cx = 0;
  let cy = 0;
  for (const idx of loop) {
    const lm = landmarks[idx];
    if (!lm) continue;
    const x = lm.x * w;
    const y = lm.y * h;
    pts.push({ x, y });
    cx += x;
    cy += y;
  }
  if (pts.length < 3) return;
  cx /= pts.length;
  cy /= pts.length;

  const faceMidX = landmarks[4] ? landmarks[4].x * w : w * 0.5;
  const minDim = Math.min(w, h);

  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    let px = cx + (pts[i].x - cx) * expandScale;
    let py = cy + (pts[i].y - cy) * expandScale;

    if (extendDownPct > 0 && pts[i].y >= cy) {
      py += extendDownPct * h;
    }
    if (extendUpPct > 0 && pts[i].y <= cy) {
      py -= extendUpPct * h;
    }
    if (extendOutwardPct > 0) {
      const sign = px >= faceMidX ? 1 : -1;
      px += sign * extendOutwardPct * minDim;
    }

    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  if (strokeWidthPx > 0) {
    ctx.lineWidth = strokeWidthPx;
    ctx.stroke();
  }
};

const drawFallbackZoneEllipse = (
  ctx: CanvasRenderingContext2D,
  maskZoneId: string,
  w: number,
  h: number
) => {
  const id = maskZoneId.toLowerCase();
  ctx.beginPath();
  if (id.includes('lip')) {
    ctx.ellipse(w * 0.5, h * 0.65, w * 0.16, h * 0.08, 0, 0, Math.PI * 2);
  } else if (id.includes('tear') || id.includes('dark_circle') || id.includes('eye') || id.includes('brow') || id.includes('crows')) {
    ctx.ellipse(w * 0.5, h * 0.42, w * 0.28, h * 0.1, 0, 0, Math.PI * 2);
  } else if (id.includes('forehead') || id.includes('glabella')) {
    ctx.ellipse(w * 0.5, h * 0.28, w * 0.26, h * 0.11, 0, 0, Math.PI * 2);
  } else if (id.includes('nose') || id.includes('gummy')) {
    ctx.ellipse(w * 0.5, h * 0.51, w * 0.12, h * 0.12, 0, 0, Math.PI * 2);
  } else if (id.includes('double_chin') || id.includes('neck')) {
    ctx.ellipse(w * 0.5, h * 0.82, w * 0.26, h * 0.12, 0, 0, Math.PI * 2);
  } else if (id.includes('chin')) {
    ctx.ellipse(w * 0.5, h * 0.74, w * 0.18, h * 0.09, 0, 0, Math.PI * 2);
  } else if (id.includes('jaw') || id.includes('masseter') || id.includes('jowl')) {
    ctx.ellipse(w * 0.5, h * 0.7, w * 0.3, h * 0.14, 0, 0, Math.PI * 2);
  } else if (id.includes('cheek') || id.includes('midface') || id.includes('melasma') || id.includes('nasolabial')) {
    ctx.ellipse(w * 0.5, h * 0.56, w * 0.3, h * 0.12, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(w * 0.5, h * 0.52, w * 0.34, h * 0.34, 0, 0, Math.PI * 2);
  }
  ctx.fill();
};

const rasterizeSingleZoneMask = (
  maskZoneId: string,
  landmarks: Point2D[] | null,
  w: number,
  h: number
): Uint8Array => {
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = w;
  rawCanvas.height = h;
  const rCtx = rawCanvas.getContext('2d');

  const featherCanvas = document.createElement('canvas');
  featherCanvas.width = w;
  featherCanvas.height = h;
  const fCtx = featherCanvas.getContext('2d');

  if (!rCtx || !fCtx) {
    return new Uint8Array(w * h);
  }

  rCtx.clearRect(0, 0, w, h);
  rCtx.fillStyle = '#FFFFFF';
  rCtx.strokeStyle = '#FFFFFF';
  rCtx.lineJoin = 'round';
  rCtx.lineCap = 'round';

  const minDim = Math.min(w, h);

  if (landmarks && landmarks.length >= 468) {
    if (maskZoneId === 'makeup_eyes') {
      for (const loop of MAKEUP_EYES_LOOPS) {
        drawScaledLoop(rCtx, landmarks, loop, w, h, 1.38, 0.015, 0.035, 0.03, minDim * 0.028);
      }
    } else if (maskZoneId === 'makeup_lips') {
      for (const loop of MAKEUP_LIPS_LOOPS) {
        drawScaledLoop(rCtx, landmarks, loop, w, h, 1.32, 0, 0, 0, minDim * 0.02);
      }
    } else if (maskZoneId === 'makeup_skin') {
      drawScaledLoop(rCtx, landmarks, FACE_OVAL_LOOP, w, h, 1.06, 0.02, 0.04, 0.02, minDim * 0.02);
      rCtx.globalCompositeOperation = 'destination-out';
      for (const loop of MAKEUP_EYES_LOOPS) {
        drawScaledLoop(rCtx, landmarks, loop, w, h, 1.18, 0.005, 0.02, 0.015, minDim * 0.012);
      }
      for (const loop of MAKEUP_LIPS_LOOPS) {
        drawScaledLoop(rCtx, landmarks, loop, w, h, 1.15, 0, 0, 0, minDim * 0.01);
      }
      rCtx.globalCompositeOperation = 'source-over';
    } else {
      const def = ANATOMICAL_ZONE_POLYGONS[maskZoneId];
      if (def) {
        const isLipMask = maskZoneId === 'lips';
        const expand = (def.expandScale ?? 1.3) * (isLipMask ? 1.12 : 1.18);
        const strokePx = (def.strokeWidthPct ?? 0.03) * minDim * (isLipMask ? 1.25 : 1.45);
        for (const loop of def.loops) {
          drawScaledLoop(
            rCtx,
            landmarks,
            loop,
            w,
            h,
            expand,
            def.extendDownPct ?? 0,
            def.extendUpPct ?? 0,
            (def.extendOutwardPct ?? 0) * (isLipMask ? 1 : 1.25),
            strokePx
          );
        }
      } else {
        drawFallbackZoneEllipse(rCtx, maskZoneId, w, h);
      }
    }
  } else {
    drawFallbackZoneEllipse(rCtx, maskZoneId, w, h);
  }

  const blurPx = Math.max(8, Math.round(minDim * 0.032));
  fCtx.clearRect(0, 0, w, h);
  fCtx.filter = `blur(${blurPx}px)`;
  fCtx.drawImage(rawCanvas, 0, 0);
  fCtx.filter = 'none';

  const imgData = fCtx.getImageData(0, 0, w, h).data;
  const alphaArr = new Uint8Array(w * h);
  for (let i = 0, p = 3; i < alphaArr.length; i++, p += 4) {
    alphaArr[i] = imgData[p];
  }
  return alphaArr;
};

// Build a smooth, anti-distortion per-zone landmark displacement field (A -> B) masked strictly to the zone
const buildZoneMorphField = (
  maskZoneId: string,
  landmarksA: Point2D[],
  landmarksB: Point2D[],
  zoneMask: Uint8Array,
  w: number,
  h: number,
  globalDriftX: number,
  globalDriftY: number
): MorphField | null => {
  if (!GEOMETRIC_MORPH_ZONES.has(maskZoneId)) return null;
  const def = ANATOMICAL_ZONE_POLYGONS[maskZoneId];
  if (!def) return null;

  const minDim = Math.min(w, h);
  const maxSafeDisp = minDim * 0.042; // Strict anti-distortion cap (~22-30px at working res)

  // Collect active moving control points for this zone
  const controlPts: { x: number; y: number; dx: number; dy: number; weight: number }[] = [];
  const usedIdx = new Set<number>();
  let maxObservedDisp = 0;

  for (const loop of def.loops) {
    for (const idx of loop) {
      if (usedIdx.has(idx)) continue;
      usedIdx.add(idx);
      const a = landmarksA[idx];
      const b = landmarksB[idx];
      if (!a || !b) continue;

      let dx = (b.x - a.x) * w - globalDriftX;
      let dy = (b.y - a.y) * h - globalDriftY;
      const mag = Math.hypot(dx, dy);
      if (mag > maxSafeDisp) {
        const s = maxSafeDisp / mag;
        dx *= s;
        dy *= s;
      }
      if (mag > maxObservedDisp) maxObservedDisp = mag;

      controlPts.push({
        x: ((a.x + b.x) * 0.5) * w,
        y: ((a.y + b.y) * 0.5) * h,
        dx,
        dy,
        weight: 1.0
      });
    }
  }

  // Skip morph field if AI barely moved landmarks (< 0.8px) — pure blend is already crisp and faster
  if (controlPts.length < 3 || maxObservedDisp < 0.8) {
    return null;
  }

  // Pin stationary anatomical anchors (eyeballs always locked; nose locked unless nose zone; inner mouth damped for lips)
  for (const idx of EYE_ANCHOR_INDICES) {
    if (usedIdx.has(idx)) continue;
    const a = landmarksA[idx];
    if (!a) continue;
    controlPts.push({ x: a.x * w, y: a.y * h, dx: 0, dy: 0, weight: 2.0 });
  }

  if (maskZoneId !== 'nose') {
    for (const idx of NOSE_ANCHOR_INDICES) {
      if (usedIdx.has(idx)) continue;
      const a = landmarksA[idx];
      if (!a) continue;
      controlPts.push({ x: a.x * w, y: a.y * h, dx: 0, dy: 0, weight: 1.4 });
    }
  }

  if (maskZoneId === 'lips') {
    // Damp inner mouth cavity landmarks so open-mouth teeth never smear or stretch
    for (const idx of INNER_MOUTH_INDICES) {
      const a = landmarksA[idx];
      const b = landmarksB[idx];
      if (!a || !b) continue;
      const dx = ((b.x - a.x) * w - globalDriftX) * 0.35;
      const dy = ((b.y - a.y) * h - globalDriftY) * 0.35;
      controlPts.push({
        x: ((a.x + b.x) * 0.5) * w,
        y: ((a.y + b.y) * 0.5) * h,
        dx,
        dy,
        weight: 1.2
      });
    }
  }

  // Compute tight bounding box where zoneMask > 0 so we only evaluate pixels inside the zone
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      if (zoneMask[rowOff + x] > 2) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX >= maxX || minY >= maxY) return null;

  // Evaluate smooth RBF displacement on a fast coarse grid (step = 4px) then bilinearly upsample
  const step = 4;
  const gw = Math.ceil((maxX - minX + 1) / step) + 2;
  const gh = Math.ceil((maxY - minY + 1) / step) + 2;
  const gDx = new Float32Array(gw * gh);
  const gDy = new Float32Array(gw * gh);

  const sigma = Math.max(12, minDim * (maskZoneId === 'lips' ? 0.045 : 0.075));
  const invTwoSigma2 = 1 / (2 * sigma * sigma);

  for (let gy = 0; gy < gh; gy++) {
    const py = minY + gy * step;
    const gRow = gy * gw;
    for (let gx = 0; gx < gw; gx++) {
      const px = minX + gx * step;
      let wSum = 0;
      let dxSum = 0;
      let dySum = 0;

      for (let c = 0; c < controlPts.length; c++) {
        const pt = controlPts[c];
        const rx = px - pt.x;
        const ry = py - pt.y;
        const dist2 = rx * rx + ry * ry;
        const k = pt.weight * Math.exp(-dist2 * invTwoSigma2);
        wSum += k;
        dxSum += k * pt.dx;
        dySum += k * pt.dy;
      }

      if (wSum > 1e-6) {
        gDx[gRow + gx] = dxSum / wSum;
        gDy[gRow + gx] = dySum / wSum;
      }
    }
  }

  // Upsample coarse grid into dense full-res field modulated by zoneMask so boundary smoothly hits 0
  const dxArr = new Float32Array(w * h);
  const dyArr = new Float32Array(w * h);
  const invStep = 1 / step;

  for (let y = minY; y <= maxY; y++) {
    const fy = (y - minY) * invStep;
    const gy0 = Math.min(gh - 2, fy | 0);
    const ty = fy - gy0;
    const rowOff = y * w;
    const gRow0 = gy0 * gw;
    const gRow1 = (gy0 + 1) * gw;

    for (let x = minX; x <= maxX; x++) {
      const mVal = zoneMask[rowOff + x];
      if (mVal <= 2) continue;

      const fx = (x - minX) * invStep;
      const gx0 = Math.min(gw - 2, fx | 0);
      const tx = fx - gx0;

      const idx00 = gRow0 + gx0;
      const idx10 = idx00 + 1;
      const idx01 = gRow1 + gx0;
      const idx11 = idx01 + 1;

      const w00 = (1 - tx) * (1 - ty);
      const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty;
      const w11 = tx * ty;

      const maskFactor = mVal / 255;
      dxArr[rowOff + x] =
        (gDx[idx00] * w00 + gDx[idx10] * w10 + gDx[idx01] * w01 + gDx[idx11] * w11) * maskFactor;
      dyArr[rowOff + x] =
        (gDy[idx00] * w00 + gDy[idx10] * w10 + gDy[idx01] * w01 + gDy[idx11] * w11) * maskFactor;
    }
  }

  return { dx: dxArr, dy: dyArr, minX, minY, maxX, maxY };
};

// Fast inline bilinear pixel sampler (clamped safely to image edges)
const sampleBilinearRGB = (
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number,
  out3: [number, number, number]
) => {
  const cx = fx < 0 ? 0 : fx > w - 1.001 ? w - 1.001 : fx;
  const cy = fy < 0 ? 0 : fy > h - 1.001 ? h - 1.001 : fy;
  const x0 = cx | 0;
  const y0 = cy | 0;
  const tx = cx - x0;
  const ty = cy - y0;

  const i00 = (y0 * w + x0) << 2;
  const i10 = i00 + 4;
  const i01 = i00 + (w << 2);
  const i11 = i01 + 4;

  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;

  out3[0] = pixels[i00] * w00 + pixels[i10] * w10 + pixels[i01] * w01 + pixels[i11] * w11;
  out3[1] = pixels[i00 + 1] * w00 + pixels[i10 + 1] * w10 + pixels[i01 + 1] * w01 + pixels[i11 + 1] * w11;
  out3[2] = pixels[i00 + 2] * w00 + pixels[i10 + 2] * w10 + pixels[i01 + 2] * w01 + pixels[i11 + 2] * w11;
};

const composePixelsInto = (
  beforePixels: Uint8ClampedArray,
  afterPixels: Uint8ClampedArray,
  outPixels: Uint8ClampedArray,
  width: number,
  height: number,
  zones: LiveBlendZone[],
  zoneMasks: Map<string, Uint8Array>,
  morphFields: Map<string, MorphField>,
  weightsPct: Record<string, number>,
  fallbackMasterPct: number
) => {
  const pixelCount = width * height;

  // Pack active masks, weights, and optional geometric morph fields
  const masks: Uint8Array[] = [];
  const weights: number[] = [];
  const activeMorphs: { field: MorphField; t: number }[] = [];

  let sumWeight = 0;
  let skinFallbackWeight: number | null = null;

  for (const z of zones) {
    const wVal = Math.max(
      0,
      Math.min(1, (typeof weightsPct[z.id] === 'number' ? weightsPct[z.id] : fallbackMasterPct) / 100)
    );
    const mask = zoneMasks.get(z.id);
    if (mask) {
      masks.push(mask);
      weights.push(wVal);
      sumWeight += wVal;
      if (z.maskZoneId === 'makeup_skin') {
        skinFallbackWeight = wVal;
      }
    }
    const mf = morphFields.get(z.id);
    // Only apply geometric warp strictly between 0% and 100% (at 0% or 100%, unwarped source is already exact)
    if (mf && wVal > 0.005 && wVal < 0.995) {
      activeMorphs.push({ field: mf, t: wVal });
    }
  }

  const maskCount = masks.length;
  const morphCount = activeMorphs.length;

  // Fast pure-blend path when there are 0/1 zones and no active morph fields
  if (maskCount <= 1 && morphCount === 0) {
    const singlePct =
      zones.length === 1 && typeof weightsPct[zones[0].id] === 'number'
        ? weightsPct[zones[0].id]
        : fallbackMasterPct;
    const alpha256 = Math.max(0, Math.min(256, Math.round((singlePct / 100) * 256)));
    for (let i = 0; i < pixelCount; i++) {
      const idx = i << 2;
      outPixels[idx] = beforePixels[idx] + (((afterPixels[idx] - beforePixels[idx]) * alpha256) >> 8);
      outPixels[idx + 1] =
        beforePixels[idx + 1] + (((afterPixels[idx + 1] - beforePixels[idx + 1]) * alpha256) >> 8);
      outPixels[idx + 2] =
        beforePixels[idx + 2] + (((afterPixels[idx + 2] - beforePixels[idx + 2]) * alpha256) >> 8);
      outPixels[idx + 3] = 255;
    }
    return;
  }

  const ambientW =
    skinFallbackWeight !== null
      ? skinFallbackWeight
      : maskCount > 0
      ? sumWeight / maskCount
      : Math.max(0, Math.min(1, fallbackMasterPct / 100));

  const rgbA: [number, number, number] = [0, 0, 0];
  const rgbB: [number, number, number] = [0, 0, 0];

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const i = rowOff + x;

      // 1. Compute seamless per-zone blend alpha
      let alphaFloat = ambientW;
      if (maskCount >= 2) {
        let maskSum = 0;
        let weightedSum = 0;
        let maxMask = 0;
        for (let k = 0; k < maskCount; k++) {
          const m = masks[k][i];
          if (m > 0) {
            maskSum += m;
            weightedSum += m * weights[k];
            if (m > maxMask) maxMask = m;
          }
        }
        if (maskSum > 0) {
          const localW = weightedSum / maskSum;
          const influence = maxMask / 255;
          alphaFloat = influence * localW + (1 - influence) * ambientW;
        }
      } else if (maskCount === 1) {
        const m = masks[0][i];
        alphaFloat = m > 0 ? weights[0] : ambientW;
      }

      // 2. Accumulate symmetric geometric morph displacement (only for pixels inside active geometric zones)
      let dispAx = 0;
      let dispAy = 0;
      let dispBx = 0;
      let dispBy = 0;

      if (morphCount > 0) {
        for (let m = 0; m < morphCount; m++) {
          const { field, t } = activeMorphs[m];
          if (x < field.minX || x > field.maxX || y < field.minY || y > field.maxY) continue;
          const dx = field.dx[i];
          const dy = field.dy[i];
          if (dx === 0 && dy === 0) continue;
          // Symmetric Beier-Neely morph: A warps forward by t, B warps backward by (1 - t) -> edges align 100%
          dispAx += t * dx;
          dispAy += t * dy;
          dispBx += (1 - t) * dx;
          dispBy += (1 - t) * dy;
        }
      }

      const idx = i << 2;

      if (dispAx !== 0 || dispAy !== 0 || dispBx !== 0 || dispBy !== 0) {
        sampleBilinearRGB(beforePixels, width, height, x - dispAx, y - dispAy, rgbA);
        sampleBilinearRGB(afterPixels, width, height, x + dispBx, y + dispBy, rgbB);
        const invAlpha = 1 - alphaFloat;
        outPixels[idx] = (rgbA[0] * invAlpha + rgbB[0] * alphaFloat + 0.5) | 0;
        outPixels[idx + 1] = (rgbA[1] * invAlpha + rgbB[1] * alphaFloat + 0.5) | 0;
        outPixels[idx + 2] = (rgbA[2] * invAlpha + rgbB[2] * alphaFloat + 0.5) | 0;
        outPixels[idx + 3] = 255;
      } else {
        const alpha256 = Math.max(0, Math.min(256, (alphaFloat * 256 + 0.5) | 0));
        outPixels[idx] = beforePixels[idx] + (((afterPixels[idx] - beforePixels[idx]) * alpha256) >> 8);
        outPixels[idx + 1] =
          beforePixels[idx + 1] + (((afterPixels[idx + 1] - beforePixels[idx + 1]) * alpha256) >> 8);
        outPixels[idx + 2] =
          beforePixels[idx + 2] + (((afterPixels[idx + 2] - beforePixels[idx + 2]) * alpha256) >> 8);
        outPixels[idx + 3] = 255;
      }
    }
  }
};

const computeGlobalEyeDrift = (
  landmarksA: Point2D[],
  landmarksB: Point2D[],
  w: number,
  h: number
): { dx: number; dy: number; valid: boolean } => {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (const idx of EYE_ANCHOR_INDICES) {
    const a = landmarksA[idx];
    const b = landmarksB[idx];
    if (!a || !b) continue;
    sumX += (b.x - a.x) * w;
    sumY += (b.y - a.y) * h;
    count++;
  }
  if (count === 0) return { dx: 0, dy: 0, valid: false };
  const dx = sumX / count;
  const dy = sumY / count;
  const maxAllowedDrift = Math.min(w, h) * 0.08;
  return { dx, dy, valid: Math.hypot(dx, dy) <= maxAllowedDrift };
};

export async function prepareLiveBlendSession(
  beforeSrc: string,
  afterSrc: string,
  zones: LiveBlendZone[],
  options?: { enableMeshMorph?: boolean }
): Promise<LiveBlendSession | null> {
  const enableMeshMorph = Boolean(options?.enableMeshMorph);
  const [beforeImg, afterImg] = await Promise.all([loadImage(beforeSrc), loadImage(afterSrc)]);
  if (!beforeImg || !afterImg) return null;

  const natW = afterImg.naturalWidth || beforeImg.naturalWidth || 720;
  const natH = afterImg.naturalHeight || beforeImg.naturalHeight || 960;

  // Working resolution capped at 680px for smooth 60fps interactive dragging on mobile
  const maxWorkDim = 680;
  const scale = Math.min(1, maxWorkDim / Math.max(natW, natH));
  const width = Math.max(64, Math.round(natW * scale));
  const height = Math.max(64, Math.round(natH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = width;
  workCanvas.height = height;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let beforePixels: Uint8ClampedArray;
  let afterPixels: Uint8ClampedArray;
  try {
    ctx.drawImage(beforeImg, 0, 0, width, height);
    beforePixels = new Uint8ClampedArray(ctx.getImageData(0, 0, width, height).data);

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(afterImg, 0, 0, width, height);
    afterPixels = new Uint8ClampedArray(ctx.getImageData(0, 0, width, height).data);
  } catch {
    return null;
  }

  let landmarks: Point2D[] | null = null;
  let afterLandmarks: Point2D[] | null = null;
  const zoneMasks = new Map<string, Uint8Array>();
  const morphFields = new Map<string, MorphField>();

  const hasAnyGeometricZone =
    enableMeshMorph && zones.some((z) => GEOMETRIC_MORPH_ZONES.has(z.maskZoneId));

  if (zones.length >= 2 || hasAnyGeometricZone) {
    try {
      const model = await initFaceLandmarker();
      if (model) {
        const detBefore = model.detect(beforeImg);
        if (detBefore.faceLandmarks && detBefore.faceLandmarks.length > 0) {
          landmarks = detBefore.faceLandmarks[0].map((pt) => ({ x: pt.x, y: pt.y }));
        }
        const detAfter = model.detect(afterImg);
        if (detAfter.faceLandmarks && detAfter.faceLandmarks.length > 0) {
          afterLandmarks = detAfter.faceLandmarks[0].map((pt) => ({ x: pt.x, y: pt.y }));
        }
        if (!landmarks && afterLandmarks) {
          landmarks = afterLandmarks;
        }
      }
    } catch {
      landmarks = null;
      afterLandmarks = null;
    }

    for (const z of zones) {
      const mask = rasterizeSingleZoneMask(z.maskZoneId, landmarks, width, height);
      zoneMasks.set(z.id, mask);
    }

    // Precompute hybrid Face Mesh Morph fields only when enabled (Filler & Botox clinic) and both landmark sets align
    if (hasAnyGeometricZone && landmarks && afterLandmarks && landmarks.length >= 468 && afterLandmarks.length >= 468) {
      const drift = computeGlobalEyeDrift(landmarks, afterLandmarks, width, height);
      if (drift.valid) {
        for (const z of zones) {
          const mask = zoneMasks.get(z.id);
          if (!mask) continue;
          const field = buildZoneMorphField(
            z.maskZoneId,
            landmarks,
            afterLandmarks,
            mask,
            width,
            height,
            drift.dx,
            drift.dy
          );
          if (field) {
            morphFields.set(z.id, field);
          }
        }
      }
    }
  }

  const outputBuffer = ctx.createImageData(width, height);

  return {
    width,
    height,
    beforeImg,
    afterImg,
    beforePixels,
    afterPixels,
    landmarks,
    afterLandmarks,
    zones,
    zoneMasks,
    morphFields,
    hasActiveMeshMorph: morphFields.size > 0,
    outputBuffer
  };
}

export function renderLiveBlendToCanvas(
  session: LiveBlendSession,
  canvas: HTMLCanvasElement,
  weightsPct: Record<string, number>,
  fallbackMasterPct: number
): void {
  if (canvas.width !== session.width || canvas.height !== session.height) {
    canvas.width = session.width;
    canvas.height = session.height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  composePixelsInto(
    session.beforePixels,
    session.afterPixels,
    session.outputBuffer.data,
    session.width,
    session.height,
    session.zones,
    session.zoneMasks,
    session.morphFields,
    weightsPct,
    fallbackMasterPct
  );
  ctx.putImageData(session.outputBuffer, 0, 0);
}

export function exportLiveBlendDataUrl(
  session: LiveBlendSession,
  weightsPct: Record<string, number>,
  fallbackMasterPct: number,
  maxExportDim = 1600
): string {
  const natW = session.afterImg.naturalWidth || session.width;
  const natH = session.afterImg.naturalHeight || session.height;
  const scale = Math.min(1, maxExportDim / Math.max(natW, natH));
  const w = Math.max(64, Math.round(natW * scale));
  const h = Math.max(64, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return session.afterImg.src;

  const effectiveValues =
    session.zones.length > 0
      ? session.zones.map((z) =>
          typeof weightsPct[z.id] === 'number' ? weightsPct[z.id] : fallbackMasterPct
        )
      : [fallbackMasterPct];
  const allEqual = effectiveValues.every((v) => v === effectiveValues[0]);
  const singleVal = effectiveValues[0] ?? fallbackMasterPct;

  const needsMorphOnExport =
    session.hasActiveMeshMorph &&
    session.zones.some((z) => {
      if (!session.morphFields.has(z.id)) return false;
      const v = typeof weightsPct[z.id] === 'number' ? weightsPct[z.id] : fallbackMasterPct;
      return v > 0 && v < 100;
    });

  try {
    if (!needsMorphOnExport && (allEqual || session.zones.length <= 1)) {
      ctx.globalAlpha = 1;
      ctx.drawImage(session.beforeImg, 0, 0, w, h);
      ctx.globalAlpha = Math.max(0, Math.min(1, singleVal / 100));
      ctx.drawImage(session.afterImg, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.94);
    }

    // Full-resolution multi-zone / hybrid mesh-morph export
    ctx.drawImage(session.beforeImg, 0, 0, w, h);
    const beforePixels = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(session.afterImg, 0, 0, w, h);
    const afterPixels = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);

    const exportMasks = new Map<string, Uint8Array>();
    for (const z of session.zones) {
      exportMasks.set(z.id, rasterizeSingleZoneMask(z.maskZoneId, session.landmarks, w, h));
    }

    const exportMorphs = new Map<string, MorphField>();
    if (
      needsMorphOnExport &&
      session.landmarks &&
      session.afterLandmarks &&
      session.landmarks.length >= 468 &&
      session.afterLandmarks.length >= 468
    ) {
      const drift = computeGlobalEyeDrift(session.landmarks, session.afterLandmarks, w, h);
      if (drift.valid) {
        for (const z of session.zones) {
          const mask = exportMasks.get(z.id);
          if (!mask) continue;
          const field = buildZoneMorphField(
            z.maskZoneId,
            session.landmarks,
            session.afterLandmarks,
            mask,
            w,
            h,
            drift.dx,
            drift.dy
          );
          if (field) exportMorphs.set(z.id, field);
        }
      }
    }

    const outData = ctx.createImageData(w, h);
    composePixelsInto(
      beforePixels,
      afterPixels,
      outData.data,
      w,
      h,
      session.zones,
      exportMasks,
      exportMorphs,
      weightsPct,
      fallbackMasterPct
    );
    ctx.putImageData(outData, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.94);
  } catch {
    return session.afterImg.src;
  }
}
