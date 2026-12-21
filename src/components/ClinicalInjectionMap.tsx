import React, { useState, useRef } from 'react';
import {
  MapPin,
  MoveUpRight,
  Sparkles,
  Trash2,
  Plus,
  Minus,
  Eye,
  EyeOff,
  RotateCcw,
  Layers,
  CheckCircle2,
  Download
} from 'lucide-react';
import type { TreatmentCategory, ClinicalUnit } from '../pages/FillerBotoxSimulation';
import { downloadResultImage } from '../utils/downloadImage';

export interface InjectionPoint {
  id: string;
  zoneId: string;
  labelAr: string;
  category: TreatmentCategory;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  dose: number;
  unit: ClinicalUnit;
  depthAr: string;
}

export interface ThreadVector {
  id: string;
  zoneId: string;
  labelAr: string;
  startX: number; // Entry point X (0..100)
  startY: number; // Entry point Y (0..100)
  endX: number; // Anchor/Tip point X (0..100)
  endY: number; // Anchor/Tip point Y (0..100)
  threadsCount: number;
  layerAr: string;
}

interface ClinicalInjectionMapProps {
  baseImage: string;
  resultImage: string | null;
  points: InjectionPoint[];
  vectors: ThreadVector[];
  activeToolCategory: TreatmentCategory;
  onSelectToolCategory: (cat: TreatmentCategory) => void;
  onAddPoint: (x: number, y: number, category: TreatmentCategory) => void;
  onUpdatePointPosition: (id: string, x: number, y: number) => void;
  onAdjustPointDose: (id: string, delta: 1 | -1) => void;
  onDeletePoint: (id: string) => void;
  onAddVector: (startX: number, startY: number, endX: number, endY: number) => void;
  onAdjustVectorCount: (id: string, delta: 1 | -1) => void;
  onDeleteVector: (id: string) => void;
  onAutoPopulateMap: () => void;
  onClearMap: () => void;
  readOnlyPrint?: boolean;
}

const CATEGORY_PIN_STYLES: Record<
  TreatmentCategory,
  { bg: string; border: string; text: string; dotVar: string; shortAr: string }
> = {
  filler: {
    bg: 'bg-brand-accent',
    border: 'border-brand-ink',
    text: 'text-brand-on-accent',
    dotVar: 'var(--theme-accent)',
    shortAr: 'فيلر (cc)'
  },
  botox: {
    bg: 'bg-brand-ink',
    border: 'border-brand-accent',
    text: 'text-brand-on-ink',
    dotVar: 'var(--theme-ink)',
    shortAr: 'بوتوكس (U)'
  },
  pigmentation: {
    bg: 'bg-brand-ink',
    border: 'border-brand-on-ink',
    text: 'text-brand-on-ink',
    dotVar: 'var(--theme-ink)',
    shortAr: 'تصبغات (Vial)'
  },
  skinbooster: {
    bg: 'bg-brand-canvas',
    border: 'border-brand-ink',
    text: 'text-brand-ink',
    dotVar: 'var(--theme-bg)',
    shortAr: 'نضارة (Syr)'
  },
  threads: {
    bg: 'bg-brand-accent',
    border: 'border-brand-ink',
    text: 'text-brand-on-accent',
    dotVar: 'var(--theme-accent)',
    shortAr: 'مسار خيوط'
  },
  lipolysis: {
    bg: 'bg-brand-accent',
    border: 'border-brand-ink',
    text: 'text-brand-on-accent',
    dotVar: 'var(--theme-accent)',
    shortAr: 'إذابة دهون'
  }
};

export default function ClinicalInjectionMap({
  baseImage,
  resultImage,
  points,
  vectors,
  activeToolCategory,
  onSelectToolCategory,
  onAddPoint,
  onUpdatePointPosition,
  onAdjustPointDose,
  onDeletePoint,
  onAddVector,
  onAdjustVectorCount,
  onDeleteVector,
  onAutoPopulateMap,
  onClearMap,
  readOnlyPrint = false
}: ClinicalInjectionMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [selectedVectorId, setSelectedVectorId] = useState<string | null>(null);
  const [draggingPointId, setDraggingPointId] = useState<string | null>(null);
  const [vectorDraftStart, setVectorDraftStart] = useState<{ x: number; y: number } | null>(null);
  const [vectorDraftCurr, setVectorDraftCurr] = useState<{ x: number; y: number } | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showAfterBackground, setShowAfterBackground] = useState(false);

  const getRelativeCoords = (clientX: number, clientY: number) => {
    if (!containerRef.current) return { x: 50, y: 50 };
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(3, Math.min(97, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(3, Math.min(97, ((clientY - rect.top) / rect.height) * 100));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (readOnlyPrint) return;
    if ((e.target as HTMLElement).closest('[data-map-marker="true"]')) {
      return;
    }

    const coords = getRelativeCoords(e.clientX, e.clientY);
    setSelectedPointId(null);
    setSelectedVectorId(null);

    if (activeToolCategory === 'threads') {
      setVectorDraftStart(coords);
      setVectorDraftCurr(coords);
    } else {
      onAddPoint(coords.x, coords.y, activeToolCategory);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (readOnlyPrint) return;
    if (draggingPointId) {
      const coords = getRelativeCoords(e.clientX, e.clientY);
      onUpdatePointPosition(draggingPointId, coords.x, coords.y);
      return;
    }
    if (vectorDraftStart) {
      const coords = getRelativeCoords(e.clientX, e.clientY);
      setVectorDraftCurr(coords);
    }
  };

  const handleCanvasPointerUp = () => {
    if (readOnlyPrint) return;
    if (draggingPointId) {
      setDraggingPointId(null);
    }
    if (vectorDraftStart && vectorDraftCurr) {
      const dx = vectorDraftCurr.x - vectorDraftStart.x;
      const dy = vectorDraftCurr.y - vectorDraftStart.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= 4) {
        onAddVector(vectorDraftStart.x, vectorDraftStart.y, vectorDraftCurr.x, vectorDraftCurr.y);
      } else {
        // Default upward-lateral lifting vector if user just clicked once in thread mode
        const defaultEndX = vectorDraftStart.x < 50 ? Math.max(8, vectorDraftStart.x - 10) : Math.min(92, vectorDraftStart.x + 10);
        const defaultEndY = Math.max(8, vectorDraftStart.y - 12);
        onAddVector(vectorDraftStart.x, vectorDraftStart.y, defaultEndX, defaultEndY);
      }
      setVectorDraftStart(null);
      setVectorDraftCurr(null);
    }
  };

  const selectedPoint = points.find((p) => p.id === selectedPointId) || null;
  const selectedVector = vectors.find((v) => v.id === selectedVectorId) || null;
  const displaySrc = showAfterBackground && resultImage ? resultImage : baseImage;

  return (
    <div className="space-y-3" dir="rtl">
      {!readOnlyPrint && (
        <>
          {/* Top Action Bar for Clinical Mapping */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-brand-canvas border border-brand-ink/20">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-brand-ink/75 ml-1">
                أداة الرسم النشطة:
              </span>
              {(Object.keys(CATEGORY_PIN_STYLES) as TreatmentCategory[]).map((cat) => {
                const st = CATEGORY_PIN_STYLES[cat];
                const isActive = activeToolCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onSelectToolCategory(cat)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-sm'
                        : 'bg-brand-surface text-brand-ink/85 border-brand-ink/25 hover:border-brand-ink'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-brand-ink"
                      style={{ backgroundColor: st.dotVar }}
                    />
                    <span>{st.shortAr}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onAutoPopulateMap}
                className="px-3 py-1.5 rounded-lg bg-brand-accent/70 border border-brand-ink text-brand-on-accent text-[11px] font-bold hover:bg-brand-ink hover:text-brand-on-ink transition-colors flex items-center gap-1 cursor-pointer"
                title="توزيع نقاط الحقن التشريحية القياسية تلقائياً للمناطق المختارة"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>توزيع تشريحي تلقائي</span>
              </button>

              {resultImage && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowAfterBackground((prev) => !prev)}
                    className="px-2.5 py-1.5 rounded-lg bg-brand-surface border border-brand-ink/25 text-brand-ink text-[11px] font-bold hover:border-brand-ink transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-brand-accent-text" />
                    <span>{showAfterBackground ? 'صورة بعد' : 'صورة قبل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadResultImage(resultImage, 'clinic-simulation-result')}
                    className="px-2.5 py-1.5 rounded-lg bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border border-brand-ink/40 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    title="تحميل صورة النتيجة"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل النتيجة</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowLabels((prev) => !prev)}
                className="p-1.5 rounded-lg bg-brand-surface border border-brand-ink/25 text-brand-ink/80 hover:text-brand-ink cursor-pointer"
                title={showLabels ? 'إخفاء أرقام الجرعات' : 'إظهار أرقام الجرعات'}
              >
                {showLabels ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>

              {(points.length > 0 || vectors.length > 0) && (
                <button
                  type="button"
                  onClick={onClearMap}
                  className="p-1.5 rounded-lg bg-brand-ink/15 border border-brand-ink/30 text-brand-ink hover:bg-brand-accent hover:text-brand-on-accent cursor-pointer"
                  title="مسح جميع النقاط والمسارات"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Instruction helper */}
          <div className="flex items-center justify-between text-[11px] text-brand-ink/80 px-1">
            <span>
              {activeToolCategory === 'threads'
                ? 'اسحب على صورة المريض من نقطة الدخول باتجاه الرفع لرسم مسار خيط تجميلي (أو انقر لإضافة مسار قياسي).'
                : 'انقر مباشرة على صورة المريض لوضع نقطة حقن بالمقدار المحدد، أو اسحب أي نقطة لتعديل مكانها التشريحي.'}
            </span>
            <span className="font-bold text-brand-accent-text shrink-0">
              {points.length} نقطة حقن · {vectors.length} مسار خيوط
            </span>
          </div>
        </>
      )}

      {/* Interactive Anatomical Canvas */}
      <div
        ref={containerRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        className={`relative w-full aspect-[4/3] max-h-[440px] rounded-xl overflow-hidden border border-brand-ink bg-brand-ink select-none ${
          readOnlyPrint ? '' : 'cursor-crosshair'
        }`}
      >
        <img
          src={displaySrc}
          alt="خريطة الحقن التشريحية"
          className="w-full h-full object-contain pointer-events-none"
          draggable={false}
        />

        {/* Subtle Anatomical Midline & Facial Thirds Guide Lines */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <marker
              id="thread-arrow"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="4.5"
              markerHeight="4.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--theme-accent)" />
            </marker>
          </defs>

          {/* Vertical Facial Symmetry Midline */}
          <line
            x1="50"
            y1="5"
            x2="50"
            y2="95"
            stroke="var(--theme-on-ink)"
            strokeOpacity="0.45"
            strokeWidth="0.25"
            strokeDasharray="1.5,1.5"
          />

          {/* Existing Thread Lift Vectors */}
          {vectors.map((vec) => {
            const isSelected = vec.id === selectedVectorId;
            return (
              <g key={vec.id}>
                <line
                  x1={vec.startX}
                  y1={vec.startY}
                  x2={vec.endX}
                  y2={vec.endY}
                  stroke={isSelected ? 'var(--theme-on-ink)' : 'var(--theme-accent)'}
                  strokeWidth={isSelected ? '0.9' : '0.65'}
                  strokeDasharray="1.2,0.8"
                  markerEnd="url(#thread-arrow)"
                />
                <circle
                  cx={vec.startX}
                  cy={vec.startY}
                  r="1.1"
                  fill="var(--theme-accent)"
                  stroke="var(--theme-ink)"
                  strokeWidth="0.3"
                />
              </g>
            );
          })}

          {/* Active Draft Vector while dragging */}
          {vectorDraftStart && vectorDraftCurr && (
            <line
              x1={vectorDraftStart.x}
              y1={vectorDraftStart.y}
              x2={vectorDraftCurr.x}
              y2={vectorDraftCurr.y}
              stroke="var(--theme-accent)"
              strokeWidth="0.7"
              strokeDasharray="1,1"
              markerEnd="url(#thread-arrow)"
            />
          )}
        </svg>

        {/* Interactive Thread Vector Badges */}
        {vectors.map((vec) => {
          const midX = (vec.startX + vec.endX) / 2;
          const midY = (vec.startY + vec.endY) / 2;
          const isSelected = vec.id === selectedVectorId;
          return (
            <div
              key={vec.id}
              data-map-marker="true"
              style={{ left: `${midX}%`, top: `${midY}%` }}
              onClick={(e) => {
                e.stopPropagation();
                if (!readOnlyPrint) {
                  setSelectedVectorId(vec.id);
                  setSelectedPointId(null);
                }
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-1.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-md border transition-transform ${
                isSelected
                  ? 'bg-brand-accent text-brand-on-accent border-brand-ink scale-110 ring-2 ring-brand-on-ink'
                  : 'bg-brand-ink text-brand-on-ink border-brand-accent hover:scale-105'
              } ${readOnlyPrint ? '' : 'cursor-pointer'}`}
            >
              <MoveUpRight className="w-2.5 h-2.5 shrink-0" />
              <span>{vec.threadsCount} خيط</span>
            </div>
          );
        })}

        {/* Interactive Pin-Point Injection Markers */}
        {points.map((pt) => {
          const style = CATEGORY_PIN_STYLES[pt.category];
          const isSelected = pt.id === selectedPointId;
          return (
            <div
              key={pt.id}
              data-map-marker="true"
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (!readOnlyPrint) {
                  setSelectedPointId(pt.id);
                  setSelectedVectorId(null);
                  setDraggingPointId(pt.id);
                }
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group ${
                readOnlyPrint ? '' : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full border-2 shadow-md flex items-center justify-center transition-transform ${
                  style.bg
                } ${style.border} ${
                  isSelected ? 'scale-125 ring-2 ring-brand-on-ink' : 'group-hover:scale-110'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-brand-on-ink" />
              </div>
              {showLabels && (
                <span
                  className={`mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold whitespace-nowrap shadow border ${style.bg} ${style.text} ${style.border}`}
                >
                  {pt.dose} {pt.unit === 'Units' ? 'U' : pt.unit}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Point or Vector Inspector Bar */}
      {!readOnlyPrint && (selectedPoint || selectedVector) && (
        <div className="p-3 rounded-xl bg-brand-canvas border border-brand-ink/40 flex flex-wrap items-center justify-between gap-3">
          {selectedPoint && (
            <>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-brand-accent-text shrink-0" />
                <div>
                  <div className="text-xs font-bold text-brand-ink">{selectedPoint.labelAr}</div>
                  <div className="text-[10px] text-brand-ink/75">
                    الطبقة التشريحية: {selectedPoint.depthAr}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-brand-ink/75">جرعة النقطة:</span>
                <button
                  type="button"
                  onClick={() => onAdjustPointDose(selectedPoint.id, -1)}
                  className="w-6 h-6 rounded bg-brand-surface border border-brand-ink/25 flex items-center justify-center hover:border-brand-ink cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold min-w-[55px] text-center">
                  {selectedPoint.dose} {selectedPoint.unit}
                </span>
                <button
                  type="button"
                  onClick={() => onAdjustPointDose(selectedPoint.id, 1)}
                  className="w-6 h-6 rounded bg-brand-surface border border-brand-ink/25 flex items-center justify-center hover:border-brand-ink cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeletePoint(selectedPoint.id);
                    setSelectedPointId(null);
                  }}
                  className="p-1.5 rounded-lg bg-brand-accent/60 text-brand-on-accent hover:bg-brand-ink hover:text-brand-on-ink cursor-pointer mr-2"
                  title="حذف النقطة"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {selectedVector && (
            <>
              <div className="flex items-center gap-2">
                <MoveUpRight className="w-4 h-4 text-brand-accent-text shrink-0" />
                <div>
                  <div className="text-xs font-bold text-brand-ink">{selectedVector.labelAr}</div>
                  <div className="text-[10px] text-brand-ink/75">
                    الطبقة التشريحية: {selectedVector.layerAr}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-brand-ink/75">عدد الخيوط بالمسار:</span>
                <button
                  type="button"
                  onClick={() => onAdjustVectorCount(selectedVector.id, -1)}
                  className="w-6 h-6 rounded bg-brand-surface border border-brand-ink/25 flex items-center justify-center hover:border-brand-ink cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold min-w-[55px] text-center">
                  {selectedVector.threadsCount} خيط
                </span>
                <button
                  type="button"
                  onClick={() => onAdjustVectorCount(selectedVector.id, 1)}
                  className="w-6 h-6 rounded bg-brand-surface border border-brand-ink/25 flex items-center justify-center hover:border-brand-ink cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteVector(selectedVector.id);
                    setSelectedVectorId(null);
                  }}
                  className="p-1.5 rounded-lg bg-brand-accent/60 text-brand-on-accent hover:bg-brand-ink hover:text-brand-on-ink cursor-pointer mr-2"
                  title="حذف مسار الخيط"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-brand-canvas/60 border border-brand-ink/20 text-[10px] text-brand-ink/80">
        <div className="flex flex-wrap items-center gap-3">
          {(Object.keys(CATEGORY_PIN_STYLES) as TreatmentCategory[]).map((cat) => {
            const st = CATEGORY_PIN_STYLES[cat];
            return (
              <span key={cat} className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full border border-brand-ink"
                  style={{ backgroundColor: st.dotVar }}
                />
                <span>{st.shortAr}</span>
              </span>
            );
          })}
        </div>
        <div className="inline-flex items-center gap-1 text-brand-ink font-bold">
          <CheckCircle2 className="w-3 h-3 text-brand-accent-text" />
          <span>مرتبط مباشرة بجدول الجرعات ومحرك المحاكاة</span>
        </div>
      </div>
    </div>
  );
}
