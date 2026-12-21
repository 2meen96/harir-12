import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

let faceLandmarker: FaceLandmarker | null = null;

export const initFaceLandmarker = async () => {
    if (faceLandmarker) return faceLandmarker;
    try {
        const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
                delegate: "GPU"
            },
            outputFaceBlendshapes: false,
            runningMode: "IMAGE",
            numFaces: 1
        });
        return faceLandmarker;
    } catch (e) {
        console.error("Masking model init error:", e);
        return null;
    }
};

export const generateFaceMask = async (imageBase64: string): Promise<string | null> => {
    const model = await initFaceLandmarker();
    if (!model) {
        return null;
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            setTimeout(() => {
                try {
                    const result = model.detect(img);
                    if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
                        resolve(null);
                        return;
                    }

                    const canvas = document.createElement("canvas");
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return resolve(null);

                    ctx.fillStyle = "black";
                    ctx.fillRect(0, 0, canvas.width, canvas.height);

                    const landmarks = result.faceLandmarks[0];
                    let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;

                    for (const lm of landmarks) {
                        const x = lm.x * canvas.width;
                        const y = lm.y * canvas.height;
                        if (x < minX) minX = x;
                        if (y < minY) minY = y;
                        if (x > maxX) maxX = x;
                        if (y > maxY) maxY = y;
                    }

                    const centerX = (minX + maxX) / 2;
                    const centerY = (minY + maxY) / 2;
                    const radiusX = (maxX - minX) / 2;
                    const radiusY = (maxY - minY) / 2;

                    ctx.beginPath();
                    ctx.ellipse(centerX, centerY * 1.05, radiusX * 0.9, radiusY * 0.95, 0, 0, 2 * Math.PI);
                    ctx.fillStyle = "white";
                    ctx.shadowColor = 'white';
                    ctx.shadowBlur = 15;
                    ctx.fill();

                    resolve(canvas.toDataURL("image/jpeg", 0.95));
                } catch (err) {
                    console.error("Masking model error:", err);
                    resolve(null);
                }
            }, 50);
        };
        img.onerror = () => resolve(null);
        img.src = imageBase64;
    });
};

export interface DetailedMasks {
    lips: string | null;
    eyes: string | null;
    skin: string | null;
}

export const generateDetailedMasks = async (imageBase64: string): Promise<DetailedMasks> => {
    const model = await initFaceLandmarker();
    if (!model) {
        return { lips: null, eyes: null, skin: null };
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            setTimeout(() => {
                try {
                    const result = model.detect(img);
                    if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
                        resolve({ lips: null, eyes: null, skin: null });
                        return;
                    }

                    const landmarks = result.faceLandmarks[0];
                    const w = img.width;
                    const h = img.height;

                    const drawPolygon = (ctx: CanvasRenderingContext2D, indices: number[], fillStyle: string) => {
                        ctx.fillStyle = fillStyle;
                        ctx.beginPath();
                        for (let i = 0; i < indices.length; i++) {
                            const lm = landmarks[indices[i]];
                            if (i === 0) ctx.moveTo(lm.x * w, lm.y * h);
                            else ctx.lineTo(lm.x * w, lm.y * h);
                        }
                        ctx.closePath();
                        ctx.fill();
                    };

                    const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
                    const LIPS_OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
                    const LEFT_EYE_AREA = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
                    const RIGHT_EYE_AREA = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];

                    const createMask = (drawLogic: (ctx: CanvasRenderingContext2D) => void) => {
                        const canvas = document.createElement("canvas");
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext("2d");
                        if (!ctx) return null;
                        ctx.fillStyle = "black";
                        ctx.fillRect(0, 0, w, h);
                        ctx.shadowColor = 'white';
                        ctx.shadowBlur = 10;
                        drawLogic(ctx);
                        return canvas.toDataURL("image/jpeg", 0.95);
                    };

                    const lipsMask = createMask((ctx) => {
                        drawPolygon(ctx, LIPS_OUTER, "white");
                    });

                    const eyesMask = createMask((ctx) => {
                        drawPolygon(ctx, LEFT_EYE_AREA, "white");
                        drawPolygon(ctx, RIGHT_EYE_AREA, "white");
                    });

                    const skinMask = createMask((ctx) => {
                        drawPolygon(ctx, FACE_OVAL, "white");
                        ctx.globalCompositeOperation = "destination-out";
                        ctx.shadowBlur = 5;
                        drawPolygon(ctx, LIPS_OUTER, "black");
                        drawPolygon(ctx, LEFT_EYE_AREA, "black");
                        drawPolygon(ctx, RIGHT_EYE_AREA, "black");
                        ctx.globalCompositeOperation = "source-over";
                    });

                    resolve({
                        lips: lipsMask,
                        eyes: eyesMask,
                        skin: skinMask
                    });
                } catch (err) {
                    console.error("Detailed masking error:", err);
                    resolve({ lips: null, eyes: null, skin: null });
                }
            }, 50);
        };
        img.onerror = () => resolve({ lips: null, eyes: null, skin: null });
        img.src = imageBase64;
    });
};

export const cropEyesFromBase64 = async (imageBase64: string): Promise<string | null> => {
    const model = await initFaceLandmarker();
    if (!model) return null;

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            setTimeout(() => {
                try {
                    const result = model.detect(img);
                    if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
                        resolve(null);
                        return;
                    }

                    const landmarks = result.faceLandmarks[0];
                    const w = img.width;
                    const h = img.height;

                    const LEFT_EYE_AREA = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
                    const RIGHT_EYE_AREA = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];

                    let minX = w, maxX = 0, minY = h, maxY = 0;

                    const updateBounds = (indices: number[]) => {
                        for (const i of indices) {
                            const x = landmarks[i].x * w;
                            const y = landmarks[i].y * h;
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                        }
                    };

                    updateBounds(LEFT_EYE_AREA);
                    updateBounds(RIGHT_EYE_AREA);

                    const paddingX = (maxX - minX) * 0.3;
                    const paddingY = (maxY - minY) * 1.5;

                    minX = Math.max(0, minX - paddingX);
                    maxX = Math.min(w, maxX + paddingX);
                    minY = Math.max(0, minY - paddingY);
                    maxY = Math.min(h, maxY + paddingY);

                    const cropW = maxX - minX;
                    const cropH = maxY - minY;

                    const canvas = document.createElement("canvas");
                    canvas.width = cropW;
                    canvas.height = cropH;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return resolve(null);

                    ctx.drawImage(img, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
                    resolve(canvas.toDataURL("image/jpeg", 0.95));
                } catch (_err) {
                    resolve(null);
                }
            }, 50);
        };
        img.onerror = () => resolve(null);
        img.src = imageBase64;
    });
};

export interface ManualMaskStroke {
    x: number; // 0..100 percentage of image width
    y: number; // 0..100 percentage of image height
    radiusPct: number; // percentage of image width (e.g. 2..15)
    mode: 'add' | 'erase';
}

export interface AnatomicalMaskOptions {
    imageBase64: string;
    activeZoneIds: string[];
    injectionPoints?: { x: number; y: number; zoneId?: string; category?: string }[];
    threadVectors?: { startX: number; startY: number; endX: number; endY: number; zoneId?: string }[];
    manualStrokes?: ManualMaskStroke[];
    featherMultiplier?: number; // 0.4 .. 2.0 (default 1.0)
    expandScaleMultiplier?: number; // 0.8 .. 1.35 (default 1.0)
    strictOrganCutout?: boolean; // default true: hard-locks eyes/iris, nose, brows, lips when unselected
    meshStyle?: 'full_mesh' | 'zones_and_points'; // default 'full_mesh'
}

export interface AnatomicalMaskResult {
    maskAlphaDataUrl: string;
    maskPreviewDataUrl: string;
    meshOverlayDataUrl: string;
    landmarksDetected: boolean;
    totalLandmarksCount: number;
    unlockedLandmarksCount: number;
    lockedLandmarksCount: number;
    lockedPixelsPct: number;
}

// MediaPipe 478 Face Landmark polygon definitions for each clinical zone
export const ANATOMICAL_ZONE_POLYGONS: Record<
    string,
    {
        loops: number[][];
        expandScale?: number;
        offsetYPct?: number;
        extendDownPct?: number;
        extendUpPct?: number;
        extendOutwardPct?: number;
        strokeWidthPct?: number;
        labelEn?: string;
    }
> = {
    lips: {
        loops: [[61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]],
        expandScale: 1.38,
        strokeWidthPct: 0.02,
        labelEn: "LIPS"
    },
    nose: {
        loops: [
            [168, 193, 122, 196, 3, 51, 45, 220, 115, 48, 64, 98, 97, 2, 326, 327, 294, 278, 344, 440, 275, 281, 363, 419, 351, 417]
        ],
        expandScale: 1.28,
        strokeWidthPct: 0.025,
        labelEn: "NOSE / RHINOPLASTY"
    },
    cheeks: {
        loops: [
            [116, 123, 147, 187, 205, 36, 142, 126, 217, 114, 128, 232, 231, 111],
            [345, 352, 376, 411, 425, 266, 371, 355, 437, 343, 357, 452, 451, 340]
        ],
        expandScale: 1.28,
        extendOutwardPct: 0.045,
        strokeWidthPct: 0.035,
        labelEn: "CHEEKS"
    },
    melasma_cheeks: {
        loops: [
            [116, 123, 147, 187, 205, 36, 142, 126, 217, 114, 128, 232, 231, 111],
            [345, 352, 376, 411, 425, 266, 371, 355, 437, 343, 357, 452, 451, 340]
        ],
        expandScale: 1.28,
        strokeWidthPct: 0.03,
        labelEn: "MELASMA"
    },
    profhilo_bap: {
        loops: [
            [116, 123, 147, 213, 192, 214, 212, 205, 36, 111],
            [345, 352, 376, 433, 416, 434, 432, 425, 266, 340]
        ],
        expandScale: 1.3,
        strokeWidthPct: 0.035,
        labelEn: "PROFHILO BAP"
    },
    salmon_exosomes: {
        loops: [
            [116, 123, 147, 187, 205, 36, 142, 126, 217, 114, 128, 232, 231, 111],
            [345, 352, 376, 411, 425, 266, 371, 355, 437, 343, 357, 452, 451, 340]
        ],
        expandScale: 1.3,
        strokeWidthPct: 0.035,
        labelEn: "PDRN / SKIN"
    },
    amber_jalupro: {
        loops: [
            [116, 123, 147, 213, 192, 214, 212, 205, 36, 111],
            [345, 352, 376, 433, 416, 434, 432, 425, 266, 340]
        ],
        expandScale: 1.3,
        strokeWidthPct: 0.035,
        labelEn: "JALUPRO"
    },
    tear_trough: {
        loops: [
            [226, 31, 228, 229, 230, 231, 232, 233, 244, 112, 26, 22, 23, 24, 110, 25],
            [446, 261, 448, 449, 450, 451, 452, 453, 464, 341, 256, 252, 253, 254, 339, 255]
        ],
        expandScale: 1.54,
        offsetYPct: 0.008,
        extendDownPct: 0.036,
        strokeWidthPct: 0.042,
        labelEn: "TEAR TROUGH"
    },
    dark_circles_meso: {
        loops: [
            [226, 31, 228, 229, 230, 231, 232, 233, 244, 112, 26, 22, 23, 24, 110, 25],
            [446, 261, 448, 449, 450, 451, 452, 453, 464, 341, 256, 252, 253, 254, 339, 255]
        ],
        expandScale: 1.56,
        offsetYPct: 0.008,
        extendDownPct: 0.038,
        strokeWidthPct: 0.042,
        labelEn: "PERIORBITAL"
    },
    nasolabial: {
        loops: [
            [203, 206, 216, 212, 57, 61, 40, 37, 164, 98],
            [423, 426, 436, 432, 287, 291, 270, 267, 164, 327]
        ],
        expandScale: 1.32,
        strokeWidthPct: 0.03,
        labelEn: "NASOLABIAL"
    },
    tone_unification: {
        loops: [
            [203, 206, 216, 214, 135, 169, 170, 140, 171, 175, 396, 369, 395, 394, 364, 434, 436, 426, 423, 327, 2, 98]
        ],
        expandScale: 1.25,
        strokeWidthPct: 0.03,
        labelEn: "PERIORAL"
    },
    chin: {
        loops: [
            [17, 84, 181, 91, 146, 57, 212, 214, 135, 169, 170, 140, 171, 175, 396, 369, 395, 394, 364, 434, 432, 287, 375, 321, 405, 314],
            [136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 395, 369, 175, 171, 169]
        ],
        expandScale: 1.38,
        extendDownPct: 0.035,
        extendOutwardPct: 0.075,
        strokeWidthPct: 0.055,
        labelEn: "CHIN / POGONION"
    },
    jawline: {
        loops: [
            [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 175, 171, 140, 170, 169, 135, 214, 192, 213, 147, 123, 187, 207],
            [454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 175, 396, 369, 395, 394, 364, 434, 416, 433, 376, 352, 411, 427]
        ],
        expandScale: 1.44,
        extendDownPct: 0.055,
        extendOutwardPct: 0.145,
        strokeWidthPct: 0.085,
        labelEn: "JAWLINE"
    },
    masseter: {
        loops: [
            [93, 132, 58, 172, 136, 150, 169, 135, 214, 192, 213, 147],
            [323, 361, 288, 397, 365, 379, 395, 364, 434, 416, 433, 376]
        ],
        expandScale: 1.38,
        extendOutwardPct: 0.085,
        strokeWidthPct: 0.055,
        labelEn: "MASSETER"
    },
    jowl_lipo: {
        loops: [
            [132, 58, 172, 136, 150, 149, 170, 169, 135, 214, 192],
            [361, 288, 397, 365, 379, 378, 395, 394, 364, 434, 416]
        ],
        expandScale: 1.38,
        extendDownPct: 0.045,
        extendOutwardPct: 0.085,
        strokeWidthPct: 0.06,
        labelEn: "JOWLS"
    },
    jawline_threads: {
        loops: [
            [234, 93, 132, 58, 172, 136, 150, 149, 170, 169, 135, 214, 192, 213, 147],
            [454, 323, 361, 288, 397, 365, 379, 378, 395, 394, 364, 434, 416, 433, 376]
        ],
        expandScale: 1.42,
        extendDownPct: 0.048,
        extendOutwardPct: 0.12,
        strokeWidthPct: 0.072,
        labelEn: "JAW THREADS"
    },
    midface_threads: {
        loops: [
            [116, 123, 147, 213, 192, 214, 212, 57, 186, 206, 203, 142, 111],
            [345, 352, 376, 433, 416, 434, 432, 287, 410, 426, 423, 371, 340]
        ],
        expandScale: 1.28,
        extendOutwardPct: 0.04,
        strokeWidthPct: 0.04,
        labelEn: "MIDFACE THREADS"
    },
    forehead: {
        loops: [
            [54, 103, 67, 109, 10, 338, 297, 332, 284, 300, 293, 334, 296, 336, 9, 107, 66, 105, 63, 70]
        ],
        expandScale: 1.25,
        extendUpPct: 0.09,
        strokeWidthPct: 0.03,
        labelEn: "FRONTALIS"
    },
    glabella: {
        loops: [
            [107, 66, 105, 55, 193, 168, 417, 285, 334, 296, 336, 9, 151, 108, 337]
        ],
        expandScale: 1.45,
        extendUpPct: 0.03,
        strokeWidthPct: 0.035,
        labelEn: "GLABELLA"
    },
    crows_feet: {
        loops: [
            [70, 63, 46, 53, 156, 143, 111, 117, 31, 226, 130, 247, 30, 27, 54],
            [300, 293, 276, 283, 383, 372, 340, 346, 261, 446, 359, 467, 260, 257, 284]
        ],
        expandScale: 1.34,
        extendOutwardPct: 0.03,
        strokeWidthPct: 0.03,
        labelEn: "ORBICULARIS OCULI"
    },
    brow_lift: {
        loops: [
            [70, 63, 105, 66, 52, 53, 46, 156, 139, 54, 103],
            [300, 293, 334, 296, 282, 283, 276, 383, 368, 284, 332]
        ],
        expandScale: 1.35,
        extendUpPct: 0.03,
        strokeWidthPct: 0.025,
        labelEn: "BROW TAIL"
    },
    fox_eye_threads: {
        loops: [
            [70, 63, 105, 52, 53, 46, 156, 143, 31, 226, 130, 139, 54, 103],
            [300, 293, 334, 282, 283, 276, 383, 372, 261, 446, 359, 368, 284, 332]
        ],
        expandScale: 1.35,
        extendUpPct: 0.04,
        strokeWidthPct: 0.03,
        labelEn: "TEMPORAL VECTOR"
    },
    gummy_bunny: {
        loops: [
            [193, 168, 417, 351, 419, 248, 281, 363, 327, 2, 98, 134, 51, 3, 196, 122]
        ],
        expandScale: 1.3,
        strokeWidthPct: 0.025,
        labelEn: "NASALIS / LLSAN"
    },
    double_chin_lipo: {
        loops: [
            [58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288]
        ],
        expandScale: 1.3,
        extendDownPct: 0.14,
        extendOutwardPct: 0.055,
        strokeWidthPct: 0.05,
        labelEn: "SUBMENTAL"
    },
    neck_threads: {
        loops: [
            [58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288]
        ],
        expandScale: 1.32,
        extendDownPct: 0.17,
        extendOutwardPct: 0.055,
        strokeWidthPct: 0.05,
        labelEn: "PLATYSMA / NECK"
    }
};

// Hard-locked anatomical organs that must NEVER be altered by adjacent feathering
const PROTECTED_ORGAN_LOOPS = {
    leftEye: [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7],
    rightEye: [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382],
    noseBridgeAndTip: [168, 193, 122, 196, 3, 51, 45, 220, 115, 48, 64, 98, 97, 2, 326, 327, 294, 278, 344, 440, 275, 281, 363, 419, 351, 417],
    leftBrow: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
    rightBrow: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
    lipsOuter: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
};

// Canonical anatomical structural rings for the 478-point wireframe visualization
const STRUCTURAL_WIREFRAME_LOOPS: number[][] = [
    // Face Oval
    [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
    // Midline Vertical Axis
    [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 164, 0, 17, 18, 200, 199, 175, 152],
    // Left & Right Orbital Rings
    [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33],
    [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382, 362],
    // Periorbital / Tear Trough Rings
    [226, 113, 225, 224, 223, 222, 221, 189, 244, 233, 232, 231, 230, 229, 228, 31, 226],
    [446, 342, 445, 444, 443, 442, 441, 413, 464, 453, 452, 451, 450, 449, 448, 261, 446],
    // Eyebrows
    [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 70],
    [300, 293, 334, 296, 336, 285, 295, 282, 283, 276, 300],
    // Zygomatic & Cheekbone Arcs
    [234, 116, 117, 118, 100, 126, 209, 49, 64, 98],
    [454, 345, 346, 347, 329, 355, 429, 279, 294, 327],
    // Outer & Inner Lips
    [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61],
    [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78]
];

export const generateAnatomicalZoneMask = async (
    options: AnatomicalMaskOptions
): Promise<AnatomicalMaskResult | null> => {
    const {
        imageBase64,
        activeZoneIds,
        injectionPoints = [],
        threadVectors = [],
        manualStrokes = [],
        featherMultiplier = 1.0,
        expandScaleMultiplier = 1.0,
        strictOrganCutout = true,
        meshStyle = 'full_mesh'
    } = options;

    try {
        await initFaceLandmarker();
    } catch (_e) {
        // Proceed using spatial points/vectors fallback if MediaPipe fails to initialize
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            setTimeout(() => {
                try {
                    const w = img.width;
                    const h = img.height;
                    const minDim = Math.min(w, h);

                    // 1. Raw shape canvas (unblurred binary mask)
                    const shapeCanvas = document.createElement("canvas");
                    shapeCanvas.width = w;
                    shapeCanvas.height = h;
                    const sCtx = shapeCanvas.getContext("2d");
                    if (!sCtx) return resolve(null);

                    let landmarks: { x: number; y: number; z?: number }[] | null = null;
                    if (faceLandmarker) {
                        try {
                            const results = faceLandmarker.detect(img);
                            if (results.faceLandmarks && results.faceLandmarks.length > 0) {
                                landmarks = results.faceLandmarks[0];
                            }
                        } catch (_err) {
                            landmarks = null;
                        }
                    }

                    sCtx.fillStyle = "#FFFFFF";
                    sCtx.strokeStyle = "#FFFFFF";
                    sCtx.lineJoin = "round";
                    sCtx.lineCap = "round";

                    let drewAnyRegion = false;
                    const unlockedLandmarkIndices = new Set<number>();

                    const faceMidX =
                        landmarks && landmarks[4]
                            ? landmarks[4].x * w
                            : w * 0.5;

                    // Helper to draw scaled polygon from landmark indices with optional lateral outward bone expansion & stroke margin
                    const drawScaledLandmarkLoop = (
                        ctx: CanvasRenderingContext2D,
                        loop: number[],
                        scale: number,
                        offsetY: number,
                        extDown: number,
                        extUp: number,
                        extOutward: number = 0,
                        strokeWidthPx: number = 0
                    ) => {
                        if (!landmarks) return false;
                        const pts = loop
                            .map((idx) => landmarks![idx])
                            .filter(Boolean)
                            .map((pt) => ({ x: pt.x * w, y: pt.y * h }));

                        if (pts.length < 3) return false;

                        const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
                        const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;

                        ctx.beginPath();
                        pts.forEach((pt, i) => {
                            let px = cx + (pt.x - cx) * scale;
                            if (extOutward > 0) {
                                const distFromMid = pt.x - faceMidX;
                                const dirX = Math.abs(distFromMid) > w * 0.015 ? Math.sign(distFromMid) : 0;
                                px += dirX * extOutward;
                            }
                            let py = cy + (pt.y - cy) * scale + offsetY;
                            if (extDown > 0 && pt.y >= cy) {
                                py += extDown;
                            }
                            if (extUp > 0 && pt.y <= cy) {
                                py -= extUp;
                            }
                            if (i === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        });
                        ctx.closePath();
                        ctx.fill();
                        if (strokeWidthPx > 0) {
                            ctx.save();
                            ctx.lineWidth = strokeWidthPx;
                            ctx.lineJoin = "round";
                            ctx.lineCap = "round";
                            ctx.stroke();
                            ctx.restore();
                        }
                        return true;
                    };

                    // Draw MediaPipe anatomical polygons for each selected zoneId
                    if (landmarks) {
                        for (const zoneId of activeZoneIds) {
                            const def = ANATOMICAL_ZONE_POLYGONS[zoneId];
                            if (!def) continue;

                            const scale = (def.expandScale || 1.25) * expandScaleMultiplier;
                            const offsetY = (def.offsetYPct || 0) * h;
                            const extDown = (def.extendDownPct || 0) * h;
                            const extUp = (def.extendUpPct || 0) * h;
                            const extOutward = (def.extendOutwardPct || 0) * w * expandScaleMultiplier;
                            const strokeWidthPx = (def.strokeWidthPct || 0) * minDim * expandScaleMultiplier;

                            for (const loop of def.loops) {
                                loop.forEach((idx) => unlockedLandmarkIndices.add(idx));
                                if (
                                    drawScaledLandmarkLoop(
                                        sCtx,
                                        loop,
                                        scale,
                                        offsetY,
                                        extDown,
                                        extUp,
                                        extOutward,
                                        strokeWidthPx
                                    )
                                ) {
                                    drewAnyRegion = true;
                                }
                            }
                        }
                    }

                    // Supplement with spatial injection points & thread vectors
                    for (const pt of injectionPoints) {
                        if (
                            activeZoneIds.length === 0 ||
                            !pt.zoneId ||
                            activeZoneIds.includes(pt.zoneId) ||
                            pt.zoneId.startsWith("custom")
                        ) {
                            const px = (pt.x / 100) * w;
                            const py = (pt.y / 100) * h;
                            const baseRadius =
                                pt.zoneId === "lips"
                                    ? minDim * 0.06
                                    : pt.zoneId === "jawline" || pt.zoneId === "jawline_threads"
                                    ? minDim * 0.125
                                    : pt.zoneId === "chin" || pt.zoneId === "double_chin_lipo"
                                    ? minDim * 0.105
                                    : minDim * 0.08;
                            const radius = baseRadius * expandScaleMultiplier;
                            sCtx.beginPath();
                            sCtx.arc(px, py, radius, 0, Math.PI * 2);
                            sCtx.fill();
                            drewAnyRegion = true;
                        }
                    }

                    for (const vec of threadVectors) {
                        if (
                            activeZoneIds.length === 0 ||
                            !vec.zoneId ||
                            activeZoneIds.includes(vec.zoneId)
                        ) {
                            const sx = (vec.startX / 100) * w;
                            const sy = (vec.startY / 100) * h;
                            const ex = (vec.endX / 100) * w;
                            const ey = (vec.endY / 100) * h;
                            sCtx.lineWidth = minDim * 0.1 * expandScaleMultiplier;
                            sCtx.beginPath();
                            sCtx.moveTo(sx, sy);
                            sCtx.lineTo(ex, ey);
                            sCtx.stroke();
                            drewAnyRegion = true;
                        }
                    }

                    // If no landmarks or points matched (e.g. auto mode with empty points), unlock central facial oval
                    if (!drewAnyRegion && manualStrokes.length === 0) {
                        sCtx.beginPath();
                        sCtx.ellipse(w * 0.5, h * 0.52, w * 0.32, h * 0.38, 0, 0, Math.PI * 2);
                        sCtx.fill();
                    }

                    // Apply Hard-Locked Anatomical Organ Cutouts BEFORE manual brush strokes
                    // so feathering from cheeks/tear-trough/nasolabial never alters eyeballs, irises, nose, or unselected lips
                    if (strictOrganCutout && landmarks) {
                        sCtx.save();
                        sCtx.globalCompositeOperation = "destination-out";
                        sCtx.fillStyle = "#000000";

                        // 1. Always protect eyeball & palpebral aperture (tighter 0.90 cutout when under-eye tear trough/dark circles is active so lower orbital skin is never erased)
                        const hasUnderEyeTreatment =
                            activeZoneIds.includes("tear_trough") ||
                            activeZoneIds.includes("dark_circles_meso") ||
                            activeZoneIds.includes("crows_feet");
                        const eyeCutoutScale = hasUnderEyeTreatment ? 0.9 : 1.06;
                        drawScaledLandmarkLoop(sCtx, PROTECTED_ORGAN_LOOPS.leftEye, eyeCutoutScale, 0, 0, 0);
                        drawScaledLandmarkLoop(sCtx, PROTECTED_ORGAN_LOOPS.rightEye, eyeCutoutScale, 0, 0, 0);

                        // 2. Protect nasal bridge/tip/nostrils unless gummy_bunny or nose is active
                        if (!activeZoneIds.includes("gummy_bunny") && !activeZoneIds.includes("nose")) {
                            drawScaledLandmarkLoop(sCtx, PROTECTED_ORGAN_LOOPS.noseBridgeAndTip, 0.96, 0, 0, 0);
                        }

                        // 3. Protect eyebrows unless a brow/forehead/glabella procedure is active
                        const browProcedures = ["forehead", "glabella", "brow_lift", "fox_eye_threads"];
                        if (!activeZoneIds.some((z) => browProcedures.includes(z))) {
                            drawScaledLandmarkLoop(sCtx, PROTECTED_ORGAN_LOOPS.leftBrow, 1.08, 0, 0, 0);
                            drawScaledLandmarkLoop(sCtx, PROTECTED_ORGAN_LOOPS.rightBrow, 1.08, 0, 0, 0);
                        }

                        // 4. Protect lips unless 'lips' filler is selected
                        if (!activeZoneIds.includes("lips")) {
                            drawScaledLandmarkLoop(sCtx, PROTECTED_ORGAN_LOOPS.lipsOuter, 1.05, 0, 0, 0);
                        }

                        sCtx.restore();
                    }

                    // Apply manual doctor brush adjustments (add / erase) — overrides automatic cutouts if doctor paints manually
                    for (const stroke of manualStrokes) {
                        const sx = (stroke.x / 100) * w;
                        const sy = (stroke.y / 100) * h;
                        const sr = (stroke.radiusPct / 100) * minDim;
                        sCtx.save();
                        if (stroke.mode === "erase") {
                            sCtx.globalCompositeOperation = "destination-out";
                        } else {
                            sCtx.globalCompositeOperation = "source-over";
                            sCtx.fillStyle = "#FFFFFF";
                        }
                        sCtx.beginPath();
                        sCtx.arc(sx, sy, sr, 0, Math.PI * 2);
                        sCtx.fill();
                        sCtx.restore();
                    }

                    // 2. Feathered Alpha Mask Canvas (crisp enough to keep sculpted lips & Texas jawline sharp while still blending smoothly)
                    const blurPx = Math.max(3, Math.round(minDim * 0.013 * featherMultiplier));
                    const alphaCanvas = document.createElement("canvas");
                    alphaCanvas.width = w;
                    alphaCanvas.height = h;
                    const aCtx = alphaCanvas.getContext("2d");
                    if (!aCtx) return resolve(null);

                    aCtx.filter = `blur(${blurPx}px)`;
                    aCtx.drawImage(shapeCanvas, 0, 0);
                    aCtx.filter = "none";

                    // Re-enforce eyeball/iris hard cutout after blur so feathering never touches the iris/sclera
                    // Keep tighter 0.86 aperture when under-eye treatment is active so lower orbital skin right below the lashes stays unlocked
                    if (strictOrganCutout && landmarks) {
                        const hasUnderEyePostCut =
                            activeZoneIds.includes("tear_trough") ||
                            activeZoneIds.includes("dark_circles_meso") ||
                            activeZoneIds.includes("crows_feet");
                        const postBlurEyeScale = hasUnderEyePostCut ? 0.86 : 1.02;
                        const postBlurEyeBlur = hasUnderEyePostCut
                            ? Math.max(1, Math.round(minDim * 0.002))
                            : Math.max(2, Math.round(minDim * 0.004));
                        aCtx.save();
                        aCtx.globalCompositeOperation = "destination-out";
                        aCtx.filter = `blur(${postBlurEyeBlur}px)`;
                        drawScaledLandmarkLoop(aCtx, PROTECTED_ORGAN_LOOPS.leftEye, postBlurEyeScale, 0, 0, 0);
                        drawScaledLandmarkLoop(aCtx, PROTECTED_ORGAN_LOOPS.rightEye, postBlurEyeScale, 0, 0, 0);
                        if (!activeZoneIds.includes("lips") && manualStrokes.every((s) => s.mode !== "add")) {
                            drawScaledLandmarkLoop(aCtx, PROTECTED_ORGAN_LOOPS.lipsOuter, 0.98, 0, 0, 0);
                        }
                        aCtx.restore();
                    }

                    // Compute exact locked pixel percentage and classify which of the 478 landmarks fall inside the unlocked zone
                    const alphaData = aCtx.getImageData(0, 0, w, h).data;
                    let unlockedPixels = 0;
                    const totalPixels = w * h;
                    const sampleStep = 4; // sample every 4th pixel for fast telemetry
                    let sampledTotal = 0;
                    for (let i = 3; i < alphaData.length; i += 4 * sampleStep) {
                        sampledTotal++;
                        if (alphaData[i] > 28) {
                            unlockedPixels++;
                        }
                    }
                    const lockedPixelsPct =
                        sampledTotal > 0
                            ? Math.max(0, Math.min(100, Math.round(((sampledTotal - unlockedPixels) / sampledTotal) * 1000) / 10))
                            : 100;

                    if (landmarks) {
                        landmarks.forEach((lm, idx) => {
                            const lx = Math.max(0, Math.min(w - 1, Math.round(lm.x * w)));
                            const ly = Math.max(0, Math.min(h - 1, Math.round(lm.y * h)));
                            const alphaVal = alphaData[(ly * w + lx) * 4 + 3];
                            if (alphaVal > 45) {
                                unlockedLandmarkIndices.add(idx);
                            }
                        });
                    }

                    const totalLandmarksCount = landmarks ? landmarks.length : 0;
                    const unlockedLandmarksCount = unlockedLandmarkIndices.size;
                    const lockedLandmarksCount = Math.max(0, totalLandmarksCount - unlockedLandmarksCount);

                    // 3. Render 478-Point Anatomical Biometric Mesh Overlay Canvas (transparent background)
                    const meshCanvas = document.createElement("canvas");
                    meshCanvas.width = w;
                    meshCanvas.height = h;
                    const mCtx = meshCanvas.getContext("2d");

                    if (mCtx && landmarks && landmarks.length > 0) {
                        const lineScale = Math.max(1, minDim / 680);

                        // A. Draw MediaPipe Tessellation (478-point triangular mesh) when in 'full_mesh' mode
                        const tessellation = (FaceLandmarker as any).FACE_LANDMARKS_TESSELATION as
                            | { start: number; end: number }[]
                            | undefined;

                        if (meshStyle === "full_mesh" && Array.isArray(tessellation) && tessellation.length > 0) {
                            // Locked identity triangles in subtle cyan
                            mCtx.beginPath();
                            mCtx.strokeStyle = "rgba(6, 182, 212, 0.24)";
                            mCtx.lineWidth = 0.85 * lineScale;
                            for (const conn of tessellation) {
                                const p1 = landmarks[conn.start];
                                const p2 = landmarks[conn.end];
                                if (!p1 || !p2) continue;
                                const isTargetEdge =
                                    unlockedLandmarkIndices.has(conn.start) &&
                                    unlockedLandmarkIndices.has(conn.end);
                                if (!isTargetEdge) {
                                    mCtx.moveTo(p1.x * w, p1.y * h);
                                    mCtx.lineTo(p2.x * w, p2.y * h);
                                }
                            }
                            mCtx.stroke();

                            // Unlocked target zone triangles in glowing emerald
                            mCtx.beginPath();
                            mCtx.strokeStyle = "rgba(16, 185, 129, 0.62)";
                            mCtx.lineWidth = 1.25 * lineScale;
                            for (const conn of tessellation) {
                                const p1 = landmarks[conn.start];
                                const p2 = landmarks[conn.end];
                                if (!p1 || !p2) continue;
                                if (
                                    unlockedLandmarkIndices.has(conn.start) &&
                                    unlockedLandmarkIndices.has(conn.end)
                                ) {
                                    mCtx.moveTo(p1.x * w, p1.y * h);
                                    mCtx.lineTo(p2.x * w, p2.y * h);
                                }
                            }
                            mCtx.stroke();
                        }

                        // B. Draw Canonical Structural Contours (Face Oval, Orbital Rings, Nasal Axis, Lips)
                        mCtx.beginPath();
                        mCtx.strokeStyle =
                            meshStyle === "full_mesh"
                                ? "rgba(34, 211, 238, 0.45)"
                                : "rgba(6, 182, 212, 0.55)";
                        mCtx.lineWidth = 1.2 * lineScale;
                        for (const ring of STRUCTURAL_WIREFRAME_LOOPS) {
                            ring.forEach((idx, i) => {
                                const pt = landmarks![idx];
                                if (!pt) return;
                                if (i === 0) mCtx.moveTo(pt.x * w, pt.y * h);
                                else mCtx.lineTo(pt.x * w, pt.y * h);
                            });
                        }
                        mCtx.stroke();

                        // C. Highlight Active Selected Anatomical Zone Polygons with Precision Dashed/Glowing Emerald Boundaries
                        for (const zoneId of activeZoneIds) {
                            const def = ANATOMICAL_ZONE_POLYGONS[zoneId];
                            if (!def) continue;
                            const scale = (def.expandScale || 1.25) * expandScaleMultiplier;
                            const offsetY = (def.offsetYPct || 0) * h;
                            const extDown = (def.extendDownPct || 0) * h;
                            const extUp = (def.extendUpPct || 0) * h;

                            for (const loop of def.loops) {
                                const pts = loop
                                    .map((idx) => landmarks![idx])
                                    .filter(Boolean)
                                    .map((pt) => ({ x: pt.x * w, y: pt.y * h }));
                                if (pts.length < 3) continue;

                                const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
                                const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;

                                mCtx.save();
                                mCtx.beginPath();
                                pts.forEach((pt, i) => {
                                    let px = cx + (pt.x - cx) * scale;
                                    let py = cy + (pt.y - cy) * scale + offsetY;
                                    if (extDown > 0 && pt.y >= cy) py += extDown;
                                    if (extUp > 0 && pt.y <= cy) py -= extUp;
                                    if (i === 0) mCtx.moveTo(px, py);
                                    else mCtx.lineTo(px, py);
                                });
                                mCtx.closePath();
                                mCtx.fillStyle = "rgba(16, 185, 129, 0.14)";
                                mCtx.fill();
                                mCtx.strokeStyle = "#10b981";
                                mCtx.lineWidth = 1.8 * lineScale;
                                mCtx.setLineDash([5 * lineScale, 3 * lineScale]);
                                mCtx.stroke();
                                mCtx.restore();
                            }
                        }

                        // D. Draw all 478 Anatomical Landmark Nodes (Color-coded: Cyan = Locked Identity, Emerald = Unlocked Target)
                        const lockedDotRadius = Math.max(1.35, 1.85 * lineScale);
                        const unlockedDotRadius = Math.max(2.2, 2.9 * lineScale);

                        // Locked nodes (Cyan)
                        mCtx.fillStyle = "#06b6d4";
                        mCtx.beginPath();
                        for (let i = 0; i < landmarks.length; i++) {
                            if (unlockedLandmarkIndices.has(i)) continue;
                            const lm = landmarks[i];
                            const x = lm.x * w;
                            const y = lm.y * h;
                            mCtx.moveTo(x + lockedDotRadius, y);
                            mCtx.arc(x, y, lockedDotRadius, 0, Math.PI * 2);
                        }
                        mCtx.fill();

                        // Unlocked active nodes (Glowing Emerald with white core)
                        mCtx.save();
                        mCtx.fillStyle = "#10b981";
                        mCtx.shadowColor = "#10b981";
                        mCtx.shadowBlur = 6 * lineScale;
                        mCtx.beginPath();
                        for (const idx of unlockedLandmarkIndices) {
                            const lm = landmarks[idx];
                            if (!lm) continue;
                            const x = lm.x * w;
                            const y = lm.y * h;
                            mCtx.moveTo(x + unlockedDotRadius, y);
                            mCtx.arc(x, y, unlockedDotRadius, 0, Math.PI * 2);
                        }
                        mCtx.fill();
                        mCtx.restore();

                        mCtx.fillStyle = "#ffffff";
                        mCtx.beginPath();
                        for (const idx of unlockedLandmarkIndices) {
                            const lm = landmarks[idx];
                            if (!lm) continue;
                            const x = lm.x * w;
                            const y = lm.y * h;
                            mCtx.moveTo(x + unlockedDotRadius * 0.45, y);
                            mCtx.arc(x, y, unlockedDotRadius * 0.45, 0, Math.PI * 2);
                        }
                        mCtx.fill();

                        // E. Draw Precision Biometric Index Callouts on Key Facial Landmarks
                        const keyCallouts: { idx: number; code: string }[] = [
                            { idx: 10, code: "LM#10 TRICHION" },
                            { idx: 168, code: "LM#168 GLABELLA" },
                            { idx: 33, code: "LM#33 R-CANTHUS [LOCKED]" },
                            { idx: 263, code: "LM#263 L-CANTHUS [LOCKED]" },
                            { idx: 4, code: "LM#04 NASAL TIP" },
                            { idx: 234, code: "LM#234 R-ZYGOMA" },
                            { idx: 454, code: "LM#454 L-ZYGOMA" },
                            { idx: 0, code: "LM#00 CUPID BOW" },
                            { idx: 172, code: "LM#172 R-GONION" },
                            { idx: 397, code: "LM#397 L-GONION" },
                            { idx: 152, code: "LM#152 POGONION" }
                        ];

                        const fontSize = Math.max(9, Math.round(10.5 * lineScale));
                        mCtx.font = `bold ${fontSize}px monospace`;
                        for (const item of keyCallouts) {
                            const lm = landmarks[item.idx];
                            if (!lm) continue;
                            const isUnlocked = unlockedLandmarkIndices.has(item.idx);
                            const x = lm.x * w;
                            const y = lm.y * h;
                            const textMetrics = mCtx.measureText(item.code);
                            const padX = 4 * lineScale;
                            const boxW = textMetrics.width + padX * 2;
                            const boxH = fontSize + 5 * lineScale;
                            const bx = Math.max(4, Math.min(w - boxW - 4, x + 6 * lineScale));
                            const by = Math.max(4, Math.min(h - boxH - 4, y - boxH / 2));

                            mCtx.fillStyle = "rgba(7, 11, 20, 0.82)";
                            mCtx.fillRect(bx, by, boxW, boxH);
                            mCtx.strokeStyle = isUnlocked
                                ? "rgba(16, 185, 129, 0.85)"
                                : "rgba(6, 182, 212, 0.65)";
                            mCtx.lineWidth = 1;
                            mCtx.strokeRect(bx, by, boxW, boxH);

                            mCtx.fillStyle = isUnlocked ? "#34d399" : "#67e8f9";
                            mCtx.fillText(item.code, bx + padX, by + fontSize);
                        }
                    }

                    // 4. Visual Preview Overlay Canvas (shows dark locked region + emerald unlocked region + 478 mesh)
                    const previewCanvas = document.createElement("canvas");
                    previewCanvas.width = w;
                    previewCanvas.height = h;
                    const pCtx = previewCanvas.getContext("2d");
                    if (!pCtx) return resolve(null);

                    // Fill with dark slate tint representing 100% LOCKED pixels
                    pCtx.fillStyle = "rgba(9, 14, 26, 0.64)";
                    pCtx.fillRect(0, 0, w, h);

                    // Cut out the active unlocked zone
                    pCtx.globalCompositeOperation = "destination-out";
                    pCtx.drawImage(alphaCanvas, 0, 0);

                    // Draw emerald highlight tint on the active unlocked region
                    pCtx.globalCompositeOperation = "source-over";
                    pCtx.save();
                    pCtx.globalAlpha = 0.26;
                    const tintCanvas = document.createElement("canvas");
                    tintCanvas.width = w;
                    tintCanvas.height = h;
                    const tCtx = tintCanvas.getContext("2d");
                    if (tCtx) {
                        tCtx.drawImage(alphaCanvas, 0, 0);
                        tCtx.globalCompositeOperation = "source-in";
                        tCtx.fillStyle = "#10b981";
                        tCtx.fillRect(0, 0, w, h);
                        pCtx.drawImage(tintCanvas, 0, 0);
                    }
                    pCtx.restore();

                    // Composite the 478-point mesh wireframe onto the mask preview canvas as well
                    pCtx.drawImage(meshCanvas, 0, 0);

                    resolve({
                        maskAlphaDataUrl: alphaCanvas.toDataURL("image/png"),
                        maskPreviewDataUrl: previewCanvas.toDataURL("image/png"),
                        meshOverlayDataUrl: meshCanvas.toDataURL("image/png"),
                        landmarksDetected: Boolean(landmarks),
                        totalLandmarksCount,
                        unlockedLandmarksCount,
                        lockedLandmarksCount,
                        lockedPixelsPct
                    });
                } catch (_err) {
                    resolve(null);
                }
            }, 30);
        };
        img.onerror = () => resolve(null);
        img.src = imageBase64;
    });
};

/**
 * Pixel-locks 100% of the original image outside the feathered anatomical mask,
 * optionally harmonizing local skin luminance/chrominance across the boundary,
 * and seamlessly compositing only the targeted AI-simulated regions onto the source photo.
 */
export const compositeRegionLockedImage = async (
    originalImageBase64: string,
    aiEditedImageBase64: string,
    maskAlphaDataUrl: string,
    harmonizeBoundaryColor: boolean = true,
    preserveBrightening: boolean = false
): Promise<string> => {
    const loadImg = (src: string): Promise<HTMLImageElement> =>
        new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => resolve(img);
            img.onerror = (e) => reject(e);
            img.src = src;
        });

    try {
        const [origImg, aiImg, maskImg] = await Promise.all([
            loadImg(originalImageBase64),
            loadImg(aiEditedImageBase64),
            loadImg(maskAlphaDataUrl)
        ]);

        const w = origImg.width;
        const h = origImg.height;

        // 1. Prepare AI layer scaled to exact original dimensions
        const aiLayerCanvas = document.createElement("canvas");
        aiLayerCanvas.width = w;
        aiLayerCanvas.height = h;
        const aiCtx = aiLayerCanvas.getContext("2d");
        if (!aiCtx) return aiEditedImageBase64;

        aiCtx.drawImage(aiImg, 0, 0, w, h);

        // Optional Local Boundary Color & Luminance Harmonization so there is zero visible seam
        // When preserveBrightening is true (under-eye dark circles / melasma / brightening),
        // never apply negative darkening shifts that would undo intentional under-eye brightening.
        if (harmonizeBoundaryColor) {
            try {
                const origTempCanvas = document.createElement("canvas");
                origTempCanvas.width = w;
                origTempCanvas.height = h;
                const oTempCtx = origTempCanvas.getContext("2d");

                const maskTempCanvas = document.createElement("canvas");
                maskTempCanvas.width = w;
                maskTempCanvas.height = h;
                const mTempCtx = maskTempCanvas.getContext("2d");

                if (oTempCtx && mTempCtx) {
                    oTempCtx.drawImage(origImg, 0, 0, w, h);
                    mTempCtx.drawImage(maskImg, 0, 0, w, h);

                    const origData = oTempCtx.getImageData(0, 0, w, h).data;
                    const maskData = mTempCtx.getImageData(0, 0, w, h).data;
                    const aiImageData = aiCtx.getImageData(0, 0, w, h);
                    const aiData = aiImageData.data;

                    let sumOrigR = 0, sumOrigG = 0, sumOrigB = 0;
                    let sumAiR = 0, sumAiG = 0, sumAiB = 0;
                    let count = 0;

                    for (let i = 0; i < maskData.length; i += 16) {
                        const alpha = maskData[i + 3];
                        if (alpha >= 20 && alpha <= 185) {
                            sumOrigR += origData[i];
                            sumOrigG += origData[i + 1];
                            sumOrigB += origData[i + 2];
                            sumAiR += aiData[i];
                            sumAiG += aiData[i + 1];
                            sumAiB += aiData[i + 2];
                            count++;
                        }
                    }

                    if (count > 25) {
                        const clampDelta = (v: number) => Math.max(-16, Math.min(16, Math.round(v * 0.65)));
                        let dR = clampDelta(sumOrigR / count - sumAiR / count);
                        let dG = clampDelta(sumOrigG / count - sumAiG / count);
                        let dB = clampDelta(sumOrigB / count - sumAiB / count);

                        if (preserveBrightening) {
                            // Only correct subtle chromatic cast (max ±6), never drag brighter under-eye/skin pixels darker
                            const avgLumaShift = (dR + dG + dB) / 3;
                            if (avgLumaShift < 0) {
                                dR = Math.max(-4, Math.min(6, Math.round(dR - avgLumaShift)));
                                dG = Math.max(-4, Math.min(6, Math.round(dG - avgLumaShift)));
                                dB = Math.max(-4, Math.min(6, Math.round(dB - avgLumaShift)));
                            }
                        }

                        if (Math.abs(dR) > 1 || Math.abs(dG) > 1 || Math.abs(dB) > 1) {
                            for (let i = 0; i < aiData.length; i += 4) {
                                if (maskData[i + 3] > 5) {
                                    aiData[i] = Math.max(0, Math.min(255, aiData[i] + dR));
                                    aiData[i + 1] = Math.max(0, Math.min(255, aiData[i + 1] + dG));
                                    aiData[i + 2] = Math.max(0, Math.min(255, aiData[i + 2] + dB));
                                }
                            }
                            aiCtx.putImageData(aiImageData, 0, 0);
                        }
                    }
                }
            } catch (_e) {
                // Ignore harmonization error and proceed with direct alpha lock
            }
        }

        // Apply feathered anatomical mask to the AI layer
        aiCtx.globalCompositeOperation = "destination-in";
        aiCtx.drawImage(maskImg, 0, 0, w, h);

        // 2. Draw original image at 100% pixel fidelity and composite masked AI layer on top
        const outCanvas = document.createElement("canvas");
        outCanvas.width = w;
        outCanvas.height = h;
        const outCtx = outCanvas.getContext("2d");
        if (!outCtx) return aiEditedImageBase64;

        outCtx.drawImage(origImg, 0, 0, w, h);
        outCtx.globalCompositeOperation = "source-over";
        outCtx.drawImage(aiLayerCanvas, 0, 0, w, h);

        return outCanvas.toDataURL("image/jpeg", 0.95);
    } catch (_err) {
        return aiEditedImageBase64;
    }
};

export interface SmartLaserNodePosition {
    x: number;
    y: number;
    twinX?: number;
    twinY?: number;
}

export type SmartLaserNodeMap = Record<string, SmartLaserNodePosition>;

/**
 * Runs MediaPipe 478-landmark detection on an image URL or Base64 string and
 * projects the exact anatomical target coordinates into the SVG <image> viewport
 * (using W3C xMidYMid slice math) so laser nodes lock onto real facial features
 * with zero geometric distortion.
 */
export const detectAnatomicalLaserNodes = async (
    imageSrc: string,
    viewport = { x: 66, y: 14, width: 208, height: 372 }
): Promise<SmartLaserNodeMap | null> => {
    const model = await initFaceLandmarker();
    if (!model) return null;

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            setTimeout(() => {
                try {
                    const result = model.detect(img);
                    if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
                        resolve(null);
                        return;
                    }

                    const lm = result.faceLandmarks[0];
                    const natW = img.naturalWidth || img.width;
                    const natH = img.naturalHeight || img.height;
                    if (!natW || !natH) {
                        resolve(null);
                        return;
                    }

                    // Exact SVG preserveAspectRatio="xMidYMid slice" projection
                    const scale = Math.max(viewport.width / natW, viewport.height / natH);
                    const drawW = natW * scale;
                    const drawH = natH * scale;
                    const drawX = viewport.x + (viewport.width - drawW) / 2;
                    const drawY = viewport.y + (viewport.height - drawH) / 2;

                    const clampX = (v: number) =>
                        Math.max(viewport.x + 14, Math.min(viewport.x + viewport.width - 14, Math.round(v * 10) / 10));
                    const clampY = (v: number) =>
                        Math.max(viewport.y + 16, Math.min(viewport.y + viewport.height - 16, Math.round(v * 10) / 10));

                    const pt = (idx: number) => ({
                        x: clampX(drawX + lm[idx].x * drawW),
                        y: clampY(drawY + lm[idx].y * drawH)
                    });

                    const mid = (idxA: number, idxB: number, weightA = 0.5) => {
                        const weightB = 1 - weightA;
                        return {
                            x: clampX(drawX + (lm[idxA].x * weightA + lm[idxB].x * weightB) * drawW),
                            y: clampY(drawY + (lm[idxA].y * weightA + lm[idxB].y * weightB) * drawH)
                        };
                    };

                    // 1. Forehead (Frontales center between trichion #10 and mid-forehead #151)
                    const foreheadPt = mid(10, 151, 0.42);
                    // 2. Glabella 11 lines (#9 / #168 procerus & corrugator center)
                    const glabellaPt = mid(9, 168, 0.55);
                    // 3. Tear trough (infraorbital hollow: right #119, left #348)
                    const tearRight = mid(119, 118, 0.6);
                    const tearLeft = mid(348, 347, 0.6);
                    // 4. Nose bridge & tip (#195 dorsum / #4 nasal tip)
                    const nosePt = mid(195, 4, 0.45);
                    // 5. Cheeks / Malar prominence (right #116/#123, left #345/#352)
                    const cheekRight = mid(116, 187, 0.55);
                    const cheekLeft = mid(345, 411, 0.55);
                    // 6. Nasolabial folds (right #205/#206, left #425/#426)
                    const nasoLeft = mid(425, 426, 0.5);
                    const nasoRight = mid(205, 206, 0.5);
                    // 7. Lips (Cupid's bow #0 & lower vermilion #17 center)
                    const lipsPt = mid(0, 14, 0.52);
                    // 8. Jawline / Texas contour (Gonion angle: left #397/#365, right #172/#136)
                    const jawLeft = mid(397, 365, 0.55);
                    const jawRight = mid(172, 136, 0.55);
                    // 9. Chin projection (Pogonion #199 / Menton #152)
                    const chinPt = mid(199, 152, 0.6);
                    // 10. Double chin / Submental lipolysis (directly beneath Menton #152)
                    const menton = pt(152);
                    const faceHeightSvg = Math.abs(menton.y - foreheadPt.y);
                    const submentalY = clampY(menton.y + Math.max(14, faceHeightSvg * 0.13));

                    // Additional beauty & medical nodes (eyebrows, eyes/eyelids, irises/lenses)
                    const browRight = mid(52, 65, 0.55);
                    const browLeft = mid(282, 295, 0.55);
                    const eyeRight = mid(159, 27, 0.55);
                    const eyeLeft = mid(386, 257, 0.55);
                    const irisRight = lm[468] ? pt(468) : mid(159, 145, 0.5);
                    const irisLeft = lm[473] ? pt(473) : mid(386, 374, 0.5);

                    resolve({
                        forehead: { x: foreheadPt.x, y: foreheadPt.y },
                        glabella: { x: glabellaPt.x, y: glabellaPt.y },
                        eyebrows: {
                            x: browLeft.x,
                            y: browLeft.y,
                            twinX: browRight.x,
                            twinY: browRight.y
                        },
                        eyes: {
                            x: eyeRight.x,
                            y: eyeRight.y,
                            twinX: eyeLeft.x,
                            twinY: eyeLeft.y
                        },
                        lenses: {
                            x: irisRight.x,
                            y: irisRight.y,
                            twinX: irisLeft.x,
                            twinY: irisLeft.y
                        },
                        tear_trough: {
                            x: tearRight.x,
                            y: tearRight.y,
                            twinX: tearLeft.x,
                            twinY: tearLeft.y
                        },
                        nose: { x: nosePt.x, y: nosePt.y },
                        cheeks: {
                            x: cheekRight.x,
                            y: cheekRight.y,
                            twinX: cheekLeft.x,
                            twinY: cheekLeft.y
                        },
                        nasolabial: {
                            x: nasoLeft.x,
                            y: nasoLeft.y,
                            twinX: nasoRight.x,
                            twinY: nasoRight.y
                        },
                        lips: { x: lipsPt.x, y: lipsPt.y },
                        jawline: {
                            x: jawLeft.x,
                            y: jawLeft.y,
                            twinX: jawRight.x,
                            twinY: jawRight.y
                        },
                        chin: { x: chinPt.x, y: chinPt.y },
                        double_chin_lipo: { x: menton.x, y: submentalY }
                    });
                } catch (_err) {
                    resolve(null);
                }
            }, 40);
        };
        img.onerror = () => resolve(null);
        img.src = imageSrc;
    });
};

export interface UniversalPixelLockOptions {
    mode: 'makeup' | 'lenses' | 'hair' | 'medical_zone' | 'general';
    makeupToggles?: { eyes: boolean; lips: boolean; foundation: boolean };
    medicalAreaText?: string;
}

/**
 * Universal 478-Point Silent Pixel-Lock Engine:
 * Automatically locks unmodified facial organs, hair, clothing, and background
 * at 100% pixel fidelity across TryOn, BrideFlow, MedicalAesthetics, and AutoMakeover.
 */
export const applyUniversalPixelLock = async (
    originalImageBase64: string,
    aiEditedImageBase64: string,
    options: UniversalPixelLockOptions
): Promise<string> => {
    try {
        // 1. Medical Zone Lock (maps MedicalAesthetics area text to anatomical 478-point zone mask)
        if (options.mode === 'medical_zone') {
            const rawArea = (options.medicalAreaText || '').toLowerCase();
            const mappedZones: string[] = [];

            if (rawArea.includes('lip')) mappedZones.push('lips');
            if (rawArea.includes('cheek') || rawArea.includes('midface') || rawArea.includes('malar'))
                mappedZones.push('cheeks');
            if (rawArea.includes('jaw') || rawArea.includes('jowl')) mappedZones.push('jawline');
            if (rawArea.includes('chin')) mappedZones.push('chin');
            if (rawArea.includes('under-eye') || rawArea.includes('tear') || rawArea.includes('eye'))
                mappedZones.push('tear_trough');
            if (rawArea.includes('nasolabial') || rawArea.includes('smile') || rawArea.includes('marionette'))
                mappedZones.push('nasolabial');
            if (rawArea.includes('forehead') || rawArea.includes('upper face') || rawArea.includes('rhytid'))
                mappedZones.push('forehead', 'glabella');
            if (rawArea.includes('brow')) mappedZones.push('fox_eye_threads', 'forehead');
            if (rawArea.includes('nose')) mappedZones.push('nose');

            const finalZones =
                mappedZones.length > 0
                    ? Array.from(new Set(mappedZones))
                    : ['lips', 'cheeks', 'jawline', 'chin', 'tear_trough', 'forehead', 'glabella'];

            const maskBundle = await generateAnatomicalZoneMask({
                imageBase64: originalImageBase64,
                activeZoneIds: finalZones,
                featherMultiplier: 1.05,
                expandScaleMultiplier: 1.08,
                strictOrganCutout: true
            });

            if (maskBundle?.maskAlphaDataUrl) {
                return await compositeRegionLockedImage(
                    originalImageBase64,
                    aiEditedImageBase64,
                    maskBundle.maskAlphaDataUrl,
                    true
                );
            }
            return aiEditedImageBase64;
        }

        const model = await initFaceLandmarker();
        if (!model) return aiEditedImageBase64;

        const alphaMaskDataUrl = await new Promise<string | null>((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
                setTimeout(() => {
                    try {
                        const result = model.detect(img);
                        if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
                            resolve(null);
                            return;
                        }

                        const lm = result.faceLandmarks[0];
                        const w = img.naturalWidth || img.width;
                        const h = img.naturalHeight || img.height;
                        const minDim = Math.min(w, h);

                        const canvas = document.createElement("canvas");
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext("2d");
                        if (!ctx) {
                            resolve(null);
                            return;
                        }

                        const fillPoly = (indices: number[], blurPx: number, dilatePx = 0) => {
                            const validPts = indices
                                .filter((idx) => lm[idx] !== undefined)
                                .map((idx) => ({ x: lm[idx].x * w, y: lm[idx].y * h }));
                            if (validPts.length < 3) return;

                            let cx = 0;
                            let cy = 0;
                            for (const p of validPts) {
                                cx += p.x;
                                cy += p.y;
                            }
                            cx /= validPts.length;
                            cy /= validPts.length;

                            ctx.save();
                            ctx.filter = `blur(${Math.max(1, Math.round(blurPx))}px)`;
                            ctx.fillStyle = "rgba(255,255,255,1)";
                            ctx.beginPath();
                            validPts.forEach((p, idx) => {
                                const dx = p.x - cx;
                                const dy = p.y - cy;
                                const dist = Math.hypot(dx, dy) || 1;
                                const px = p.x + (dx / dist) * dilatePx;
                                const py = p.y + (dy / dist) * dilatePx;
                                if (idx === 0) ctx.moveTo(px, py);
                                else ctx.lineTo(px, py);
                            });
                            ctx.closePath();
                            ctx.fill();
                            ctx.restore();
                        };

                        const FACE_OVAL = [
                            10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
                            379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93,
                            234, 127, 162, 21, 54, 103, 67, 109
                        ];
                        const LIPS_OUTER = [
                            61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267,
                            0, 37, 39, 40, 185
                        ];
                        const LEFT_EYE_MAKEUP = [
                            226, 247, 30, 29, 27, 28, 56, 190, 243, 112, 26, 22, 23, 24, 110, 25
                        ];
                        const RIGHT_EYE_MAKEUP = [
                            463, 414, 286, 258, 257, 259, 260, 467, 446, 255, 339, 254, 253, 252,
                            256, 341
                        ];
                        const LEFT_EYEBROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
                        const RIGHT_EYEBROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
                        const LEFT_IRIS = [469, 470, 471, 472];
                        const RIGHT_IRIS = [474, 475, 476, 477];

                        if (options.mode === 'lenses') {
                            // Iris-only precision lock (landmarks 468..477)
                            ctx.clearRect(0, 0, w, h);
                            fillPoly(LEFT_IRIS, minDim * 0.004, minDim * 0.004);
                            fillPoly(RIGHT_IRIS, minDim * 0.004, minDim * 0.004);
                            resolve(canvas.toDataURL("image/png"));
                            return;
                        }

                        if (options.mode === 'makeup') {
                            ctx.clearRect(0, 0, w, h);
                            const toggles = options.makeupToggles || {
                                eyes: true,
                                lips: true,
                                foundation: true
                            };

                            if (toggles.foundation) {
                                fillPoly(FACE_OVAL, minDim * 0.022, minDim * 0.008);
                                // Cut out unselected eyes or lips so they remain 100% locked
                                ctx.globalCompositeOperation = "destination-out";
                                if (!toggles.lips) {
                                    fillPoly(LIPS_OUTER, minDim * 0.008, minDim * 0.005);
                                }
                                if (!toggles.eyes) {
                                    fillPoly(LEFT_EYE_MAKEUP, minDim * 0.01, minDim * 0.008);
                                    fillPoly(RIGHT_EYE_MAKEUP, minDim * 0.01, minDim * 0.008);
                                }
                                // Always protect the inner irises during makeup transfer
                                fillPoly(LEFT_IRIS, minDim * 0.003, 0);
                                fillPoly(RIGHT_IRIS, minDim * 0.003, 0);
                                ctx.globalCompositeOperation = "source-over";
                            } else {
                                if (toggles.eyes) {
                                    fillPoly(LEFT_EYE_MAKEUP, minDim * 0.014, minDim * 0.014);
                                    fillPoly(RIGHT_EYE_MAKEUP, minDim * 0.014, minDim * 0.014);
                                    fillPoly(LEFT_EYEBROW, minDim * 0.01, minDim * 0.006);
                                    fillPoly(RIGHT_EYEBROW, minDim * 0.01, minDim * 0.006);
                                    // Protect inner irises
                                    ctx.globalCompositeOperation = "destination-out";
                                    fillPoly(LEFT_IRIS, minDim * 0.003, 0);
                                    fillPoly(RIGHT_IRIS, minDim * 0.003, 0);
                                    ctx.globalCompositeOperation = "source-over";
                                }
                                if (toggles.lips) {
                                    fillPoly(LIPS_OUTER, minDim * 0.01, minDim * 0.008);
                                }
                            }

                            resolve(canvas.toDataURL("image/png"));
                            return;
                        }

                        if (options.mode === 'hair') {
                            // Inverse inner-face identity shield: allow hair/outer frame while protecting eyes, nose, lips, and inner cheeks
                            ctx.fillStyle = "rgba(255,255,255,1)";
                            ctx.fillRect(0, 0, w, h);
                            ctx.globalCompositeOperation = "destination-out";
                            const INNER_FACE_SHIELD = [
                                70, 63, 105, 66, 107, 336, 296, 334, 293, 300, 383, 372, 345, 352,
                                376, 433, 416, 434, 430, 431, 262, 428, 199, 208, 32, 211, 210, 214,
                                192, 213, 147, 123, 116, 143, 156
                            ];
                            fillPoly(INNER_FACE_SHIELD, minDim * 0.025, -minDim * 0.008);
                            ctx.globalCompositeOperation = "source-over";
                            resolve(canvas.toDataURL("image/png"));
                            return;
                        }

                        resolve(null);
                    } catch (_e) {
                        resolve(null);
                    }
                }, 40);
            };
            img.onerror = () => resolve(null);
            img.src = originalImageBase64;
        });

        if (!alphaMaskDataUrl) return aiEditedImageBase64;

        return await compositeRegionLockedImage(
            originalImageBase64,
            aiEditedImageBase64,
            alphaMaskDataUrl,
            options.mode !== 'hair'
        );
    } catch (_err) {
        return aiEditedImageBase64;
    }
};

