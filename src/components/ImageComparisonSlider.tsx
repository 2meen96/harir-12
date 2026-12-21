import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Columns2,
  SlidersHorizontal,
  Eye,
  Download,
  History,
  Sparkles,
  Layers,
  RotateCcw,
  CalendarCheck2,
  MessageCircle,
  Bookmark,
  BookmarkCheck,
  Loader2,
  Wand2,
  Sliders,
  LayoutGrid,
  ZoomIn
} from 'lucide-react';
import { downloadResultImage } from '../utils/downloadImage';
import SpecialNotesField, { type SpecialNotesDomain } from './SpecialNotesField';
import AppointmentBookingModal, { type BookingContextPayload } from './AppointmentBookingModal';
import { auth, loginWithGoogle, saveLookToHistory } from '../services/firebase';
import { compressResultThumbnail } from '../utils/bookingWhatsApp';
import {
  DEFAULT_LIVE_BLEND_PCT,
  exportLiveBlendDataUrl,
  prepareLiveBlendSession,
  renderLiveBlendToCanvas,
  type LiveBlendSession,
  type LiveBlendZone
} from '../services/liveBlend';

export type { LiveBlendZone };

export interface ComparisonHistoryItem {
  image: string;
  label?: string;
}

interface Props {
  beforeImage?: string | null;
  afterImage?: string | null;
  previousImage?: string | null;
  referenceImage?: string | null;
  referenceLabel?: string;
  editHistory?: string[];
  onSelectHistoryImage?: (img: string, index: number) => void;
  isLoading?: boolean;
  loadingProgress?: number;
  loadingMessage?: string;
  defaultMode?: 'slider' | 'side-by-side' | 'after-only';
  beforeLabel?: string;
  afterLabel?: string;
  downloadFileName?: string;
  hideInternalHistoryStrip?: boolean;
  hideSaveButton?: boolean;
  liveBlendZones?: LiveBlendZone[];
  defaultLiveBlendPct?: number;
  disableLiveBlend?: boolean;
  enableMeshMorph?: boolean;
  enableDetailZoom?: boolean;
  liveBlendTitleAr?: string;
  liveBlendPresets?: { pct: number; label: string }[];
  bookingContext?: Omit<BookingContextPayload, 'resultImage' | 'downloadFileName'>;
  postGenerationRefinement?: {
    value: string;
    onChange: (next: string) => void;
    onSubmit: () => void;
    domain?: SpecialNotesDomain;
    isRefining?: boolean;
    submitLabel?: string;
  };
}

const getStrengthWordAr = (pct: number): string => {
  if (pct <= 0) return 'الأصل فقط';
  if (pct <= 45) return 'ناعم جداً';
  if (pct <= 80) return 'متوازن طبيعي';
  return 'واضح وكامل';
};

export default function ImageComparisonSlider({
  beforeImage,
  afterImage,
  previousImage,
  referenceImage,
  referenceLabel = 'صورة المرجع',
  editHistory = [],
  onSelectHistoryImage,
  isLoading,
  loadingProgress = 0,
  loadingMessage = 'جاري معالجة المحاكاة...',
  defaultMode = 'slider',
  beforeLabel = 'الصورة الأصلية',
  afterLabel = 'النتيجة النهائية',
  downloadFileName = 'simulation-result',
  hideInternalHistoryStrip = false,
  hideSaveButton = false,
  liveBlendZones = [],
  defaultLiveBlendPct = DEFAULT_LIVE_BLEND_PCT,
  disableLiveBlend = false,
  enableMeshMorph = false,
  enableDetailZoom = false,
  liveBlendTitleAr,
  liveBlendPresets,
  bookingContext,
  postGenerationRefinement
}: Props) {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [viewMode, setViewMode] = useState<'slider' | 'side-by-side' | 'after-only'>(
    beforeImage ? defaultMode : 'after-only'
  );
  const [compareSource, setCompareSource] = useState<'original' | 'previous' | 'reference'>('original');
  const [customCompareImage, setCustomCompareImage] = useState<{ img: string; label: string } | null>(null);
  const [isHoldingBefore, setIsHoldingBefore] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingSnapshotImage, setBookingSnapshotImage] = useState<string | null>(null);
  const [savingLook, setSavingLook] = useState(false);
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [saveFeedbackError, setSaveFeedbackError] = useState<string | null>(null);
  const [detailZoomLevel, setDetailZoomLevel] = useState<1 | 2 | 3>(1);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 45 });

  // Live Result Mixer state (opens at defaultLiveBlendPct when enabled)
  const [masterBlendPct, setMasterBlendPct] = useState<number>(defaultLiveBlendPct);
  const [zoneWeights, setZoneWeights] = useState<Record<string, number>>({});
  const [showTripleCompare, setShowTripleCompare] = useState(false);
  const [liveSessionReady, setLiveSessionReady] = useState(false);

  const liveSessionRef = useRef<LiveBlendSession | null>(null);
  const mainLiveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideLiveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const hasResult = Boolean(afterImage);

  // Deduplicated stable list of live blend zones
  const normalizedZones = useMemo(() => {
    const seen = new Set<string>();
    const list: LiveBlendZone[] = [];
    for (const z of liveBlendZones) {
      if (!z?.id || seen.has(z.id)) continue;
      seen.add(z.id);
      list.push(z);
    }
    return list;
  }, [liveBlendZones]);

  const zonesSignature = useMemo(
    () => normalizedZones.map((z) => `${z.id}:${z.maskZoneId}`).join('|'),
    [normalizedZones]
  );

  // Determine the effective "Before" image & label based on user's selected comparison source
  const resolvedPreviousImage =
    previousImage ||
    (editHistory.length >= 2 ? editHistory[editHistory.length - 2] : null);

  const hasDistinctPrevious = Boolean(
    resolvedPreviousImage &&
      resolvedPreviousImage !== beforeImage &&
      resolvedPreviousImage !== afterImage
  );

  const hasReference = Boolean(referenceImage);

  const activeBeforeImage = customCompareImage
    ? customCompareImage.img
    : compareSource === 'previous' && resolvedPreviousImage
    ? resolvedPreviousImage
    : compareSource === 'reference' && referenceImage
    ? referenceImage
    : beforeImage;

  const activeBeforeLabel = customCompareImage
    ? customCompareImage.label
    : compareSource === 'previous' && resolvedPreviousImage
    ? `التعديل السابق (#${Math.max(1, editHistory.length - 1)})`
    : compareSource === 'reference' && referenceImage
    ? referenceLabel
    : beforeLabel;

  const hasBefore = Boolean(
    activeBeforeImage && afterImage && activeBeforeImage !== afterImage
  );

  const isLiveBlendEnabled = Boolean(
    !disableLiveBlend && beforeImage && afterImage && beforeImage !== afterImage
  );

  const isMultiZoneMode = isLiveBlendEnabled && normalizedZones.length >= 2;

  // Reset sliders & zoom whenever a new generated result arrives or zones list changes
  useEffect(() => {
    setMasterBlendPct(defaultLiveBlendPct);
    const initial: Record<string, number> = {};
    for (const z of normalizedZones) {
      initial[z.id] = defaultLiveBlendPct;
    }
    setZoneWeights(initial);
    setShowTripleCompare(false);
    setDetailZoomLevel(1);
    setZoomOrigin({ x: 50, y: 45 });
  }, [afterImage, zonesSignature, defaultLiveBlendPct]);

  // Prepare live pixel + MediaPipe multi-zone (+ optional Hybrid Mesh Morph) session once per image pair
  useEffect(() => {
    liveSessionRef.current = null;
    setLiveSessionReady(false);

    if (!isLiveBlendEnabled || !beforeImage || !afterImage) return;

    let cancelled = false;
    prepareLiveBlendSession(beforeImage, afterImage, normalizedZones, {
      enableMeshMorph
    }).then((session) => {
      if (cancelled || !session) return;
      liveSessionRef.current = session;
      setLiveSessionReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [isLiveBlendEnabled, beforeImage, afterImage, zonesSignature, enableMeshMorph]);

  // Check if all zone weights are currently uniform (enables instant GPU CSS opacity fast-path when morph is off)
  const uniformWeightPct = useMemo<number | null>(() => {
    if (!isLiveBlendEnabled) return 100;
    if (!isMultiZoneMode) return masterBlendPct;
    const vals = normalizedZones.map((z) =>
      typeof zoneWeights[z.id] === 'number' ? zoneWeights[z.id] : masterBlendPct
    );
    if (vals.length === 0) return masterBlendPct;
    const first = vals[0];
    return vals.every((v) => v === first) ? first : null;
  }, [isLiveBlendEnabled, isMultiZoneMode, normalizedZones, zoneWeights, masterBlendPct]);

  const hasActiveMeshMorphNow = Boolean(
    enableMeshMorph &&
      liveSessionReady &&
      liveSessionRef.current?.hasActiveMeshMorph &&
      uniformWeightPct !== 0 &&
      uniformWeightPct !== 100
  );

  const useCanvasLiveOverlay = Boolean(
    liveSessionReady &&
      !isHoldingBefore &&
      ((isMultiZoneMode && uniformWeightPct === null) || hasActiveMeshMorphNow)
  );

  // Paint the 60fps per-zone blended canvas whenever any zone slider moves
  useEffect(() => {
    if (!useCanvasLiveOverlay || !liveSessionRef.current) return;
    let rafId = 0;
    rafId = window.requestAnimationFrame(() => {
      const session = liveSessionRef.current;
      if (!session) return;
      if (mainLiveCanvasRef.current) {
        renderLiveBlendToCanvas(session, mainLiveCanvasRef.current, zoneWeights, masterBlendPct);
      }
      if (sideLiveCanvasRef.current) {
        renderLiveBlendToCanvas(session, sideLiveCanvasRef.current, zoneWeights, masterBlendPct);
      }
    });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [useCanvasLiveOverlay, zoneWeights, masterBlendPct, viewMode, liveSessionReady]);

  const blendStateSignature = useMemo(() => {
    if (!afterImage) return '';
    if (!isLiveBlendEnabled) return afterImage;
    if (uniformWeightPct !== null) return `${afterImage}::u=${uniformWeightPct}`;
    const parts = normalizedZones.map((z) => `${z.id}=${zoneWeights[z.id] ?? masterBlendPct}`);
    return `${afterImage}::${parts.join(',')}`;
  }, [afterImage, isLiveBlendEnabled, uniformWeightPct, normalizedZones, zoneWeights, masterBlendPct]);

  const activeAfterLabel = useMemo(() => {
    const base =
      editHistory.length > 0
        ? `النتيجة النهائية (تعديل #${editHistory.length})`
        : afterLabel;
    if (!isLiveBlendEnabled) return base;
    if (uniformWeightPct !== null) {
      return `${base} · ${uniformWeightPct}%`;
    }
    return `${base} · معايرة مخصصة`;
  }, [editHistory.length, afterLabel, isLiveBlendEnabled, uniformWeightPct]);

  const setAllWeights = (pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    setMasterBlendPct(clamped);
    if (normalizedZones.length > 0) {
      const next: Record<string, number> = {};
      for (const z of normalizedZones) {
        next[z.id] = clamped;
      }
      setZoneWeights(next);
    }
  };

  const setSingleZoneWeight = (zoneId: string, pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    setZoneWeights((prev) => {
      const next = { ...prev, [zoneId]: clamped };
      const vals = normalizedZones.map((z) =>
        typeof next[z.id] === 'number' ? next[z.id] : masterBlendPct
      );
      if (vals.length > 0) {
        const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
        setMasterBlendPct(avg);
      }
      return next;
    });
  };

  // Export the exact calibrated image (full resolution) for Download / Save / WhatsApp Booking
  const getCalibratedResultImage = (): string | null => {
    if (!afterImage) return null;
    if (!isLiveBlendEnabled) return afterImage;
    if (uniformWeightPct === 100) return afterImage;
    if (uniformWeightPct === 0 && beforeImage) return beforeImage;

    const session = liveSessionRef.current;
    if (session) {
      return exportLiveBlendDataUrl(session, zoneWeights, masterBlendPct);
    }
    return afterImage;
  };

  const buildLiveMixSummaryAr = (): string => {
    if (!isLiveBlendEnabled) return '';
    if (isMultiZoneMode) {
      const details = normalizedZones
        .map((z) => `${z.labelAr}: ${zoneWeights[z.id] ?? masterBlendPct}%`)
        .join(' · ');
      return `المعايرة البصرية المختارة: ${details}`;
    }
    return `درجة الوضوح البصرية المختارة: ${masterBlendPct}% (${getStrengthWordAr(masterBlendPct)})`;
  };

  const handleDownload = (e: React.MouseEvent, targetImg?: string | null, suffix?: string) => {
    e.stopPropagation();
    const imgToSave = targetImg || getCalibratedResultImage();
    if (!imgToSave) return;
    downloadResultImage(
      imgToSave,
      suffix ? `${downloadFileName}-${suffix}` : downloadFileName
    );
  };

  const selectCompareMode = (mode: 'original' | 'previous' | 'reference') => {
    setCustomCompareImage(null);
    setCompareSource(mode);
    if (viewMode === 'after-only') {
      setViewMode('slider');
    }
  };

  const isCurrentLookSaved = Boolean(afterImage && savedSignature === blendStateSignature);

  const handleManualSaveLook = async () => {
    const exportedAfter = getCalibratedResultImage();
    if (!exportedAfter || savingLook || isCurrentLookSaved) return;
    setSaveFeedbackError(null);
    setSavingLook(true);
    try {
      if (!auth.currentUser) {
        await loginWithGoogle();
      }
      const [compressedBefore, compressedAfter] = await Promise.all([
        compressResultThumbnail(beforeImage || null),
        compressResultThumbnail(exportedAfter)
      ]);
      if (!compressedAfter) {
        throw new Error('تعذر تجهيز الصورة للحفظ.');
      }
      const mixSummary = buildLiveMixSummaryAr();
      const baseSummary = bookingContext?.consultationSummary || '';
      await saveLookToHistory({
        serviceType: bookingContext?.serviceType || 'aesthetic-simulation',
        serviceTitleAr: bookingContext?.serviceTitleAr || 'محاكاة تجميلية',
        consultationSummary: [baseSummary, mixSummary].filter(Boolean).join('\n'),
        beforeThumb: compressedBefore,
        resultThumb: compressedAfter
      });
      setSavedSignature(blendStateSignature);
    } catch (err) {
      console.error('Manual save look error:', err);
      setSaveFeedbackError('تعذر حفظ النتيجة في السجل حالياً، يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingLook(false);
    }
  };

  const handleOpenBooking = () => {
    const exported = getCalibratedResultImage();
    setBookingSnapshotImage(exported || afterImage || null);
    setBookingModalOpen(true);
  };

  const isDefaultCalibration =
    uniformWeightPct === defaultLiveBlendPct;

  // Reusable Live After Visual Stack (GPU 60fps for uniform blend, <canvas> for multi-zone blend)
  const renderLiveAfterSurface = (
    imgClassName: string,
    canvasRef: React.RefObject<HTMLCanvasElement | null>
  ) => {
    if (isHoldingBefore && activeBeforeImage) {
      return (
        <img
          src={activeBeforeImage}
          alt="الصورة الأصلية"
          className={imgClassName}
          referrerPolicy="no-referrer"
        />
      );
    }

    if (!isLiveBlendEnabled || !beforeImage || !afterImage) {
      return (
        <img
          src={(afterImage || activeBeforeImage) || ''}
          alt="النتيجة النهائية للمحاكاة"
          className={imgClassName}
          referrerPolicy="no-referrer"
        />
      );
    }

    const gpuOpacity = uniformWeightPct !== null ? Math.max(0, Math.min(1, uniformWeightPct / 100)) : 1;

    return (
      <div className="relative w-full flex items-center justify-center">
        {/* Base Original Image defines natural dimensions cleanly */}
        <img
          src={beforeImage}
          alt="الصورة الأصلية"
          className={imgClassName}
          referrerPolicy="no-referrer"
        />
        {/* Uniform GPU Opacity Layer */}
        {!useCanvasLiveOverlay && (
          <img
            src={afterImage}
            alt="النتيجة النهائية للمحاكاة"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            style={{ opacity: gpuOpacity }}
            referrerPolicy="no-referrer"
          />
        )}
        {/* Multi-Zone Real-Time Composited Canvas Layer */}
        {useCanvasLiveOverlay && (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
        )}
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col items-center select-none">
      {/* Top Toolbar: View Mode Switcher & Direct Download Button */}
      {hasResult && !isLoading && (
        <div className="mb-3 flex flex-col items-center gap-2 w-full">
          <div
            className="flex flex-wrap items-center justify-center gap-1.5 bg-brand-surface border border-brand-ink/25 rounded-full p-1 shadow-md print:hidden"
            dir="rtl"
          >
            {hasBefore && (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode('slider')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'slider'
                      ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                      : 'text-brand-ink/80 hover:text-brand-ink'
                  }`}
                >
                  <SlidersHorizontal size={12} />
                  <span>مقارنة تفاعلية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('side-by-side')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'side-by-side'
                      ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                      : 'text-brand-ink/80 hover:text-brand-ink'
                  }`}
                >
                  <Columns2 size={12} />
                  <span>جنباً إلى جنب</span>
                </button>
                <button
                  type="button"
                  onMouseDown={() => setIsHoldingBefore(true)}
                  onMouseUp={() => setIsHoldingBefore(false)}
                  onMouseLeave={() => setIsHoldingBefore(false)}
                  onTouchStart={() => setIsHoldingBefore(true)}
                  onTouchEnd={() => setIsHoldingBefore(false)}
                  onClick={() => setViewMode('after-only')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'after-only'
                      ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                      : 'text-brand-ink/80 hover:text-brand-ink'
                  }`}
                  title="اضغط مطولاً لرؤية الأصل"
                >
                  <Eye size={12} />
                  <span>النتيجة فقط</span>
                </button>
                <div className="w-[1px] h-4 bg-brand-ink/20 mx-0.5" />
              </>
            )}

            {enableDetailZoom && (
              <>
                <div className="w-[1px] h-4 bg-brand-ink/20 mx-0.5" />
                <button
                  type="button"
                  onClick={() =>
                    setDetailZoomLevel((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1))
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    detailZoomLevel > 1
                      ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                      : 'text-brand-ink/85 hover:text-brand-ink'
                  }`}
                  title="تكبير التفاصيل الدقيقة (الأظافر أو العيون)"
                >
                  <ZoomIn size={12} />
                  <span>{detailZoomLevel === 1 ? 'تكبير التفاصيل' : `تكبير ${detailZoomLevel}x`}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={(e) => handleDownload(e)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border border-brand-ink/40 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0"
              title="تحميل صورة النتيجة بالمعايرة الحالية"
            >
              <Download size={12} />
              <span>تحميل الصورة</span>
            </button>
          </div>

          {/* Quick Comparison Target Selector (Original vs Previous Edit vs Reference) */}
          {(hasDistinctPrevious || hasReference || customCompareImage) && (
            <div
              dir="rtl"
              className="flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-elevated border border-brand-ink/20 text-[10px] print:hidden"
            >
              <span className="text-brand-ink/80 font-bold ml-1">
                مقارنة النتيجة النهائية مع:
              </span>
              {beforeImage && (
                <button
                  type="button"
                  onClick={() => selectCompareMode('original')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer border ${
                    !customCompareImage && compareSource === 'original'
                      ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-sm'
                      : 'bg-brand-surface text-brand-ink/85 hover:text-brand-ink border-brand-ink/25'
                  }`}
                >
                  الصورة الأصلية الأولى
                </button>
              )}
              {hasDistinctPrevious && (
                <button
                  type="button"
                  onClick={() => selectCompareMode('previous')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                    !customCompareImage && compareSource === 'previous'
                      ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-sm'
                      : 'bg-brand-surface text-brand-ink hover:bg-brand-accent/40 border-brand-ink/30'
                  }`}
                >
                  <History size={11} />
                  <span>التعديل السابق (#{Math.max(1, editHistory.length - 1)})</span>
                </button>
              )}
              {hasReference && (
                <button
                  type="button"
                  onClick={() => selectCompareMode('reference')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                    !customCompareImage && compareSource === 'reference'
                      ? 'bg-brand-ink text-brand-on-ink border-brand-ink shadow-sm'
                      : 'bg-brand-surface text-brand-ink hover:bg-brand-ink/15 border-brand-ink/30'
                  }`}
                >
                  <Sparkles size={11} />
                  <span>صورة المرجع</span>
                </button>
              )}
              {customCompareImage && (
                <span className="px-2.5 py-1 rounded-lg bg-brand-accent text-brand-on-accent border border-brand-ink font-bold">
                  {customCompareImage.label}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Side-by-Side View */}
      {hasBefore && viewMode === 'side-by-side' ? (
        <div className="w-full max-w-[720px] mx-auto grid grid-cols-2 gap-3 bg-brand-surface p-3 rounded-xl border border-brand-ink/25 shadow-2xl">
          <div className="relative overflow-hidden rounded-lg border border-brand-ink/30 bg-brand-ink flex items-center justify-center">
            <img
              src={activeBeforeImage!}
              alt="Before comparison"
              className="block w-full max-h-[54vh] h-auto object-contain pointer-events-none"
              referrerPolicy="no-referrer"
            />
            <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-brand-ink/90 backdrop-blur-md text-brand-on-ink text-[10px] font-bold tracking-wider border border-brand-on-ink/30">
              {activeBeforeLabel}
            </span>
          </div>
          <div className="relative overflow-hidden rounded-lg border-2 border-brand-accent bg-brand-ink flex items-center justify-center">
            {renderLiveAfterSurface(
              'block w-full max-h-[54vh] h-auto object-contain pointer-events-none',
              sideLiveCanvasRef
            )}
            <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-brand-accent text-brand-on-accent text-[10px] font-bold tracking-wider border border-brand-ink/40 shadow">
              {activeAfterLabel}
            </span>
            {!isLoading && (
              <button
                type="button"
                onClick={(e) => handleDownload(e)}
                className="absolute bottom-2.5 left-2.5 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 backdrop-blur-md text-[11px] font-bold shadow-lg transition-all cursor-pointer print:hidden"
                title="تحميل صورة النتيجة"
              >
                <Download size={13} />
                <span>تحميل الصورة</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Interactive Split Slider or After-Only View */
        <div
          dir="ltr"
          onPointerMove={(e) => {
            if (!enableDetailZoom || detailZoomLevel === 1) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
            const ny = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
            setZoomOrigin({ x: nx, y: ny });
          }}
          className="relative w-full max-w-[360px] mx-auto overflow-hidden rounded-xl select-none border border-brand-ink/30 shadow-2xl flex items-center justify-center bg-brand-canvas transition-all duration-300"
        >
          {/* Zoomable Media Stage */}
          <div
            className="relative w-full flex items-center justify-center transition-transform duration-200 ease-out"
            style={
              enableDetailZoom && detailZoomLevel > 1
                ? {
                    transform: `scale(${detailZoomLevel})`,
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`
                  }
                : undefined
            }
          >
            {/* Base Live After Image */}
            {renderLiveAfterSurface(
              'block w-full max-h-[58vh] h-auto object-contain pointer-events-none',
              mainLiveCanvasRef
            )}

            {/* Before Image Clipped Layer in Slider Mode */}
            {hasBefore && viewMode === 'slider' && !isLoading && (
              <div
                className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center"
                style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
              >
                <img
                  src={activeBeforeImage!}
                  alt="الصورة الأصلية قبل المحاكاة"
                  className="block w-full max-h-[58vh] h-auto object-contain pointer-events-none"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>

          {hasBefore && viewMode === 'slider' && !isLoading && (
            <>
              {/* Labels */}
              <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-brand-ink/90 backdrop-blur-md text-brand-on-ink text-[10px] font-bold tracking-wider border border-brand-on-ink/30 pointer-events-none">
                {activeBeforeLabel}
              </span>
              <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-md bg-brand-accent text-brand-on-accent text-[10px] font-bold tracking-wider border border-brand-ink/40 shadow pointer-events-none">
                {activeAfterLabel}
              </span>

              {/* Vertical Divider Line & Handle */}
              <div
                className="absolute top-0 bottom-0 z-10 w-0.5 bg-brand-accent shadow-lg pointer-events-none"
                style={{ left: `${sliderPosition}%` }}
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-brand-accent text-brand-on-accent shadow-xl border-2 border-brand-ink flex items-center justify-center">
                  <SlidersHorizontal size={14} />
                </div>
              </div>

              {/* Invisible Range Input for Smooth Touch & Mouse Dragging */}
              <input
                type="range"
                dir="ltr"
                min={0}
                max={100}
                value={sliderPosition}
                onChange={(e) => setSliderPosition(Number(e.target.value))}
                aria-label="منزلق المقارنة قبل وبعد"
                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20 m-0"
              />
            </>
          )}

          {/* Zoom Hint Pill when zoomed in */}
          {enableDetailZoom && detailZoomLevel > 1 && !isLoading && (
            <button
              type="button"
              onClick={() => setDetailZoomLevel(1)}
              className="absolute bottom-3 left-3 z-30 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-ink/90 text-brand-on-ink border border-brand-on-ink/30 text-[10px] font-bold shadow-lg cursor-pointer"
            >
              <span>{detailZoomLevel}x · إعادة 1x</span>
            </button>
          )}

          {/* Direct Floating Download Button overlaid on the Result Image */}
          {hasResult && !isLoading && (
            <button
              type="button"
              onClick={(e) => handleDownload(e)}
              className="absolute bottom-3 right-3 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 backdrop-blur-md text-[11px] font-bold shadow-xl transition-all cursor-pointer print:hidden"
              title="تحميل صورة النتيجة بالمعايرة الحالية"
            >
              <Download size={13} />
              <span>تحميل الصورة</span>
            </button>
          )}

          {/* Loading Overlay */}
          {isLoading && (
            <div className="absolute inset-0 bg-brand-ink/85 flex p-6 items-center flex-col justify-center gap-6 z-40 backdrop-blur-sm pointer-events-none">
              <div className="w-full max-w-[200px] flex flex-col items-center gap-4">
                <div className="w-full bg-brand-on-ink/30 rounded-full h-1.5 overflow-hidden backdrop-blur-md">
                  <div
                    className="bg-brand-accent h-full transition-all duration-300 ease-out"
                    style={{ width: `${loadingProgress}%` }}
                  />
                </div>
                <span className="text-[11px] tracking-wide text-brand-on-ink font-bold text-center">
                  {loadingMessage}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIVE RESULT MIXER — Positioned Immediately Below Preview (Before Book/Save) */}
      {hasResult && !isLoading && isLiveBlendEnabled && (
        <div
          dir="rtl"
          className="mt-3.5 w-full max-w-[680px] mx-auto p-4 rounded-2xl bg-brand-surface border border-brand-ink/25 shadow-md space-y-3.5 print:hidden"
        >
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-ink/15 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Sliders className="w-4 h-4 text-brand-accent-text shrink-0" />
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-black text-brand-ink truncate">
                  {liveBlendTitleAr
                    ? liveBlendTitleAr
                    : isMultiZoneMode
                    ? `المعايرة المباشرة لكل منطقة (${normalizedZones.length} مناطق)`
                    : 'المعايرة المباشرة لدرجة وضوح النتيجة'}
                </h4>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowTripleCompare((prev) => !prev)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  showTripleCompare
                    ? 'bg-brand-ink text-brand-on-ink border-brand-ink'
                    : 'bg-brand-elevated text-brand-ink border-brand-ink/25 hover:border-brand-ink'
                }`}
              >
                <LayoutGrid size={12} />
                <span>مقارنة 3 درجات</span>
              </button>
              {!isDefaultCalibration && (
                <button
                  type="button"
                  onClick={() => setAllWeights(defaultLiveBlendPct)}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold border border-brand-ink/25 bg-brand-elevated text-brand-ink hover:border-brand-ink transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                  title={`إعادة جميع الدرجات إلى ${defaultLiveBlendPct}%`}
                >
                  <RotateCcw size={11} />
                  <span>{defaultLiveBlendPct}%</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Unified Presets (tailored per studio) */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-brand-ink/75">
              {isMultiZoneMode ? 'ضبط جماعي سريع:' : 'درجات جاهزة فورية:'}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                liveBlendPresets && liveBlendPresets.length > 0
                  ? liveBlendPresets
                  : [
                      { pct: 40, label: 'ناعم 40%' },
                      { pct: 75, label: 'متوازن 75%' },
                      { pct: 100, label: 'كامل 100%' }
                    ]
              ).map((preset) => {
                const active = uniformWeightPct === preset.pct;
                return (
                  <button
                    key={preset.pct}
                    type="button"
                    onClick={() => setAllWeights(preset.pct)}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-sm'
                        : 'bg-brand-elevated text-brand-ink/85 border-brand-ink/20 hover:border-brand-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant 3-Degree Visual Comparison Strip */}
          {showTripleCompare && beforeImage && afterImage && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(
                liveBlendPresets && liveBlendPresets.length === 3
                  ? liveBlendPresets.map((p) => ({
                      pct: p.pct,
                      title: p.label.replace(/\s*\d+%\s*/g, '').trim() || `${p.pct}%`,
                      sub: `${p.pct}%`
                    }))
                  : [
                      { pct: 40, title: 'ناعم', sub: '40%' },
                      { pct: 75, title: 'متوازن', sub: '75%' },
                      { pct: 100, title: 'كامل', sub: '100%' }
                    ]
              ).map((item) => {
                const isSelected = uniformWeightPct === item.pct;
                return (
                  <button
                    key={item.pct}
                    type="button"
                    onClick={() => setAllWeights(item.pct)}
                    className={`group rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-brand-ink text-right flex flex-col ${
                      isSelected
                        ? 'border-brand-accent ring-2 ring-brand-accent/40'
                        : 'border-brand-ink/25 hover:border-brand-accent'
                    }`}
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-brand-ink">
                      <img
                        src={beforeImage}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <img
                        src={afterImage}
                        alt={`${item.title} ${item.sub}`}
                        className="absolute inset-0 w-full h-full object-cover"
                        style={{ opacity: item.pct / 100 }}
                        referrerPolicy="no-referrer"
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                          isSelected
                            ? 'bg-brand-accent text-brand-on-accent'
                            : 'bg-brand-ink/85 text-brand-on-ink'
                        }`}
                      >
                        {item.sub}
                      </span>
                    </div>
                    <div className="px-2 py-1.5 bg-brand-elevated text-center">
                      <span className="text-[11px] font-black text-brand-ink block">
                        {item.title}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Per-Zone Independent Sliders (when 2+ zones were changed) */}
          {isMultiZoneMode ? (
            <div className="space-y-2.5 pt-1">
              {normalizedZones.map((zone) => {
                const val =
                  typeof zoneWeights[zone.id] === 'number'
                    ? zoneWeights[zone.id]
                    : masterBlendPct;
                return (
                  <div
                    key={zone.id}
                    className="p-3 rounded-xl bg-brand-elevated border border-brand-ink/15 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-black text-brand-ink truncate">
                          {zone.labelAr}
                        </span>
                        <span className="text-[11px] text-brand-ink/65 whitespace-nowrap shrink-0">
                          · {getStrengthWordAr(val)}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-black text-brand-accent-text shrink-0">
                        {val}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[10px] font-bold text-brand-ink/60 tabular-nums shrink-0">
                        0%
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={val}
                        onChange={(e) => setSingleZoneWeight(zone.id, Number(e.target.value))}
                        aria-label={`معايرة ${zone.labelAr}`}
                        className="flex-1 h-2 accent-brand-ink cursor-pointer"
                      />
                      <span className="text-[10px] font-bold text-brand-ink/60 tabular-nums shrink-0">
                        100%
                      </span>
                    </div>
                  </div>
                );
              })}
              <p className="text-[11px] text-brand-ink/70 leading-relaxed pt-0.5">
                التوليد الأساسي بدقة كاملة (100%) ويُعرض افتراضياً على 75% لتتمكن من الزيادة أو التخفيف لكل منطقة بشكل مستقل وفوري.
              </p>
            </div>
          ) : (
            /* Single Unified Live Slider (1 zone or full-look studio) */
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-brand-ink/80">
                  {normalizedZones[0]?.labelAr
                    ? `${normalizedZones[0].labelAr} · ${getStrengthWordAr(masterBlendPct)}`
                    : getStrengthWordAr(masterBlendPct)}
                </span>
                <span className="font-mono tabular-nums text-xs font-black text-brand-accent-text">
                  {masterBlendPct}%
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-bold text-brand-ink/60 tabular-nums shrink-0">
                  0%
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={masterBlendPct}
                  onChange={(e) => setAllWeights(Number(e.target.value))}
                  aria-label="المعايرة المباشرة لدرجة وضوح النتيجة"
                  className="flex-1 h-2 accent-brand-ink cursor-pointer"
                />
                <span className="text-[10px] font-bold text-brand-ink/60 tabular-nums shrink-0">
                  100%
                </span>
              </div>
              <p className="text-[11px] text-brand-ink/70 leading-relaxed">
                يمكنكِ زيادة الوضوح حتى 100% أو تخفيفه للدرجة الطبيعية التي تفضلينها، وسيُحفظ ويُرسل نفس الشكل المختار.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Instant Clinic Booking + Manual Save to My History Action Bar */}
      {hasResult && !isLoading && (
        <div dir="rtl" className="mt-3.5 w-full max-w-[680px] mx-auto space-y-2 print:hidden">
          <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
            <button
              type="button"
              onClick={handleOpenBooking}
              className="flex-1 min-h-[48px] px-4 py-3 rounded-xl bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border-2 border-brand-ink shadow-lg transition-colors flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-black cursor-pointer"
            >
              <CalendarCheck2 className="w-4.5 h-4.5 shrink-0" />
              <span>احجز موعداً بهذه النتيجة وأرسلها للعيادة وواتساب</span>
              <MessageCircle className="w-4 h-4 shrink-0 opacity-85" />
            </button>

            {!hideSaveButton && (
              <button
                type="button"
                disabled={savingLook || isCurrentLookSaved}
                onClick={handleManualSaveLook}
                className={`min-h-[48px] px-4 py-3 rounded-xl border-2 text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors shrink-0 ${
                  isCurrentLookSaved
                    ? 'bg-brand-ink text-brand-accent-on-dark border-brand-ink cursor-default'
                    : 'bg-brand-ink hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border-brand-ink cursor-pointer disabled:opacity-60'
                }`}
              >
                {savingLook ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : isCurrentLookSaved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 shrink-0" />
                    <span>تم الحفظ في سجلي</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 shrink-0" />
                    <span>حفظ في سجلي</span>
                  </>
                )}
              </button>
            )}
          </div>

          {isCurrentLookSaved && !hideSaveButton && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-brand-ink text-brand-on-ink border border-brand-accent text-xs">
              <span className="font-bold">تم حفظ هذه النتيجة مع صورة الأصل في سجلك الشخصي.</span>
              <Link
                to="/my-account?tab=looks"
                className="font-black text-brand-accent-on-dark hover:underline whitespace-nowrap shrink-0"
              >
                عرض سجلي ←
              </Link>
            </div>
          )}

          {saveFeedbackError && (
            <div className="px-3.5 py-2 rounded-xl bg-brand-ink text-brand-on-ink border border-brand-accent text-xs font-bold">
              {saveFeedbackError}
            </div>
          )}
        </div>
      )}

      {/* Post-Generation Refinement & Custom Edits Area */}
      {hasResult && !isLoading && postGenerationRefinement && (
        <div
          dir="rtl"
          className="mt-3.5 w-full max-w-[680px] mx-auto space-y-2.5 print:hidden select-text"
        >
          <SpecialNotesField
            value={postGenerationRefinement.value}
            onChange={postGenerationRefinement.onChange}
            domain={postGenerationRefinement.domain || 'medical-female'}
            mode="refine"
            titleAr="مساحة كتابة التعديلات بعد التوليد"
            placeholderAr="اكتب أي تعديل إضافي تريده على النتيجة الحالية (مثال: خفف امتلاء الشفة قليلاً، اجعل خط الفك أنعم وأكثر طبيعية)..."
            disabled={Boolean(postGenerationRefinement.isRefining)}
          />
          <button
            type="button"
            disabled={
              Boolean(postGenerationRefinement.isRefining) ||
              !postGenerationRefinement.value.trim()
            }
            onClick={postGenerationRefinement.onSubmit}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border-2 border-brand-ink text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {postGenerationRefinement.isRefining ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>جاري تطبيق التعديل على النتيجة...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 shrink-0" />
                <span>
                  {postGenerationRefinement.submitLabel || 'تطبيق التعديل على النتيجة الحالية'}
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Persistent Reference, Previous Edit, Original & Final Comparison Cards */}
      {!hideInternalHistoryStrip && hasResult && !isLoading && (hasReference || hasDistinctPrevious || editHistory.length > 0) && (
        <div
          dir="rtl"
          className="mt-4 w-full max-w-[680px] mx-auto bg-brand-surface/90 border border-brand-ink/25 rounded-xl p-3.5 shadow-lg space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-brand-ink/20 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-brand-ink">
              <Layers size={14} className="text-brand-accent-text" />
              <span>لوحة المقارنة الدائمة (الأصلية · المرجع · التعديل السابق · النتيجة النهائية)</span>
            </div>
            {editHistory.length > 0 && (
              <span className="text-[11px] font-bold text-brand-accent-text tabular-nums shrink-0">
                {editHistory.length} تعديلات
              </span>
            )}
          </div>

          {/* 4-Card Visual Strip: Original | Style Reference | Previous Edit | Final Result */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {beforeImage && (
              <div
                onClick={() => selectCompareMode('original')}
                className={`group relative rounded-lg overflow-hidden border transition-all cursor-pointer bg-brand-ink flex flex-col ${
                  !customCompareImage && compareSource === 'original'
                    ? 'border-brand-accent ring-1 ring-brand-accent'
                    : 'border-brand-ink/30 hover:border-brand-accent'
                }`}
                title="انقر لمقارنة الصورة الأصلية مع النتيجة النهائية في السلايدر"
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-brand-ink flex items-center justify-center">
                  <img
                    src={beforeImage}
                    alt="الصورة الأصلية"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="p-1.5 text-center bg-brand-elevated">
                  <span className="block text-[10px] font-bold text-brand-ink truncate">
                    الصورة الأصلية
                  </span>
                  <span className="block text-[8px] text-brand-ink/75">
                    قبل أي تعديل
                  </span>
                </div>
              </div>
            )}

            {referenceImage && (
              <div
                onClick={() => selectCompareMode('reference')}
                className={`group relative rounded-lg overflow-hidden border transition-all cursor-pointer bg-brand-ink flex flex-col ${
                  !customCompareImage && compareSource === 'reference'
                    ? 'border-brand-accent ring-1 ring-brand-accent'
                    : 'border-brand-ink/40 hover:border-brand-accent'
                }`}
                title="انقر لمقارنة صورة المرجع مباشرة مع النتيجة النهائية"
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-brand-ink flex items-center justify-center relative">
                  <img
                    src={referenceImage}
                    alt="صورة المرجع"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-brand-ink/90 text-brand-on-ink text-[8px] font-bold">
                    مرجع ثابت
                  </span>
                </div>
                <div className="p-1.5 text-center bg-brand-elevated">
                  <span className="block text-[10px] font-bold text-brand-ink truncate">
                    صورة المرجع
                  </span>
                  <span className="block text-[8px] text-brand-ink/75">
                    محفوظة للمقارنة دائماً
                  </span>
                </div>
              </div>
            )}

            {hasDistinctPrevious && resolvedPreviousImage && (
              <div
                onClick={() => selectCompareMode('previous')}
                className={`group relative rounded-lg overflow-hidden border transition-all cursor-pointer bg-brand-ink flex flex-col ${
                  !customCompareImage && compareSource === 'previous'
                    ? 'border-brand-accent ring-1 ring-brand-accent'
                    : 'border-brand-ink/40 hover:border-brand-accent'
                }`}
                title="انقر لمقارنة التعديل السابق مع النتيجة النهائية"
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-brand-ink flex items-center justify-center relative">
                  <img
                    src={resolvedPreviousImage}
                    alt="التعديل السابق"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-brand-accent text-brand-on-accent text-[8px] font-bold">
                    تعديل #{Math.max(1, editHistory.length - 1)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) =>
                      handleDownload(
                        e,
                        resolvedPreviousImage,
                        `edit-${Math.max(1, editHistory.length - 1)}`
                      )
                    }
                    className="absolute bottom-1.5 left-1.5 p-1 rounded bg-brand-ink/85 text-brand-on-ink hover:bg-brand-accent hover:text-brand-on-accent transition-colors"
                    title="تحميل التعديل السابق"
                  >
                    <Download size={10} />
                  </button>
                </div>
                <div className="p-1.5 text-center bg-brand-elevated">
                  <span className="block text-[10px] font-bold text-brand-ink truncate">
                    التعديل السابق
                  </span>
                  <span className="block text-[8px] text-brand-ink/75">
                    انقر للمقارنة بالسلايدر
                  </span>
                </div>
              </div>
            )}

            {afterImage && (
              <div className="relative rounded-lg overflow-hidden border-2 border-brand-ink bg-brand-ink flex flex-col">
                <div className="aspect-[3/4] w-full overflow-hidden bg-brand-ink flex items-center justify-center relative">
                  <img
                    src={afterImage}
                    alt="النتيجة النهائية"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-brand-accent text-brand-on-accent text-[8px] font-bold">
                    {editHistory.length > 0 ? `النهائية #${editHistory.length}` : 'النهائية'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleDownload(e, undefined, 'final')}
                    className="absolute bottom-1.5 left-1.5 p-1 rounded bg-brand-ink/85 text-brand-on-ink hover:bg-brand-accent hover:text-brand-on-accent transition-colors cursor-pointer"
                    title="تحميل النتيجة النهائية"
                  >
                    <Download size={10} />
                  </button>
                </div>
                <div className="p-1.5 text-center bg-brand-elevated">
                  <span className="block text-[10px] font-bold text-brand-accent-text truncate">
                    الصورة النهائية
                  </span>
                  <span className="block text-[8px] text-brand-ink/75">
                    آخر تعديل معتمد
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Full Cumulative Edit History Timeline */}
          {editHistory.length > 1 && (
            <div className="pt-2 border-t border-brand-ink/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-brand-ink/80">
                  سجل جميع التعديلات المتتالية (انقر على أي تعديل سابق للمقارنة أو الاستعادة):
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {editHistory.map((histImg, idx) => {
                  const isCurrentFinal = histImg === afterImage && idx === editHistory.length - 1;
                  const isComparingThis =
                    customCompareImage?.img === histImg ||
                    (!customCompareImage &&
                      compareSource === 'previous' &&
                      resolvedPreviousImage === histImg);
                  return (
                    <div
                      key={idx}
                      className={`shrink-0 w-20 rounded-lg overflow-hidden border transition-all bg-brand-ink ${
                        isCurrentFinal
                          ? 'border-brand-accent ring-1 ring-brand-accent'
                          : isComparingThis
                          ? 'border-brand-ink ring-1 ring-brand-ink'
                          : 'border-brand-ink/30 hover:border-brand-accent'
                      }`}
                    >
                      <div
                        onClick={() => {
                          if (!isCurrentFinal) {
                            setCustomCompareImage({
                              img: histImg,
                              label: `تعديل #${idx + 1}`
                            });
                            if (viewMode === 'after-only') setViewMode('slider');
                          }
                        }}
                        className="relative aspect-[3/4] w-full cursor-pointer"
                        title={`مقارنة التعديل رقم ${idx + 1} مع النتيجة النهائية`}
                      >
                        <img
                          src={histImg}
                          alt={`تعديل ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1 right-1 px-1.5 py-0.2 rounded bg-brand-ink/90 text-brand-on-ink text-[8px] font-bold">
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-1 py-1 bg-brand-elevated gap-1">
                        {onSelectHistoryImage && !isCurrentFinal ? (
                          <button
                            type="button"
                            onClick={() => onSelectHistoryImage(histImg, idx)}
                            className="flex-1 text-[8px] font-bold text-brand-accent-text hover:underline flex items-center justify-center gap-0.5 cursor-pointer"
                            title="اعتماد هذا التعديل كصورة حالية للبناء عليها"
                          >
                            <RotateCcw size={8} />
                            <span>اعتماد</span>
                          </button>
                        ) : (
                          <span className="flex-1 text-[8px] text-center text-brand-ink font-bold">
                            الحالية
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDownload(e, histImg, `edit-${idx + 1}`)}
                          className="p-0.5 text-brand-ink/75 hover:text-brand-accent-text cursor-pointer"
                          title={`تحميل تعديل #${idx + 1}`}
                        >
                          <Download size={9} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Appointment Booking & WhatsApp Handoff Modal */}
      {hasResult && (
        <AppointmentBookingModal
          isOpen={bookingModalOpen}
          onClose={() => setBookingModalOpen(false)}
          context={{
            serviceType: bookingContext?.serviceType || 'aesthetic-simulation',
            serviceTitleAr: bookingContext?.serviceTitleAr || 'استشارة ومحاكاة تجميلية',
            consultationSummary: [
              bookingContext?.consultationSummary || '',
              buildLiveMixSummaryAr()
            ]
              .filter(Boolean)
              .join('\n'),
            initialPatientName: bookingContext?.initialPatientName || '',
            resultImage: bookingSnapshotImage || afterImage,
            downloadFileName
          }}
        />
      )}
    </div>
  );
}
