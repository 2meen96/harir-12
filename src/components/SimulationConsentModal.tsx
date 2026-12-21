import React, { useEffect, useState } from 'react';
import { Check, ShieldAlert, Sparkles, X } from 'lucide-react';
import {
  SIMULATION_CONSENT_CHECKBOX_AR,
  SIMULATION_DISCLAIMER_POINTS_AR,
  SIMULATION_DISCLAIMER_SUBTITLE_AR,
  SIMULATION_DISCLAIMER_TITLE_AR
} from './SimulationDisclaimerBanner';

interface SimulationConsentModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function SimulationConsentModal({
  isOpen,
  onConfirm,
  onCancel
}: SimulationConsentModalProps) {
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setAccepted(false);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulation-consent-title"
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4 bg-brand-ink/80 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Compact Header */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 px-4 py-3 border-b border-brand-on-ink/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-brand-accent text-brand-on-accent flex items-center justify-center shrink-0 shadow-sm">
              <ShieldAlert className="w-4 h-4" strokeWidth={2.4} />
            </div>
            <div className="text-right min-w-0">
              <h3
                id="simulation-consent-title"
                className="text-xs sm:text-sm font-black text-brand-accent-on-dark leading-tight"
              >
                تأكيد {SIMULATION_DISCLAIMER_TITLE_AR}
              </h3>
              <p className="text-[10px] font-bold text-brand-on-ink/80 truncate mt-0.5">
                {SIMULATION_DISCLAIMER_SUBTITLE_AR}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-brand-on-ink/80 hover:bg-brand-on-ink/15 hover:text-brand-on-ink transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Compact Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2.5 text-right">
          <p className="text-[11px] font-bold text-brand-on-ink/90 leading-snug">
            يرجى تأكيد البنود التالية قبل تشغيل المحاكاة (تُطلب مرة واحدة لكل جلسة):
          </p>

          <ol className="space-y-1.5 text-[11px] leading-snug text-brand-on-ink/95">
            {SIMULATION_DISCLAIMER_POINTS_AR.map((point, index) => (
              <li
                key={index}
                className="flex items-start gap-2 p-2 rounded-lg bg-brand-on-ink/10 border border-brand-on-ink/20"
              >
                <span className="w-4 h-4 rounded bg-brand-accent text-brand-on-accent text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {index + 1}
                </span>
                <span className="flex-1 font-medium">{point}</span>
              </li>
            ))}
          </ol>

          {/* Explicit Mandatory Consent Checkbox */}
          <button
            type="button"
            role="checkbox"
            aria-checked={accepted}
            onClick={() => setAccepted((prev) => !prev)}
            className={`w-full p-2.5 rounded-xl border-2 text-right flex items-start gap-2.5 transition-colors cursor-pointer ${
              accepted
                ? 'bg-brand-canvas text-brand-ink border-brand-accent'
                : 'bg-brand-on-ink/10 text-brand-on-ink border-brand-on-ink/35 hover:border-brand-accent'
            }`}
          >
            <span
              className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                accepted
                  ? 'bg-brand-accent border-brand-ink text-brand-on-accent'
                  : 'bg-transparent border-brand-accent'
              }`}
            >
              {accepted && <Check className="w-3 h-3" strokeWidth={3} />}
            </span>
            <span className="text-[11px] font-black leading-snug">
              {SIMULATION_CONSENT_CHECKBOX_AR}
            </span>
          </button>
        </div>

        {/* Pinned Footer Buttons (Always reachable) */}
        <div className="shrink-0 px-4 py-2.5 border-t border-brand-on-ink/20 bg-brand-ink flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl border border-brand-on-ink/35 text-xs font-bold text-brand-on-ink hover:bg-brand-on-ink/15 transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!accepted}
            onClick={() => {
              if (!accepted) return;
              onConfirm();
            }}
            className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-brand-accent hover:bg-brand-canvas text-brand-on-accent text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>أوافق وأبدأ المحاكاة الآن</span>
          </button>
        </div>
      </div>
    </div>
  );
}
