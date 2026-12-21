import React from 'react';
import { Cpu, Sparkles, Zap, Crown, Info } from 'lucide-react';
import {
  IMAGE_MODEL_LIST,
  useImageModel,
  formatApproxPriceUsd,
  formatApproxPriceIqd,
  getApproxPriceUsd,
  type ImageModelId,
} from '../context/ImageModelContext';

interface ImageModelSelectorProps {
  /** Compact layout for tighter sidebars/panels */
  compact?: boolean;
  /** Number of images generated in one action (e.g. 3 in AutoMakeover) */
  estimatedImageCount?: number;
  disabled?: boolean;
  className?: string;
}

export default function ImageModelSelector({
  compact = false,
  estimatedImageCount = 1,
  disabled = false,
  className = '',
}: ImageModelSelectorProps) {
  const {
    selectedModel,
    modelMeta,
    imageSize,
    approxCostUsd,
    setSelectedModel,
    setImageSize,
  } = useImageModel();

  const totalBatchUsd = approxCostUsd * Math.max(1, estimatedImageCount);

  const renderModelIcon = (id: ImageModelId, active: boolean) => {
    const cls = `w-3.5 h-3.5 shrink-0 ${
      active ? 'text-brand-accent-on-dark' : 'text-brand-accent-text'
    }`;
    if (id === 'gemini-nano-banana-3') return <Crown className={cls} />;
    if (id === 'gemini-3-pro-image') return <Sparkles className={cls} />;
    return <Zap className={cls} />;
  };

  return (
    <div
      dir="rtl"
      className={`rounded-2xl border border-brand-ink/25 bg-brand-elevated/85 p-3.5 space-y-3 text-right transition-colors ${
        disabled ? 'opacity-65 pointer-events-none' : ''
      } ${className}`}
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-brand-ink">
          <Cpu className="w-4 h-4 text-brand-accent-text shrink-0" />
          <span>نموذج توليد الصور والسعر التقريبي</span>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-ink text-brand-on-ink text-[11px] font-bold">
          <span>
            {estimatedImageCount > 1
              ? `${estimatedImageCount} صور:`
              : 'التكلفة التقديرية / صورة:'}
          </span>
          <span className="font-mono text-brand-accent-on-dark" dir="ltr">
            {formatApproxPriceUsd(totalBatchUsd)}
          </span>
          <span className="text-[10px] opacity-80">
            ({formatApproxPriceIqd(totalBatchUsd)})
          </span>
        </div>
      </div>

      {/* 3 Model Cards */}
      <div
        className={`grid gap-2 ${
          compact ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 md:grid-cols-3'
        }`}
      >
        {IMAGE_MODEL_LIST.map((m) => {
          const isSelected = selectedModel === m.id;
          const cardPriceUsd = getApproxPriceUsd(m.id, imageSize);
          return (
            <button
              key={m.id}
              type="button"
              disabled={disabled}
              onClick={() => setSelectedModel(m.id)}
              className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-brand-ink text-brand-on-ink border-brand-ink shadow-md ring-2 ring-brand-ink/20'
                  : 'bg-brand-canvas/85 text-brand-ink border-brand-ink/25 hover:border-brand-ink/60 hover:bg-brand-canvas'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-black truncate">
                    {renderModelIcon(m.id, isSelected)}
                    <span className="truncate">{m.name}</span>
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                      isSelected
                        ? 'bg-brand-accent text-brand-on-accent'
                        : 'bg-brand-ink/10 text-brand-ink'
                    }`}
                  >
                    {m.badgeAr}
                  </span>
                </div>

                {!compact && (
                  <p
                    className={`text-[10px] leading-relaxed ${
                      isSelected ? 'text-brand-on-ink/85' : 'text-brand-ink/75'
                    }`}
                  >
                    {m.descriptionAr}
                  </p>
                )}
                {compact && (
                  <p
                    className={`text-[10px] leading-snug line-clamp-2 ${
                      isSelected ? 'text-brand-on-ink/85' : 'text-brand-ink/75'
                    }`}
                  >
                    {m.subtitleAr} · {m.speedLabelAr}
                  </p>
                )}
              </div>

              {/* Price per image footer inside card */}
              <div
                className={`pt-1.5 border-t flex items-center justify-between gap-1 text-[10px] font-bold ${
                  isSelected
                    ? 'border-brand-on-ink/20 text-brand-on-ink'
                    : 'border-brand-ink/15 text-brand-ink'
                }`}
              >
                <span className="opacity-80">للصورة الواحدة:</span>
                <span className="flex items-center gap-1">
                  <span
                    dir="ltr"
                    className={`font-mono font-black ${
                      isSelected ? 'text-brand-accent-on-dark' : 'text-brand-accent-text'
                    }`}
                  >
                    {formatApproxPriceUsd(cardPriceUsd)}
                  </span>
                  <span className="text-[9px] opacity-75">
                    ({formatApproxPriceIqd(cardPriceUsd)})
                  </span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Resolution Picker (for models supporting 1K / 2K / 4K) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-brand-ink/15">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-brand-ink/80">دقة الصورة:</span>
          {modelMeta.supportedSizes.map((sz) => {
            const active = imageSize === sz;
            const szPrice = modelMeta.approxCostUsd[sz];
            return (
              <button
                key={sz}
                type="button"
                disabled={disabled}
                onClick={() => setImageSize(sz)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-xs'
                    : 'bg-brand-canvas text-brand-ink/80 border-brand-ink/25 hover:border-brand-ink'
                }`}
              >
                <span className="font-mono">{sz}</span>
                <span className="text-[10px] font-mono opacity-85" dir="ltr">
                  {formatApproxPriceUsd(szPrice)}
                </span>
              </button>
            );
          })}
          {!modelMeta.supportsImageSizeConfig && (
            <span className="text-[10px] text-brand-ink/65 font-semibold">
              (دقة قياسية سريعة فقط)
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-[10px] text-brand-ink/70 font-medium">
          <Info className="w-3 h-3 shrink-0" />
          <span>الأسعار تقريبية حسب تسعيرة Gemini API وقد تختلف قليلاً حسب حجم الصورة المرفوعة</span>
        </span>
      </div>
    </div>
  );
}
