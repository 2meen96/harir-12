import React from 'react';
import { MessageSquarePlus, ShieldCheck, Check, X } from 'lucide-react';

export type SpecialNotesDomain =
  | 'medical-female'
  | 'medical-male'
  | 'makeup'
  | 'hair'
  | 'lenses'
  | 'nails'
  | 'bridal'
  | 'makeover';

interface Props {
  value: string;
  onChange: (nextValue: string) => void;
  domain: SpecialNotesDomain;
  mode?: 'generate' | 'refine';
  disabled?: boolean;
  maxLength?: number;
  titleAr?: string;
  placeholderAr?: string;
  className?: string;
}

const QUICK_SUGGESTIONS: Record<SpecialNotesDomain, string[]> = {
  'medical-female': [
    'نتيجة طبيعية وناعمة جداً',
    'التركيز على الشفة العليا فقط',
    'بدون أي تغيير في شكل الأنف',
    'رفع خفيف لطرف الحاجب',
    'تنعيم التجاعيد مع بقاء التعابير طبيعية',
  ],
  'medical-male': [
    'نتيجة رجالية طبيعية بدون مبالغة',
    'الحفاظ التام على طول اللحية والشارب',
    'تحديد الفك بدون تنعيم أنثوي',
    'بقاء الحاجب مستقيماً وأفقياً',
    'إزالة تعب تحت العين فقط',
  ],
  makeup: [
    'مكياج ناعم وطبيعي جداً',
    'تخفيف درجة لون أحمر الشفاه',
    'إبقاء لون العيون الطبيعي',
    'دمج ناعم لظلال العيون بدون حدة',
    'الحفاظ على ملامح البشرة الطبيعية',
  ],
  hair: [
    'درجة لون طبيعية ومتناسقة مع البشرة',
    'الحفاظ على طول وحجم الشعر الأصلي',
    'بدون أي تأثير على لون الوجه والمكياج',
    'لمعة صحية ناعمة وطبيعية',
  ],
  lenses: [
    'لون عدسات طبيعي جداً غير فاقع',
    'إطار ناعم حول الحدقة',
    'بدون أي تغيير في مكياج العين',
  ],
  nails: [
    'لون ناعم وأنيق بدون مبالغة',
    'لمعة طبيعية هادئة للأظافر',
    'الحفاظ التام على لون اليد والبشرة',
  ],
  bridal: [
    'إطلالة عروس راقية وناعمة جداً',
    'مكياج متوازن يبرز الملامح بدون مبالغة',
    'تخفيف درجة أحمر الشفاه قليلاً',
    'الحفاظ على شكل الأنف والحواجب الطبيعي',
  ],
  makeover: [
    'أفضل إطلالات ناعمة وطبيعية جداً',
    'ألوان دافئة متناسقة مع لون البشرة',
    'مكياج خفيف للعيون وشفاه طبيعية',
    'الحفاظ على ملامح الوجه بدون تغيير',
  ],
};

const DEFAULT_PLACEHOLDERS: Record<SpecialNotesDomain, string> = {
  'medical-female':
    'مثال: كبر الشفة العليا بشكل خفيف جداً وطبيعي بدون أوفر، ولا تغير شكل الأنف...',
  'medical-male':
    'مثال: تحديد فك رجالي خفيف وطبيعي مع بقاء اللحية والحواجب كما هي تماماً...',
  makeup:
    'مثال: خلي أحمر الشفاه أهدأ شوية، والمكياج ناعم جداً بدون تغيير لون العيون...',
  hair:
    'مثال: أريد اللون أهدأ بدرجة وطبيعي أكثر بدون التأثير على ملامح الوجه...',
  lenses:
    'مثال: درجة عسلي هادئة وطبيعية جداً تندمج مع لون العين الأصلي...',
  nails:
    'مثال: درجة وردي ناعمة بلمعة خفيفة وأنيقة على الأظافر فقط...',
  bridal:
    'مثال: مكياج عروس ناعم يبرز العيون مع شفاه نيود هادئة بدون مبالغة...',
  makeover:
    'مثال: أفضل ألوان ناعمة تناسب السهرات الهادئة بدون مكياج ثقيل...',
};

export default function SpecialNotesField({
  value,
  onChange,
  domain,
  mode = 'generate',
  disabled = false,
  maxLength = 280,
  titleAr,
  placeholderAr,
  className = '',
}: Props) {
  const suggestions = QUICK_SUGGESTIONS[domain] || QUICK_SUGGESTIONS['medical-female'];
  const resolvedPlaceholder =
    placeholderAr ||
    (mode === 'refine'
      ? 'اكتب التعديل الدقيق الذي تريده بأي لهجة (مثال: خفف النتيجة شوية، ركز على الشفة العليا فقط)...'
      : DEFAULT_PLACEHOLDERS[domain]);

  const resolvedTitle =
    titleAr || (mode === 'refine' ? 'ملاحظات خاصة للتعديل' : 'ملاحظات خاصة');

  const isSuggestionIncluded = (chip: string) => value.includes(chip);

  const toggleSuggestion = (chip: string) => {
    if (disabled) return;
    if (isSuggestionIncluded(chip)) {
      const cleaned = value
        .replace(chip, '')
        .replace(/\s*[،,]\s*[،,]\s*/g, '، ')
        .replace(/^\s*[،,]\s*|\s*[،,]\s*$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      onChange(cleaned);
      return;
    }

    const base = value.trim();
    const next = base ? `${base}، ${chip}` : chip;
    if (next.length <= maxLength) {
      onChange(next);
    }
  };

  return (
    <div
      dir="rtl"
      className={`w-full rounded-xl border border-brand-ink/35 bg-brand-elevated/70 p-4 space-y-3 text-right transition-colors duration-300 ${className}`}
    >
      {/* Header Row: Clean Unboxed Metadata */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquarePlus className="w-4 h-4 text-brand-accent-text shrink-0" />
          <span className="text-xs sm:text-sm font-black text-brand-ink truncate">
            {resolvedTitle}
          </span>
          <span aria-hidden="true" className="text-brand-ink/40 text-xs">
            ·
          </span>
          <span className="text-[11px] font-bold text-brand-ink/75 whitespace-nowrap shrink-0">
            اختياري
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {value.trim().length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-brand-ink hover:bg-brand-ink hover:text-brand-on-ink transition-colors cursor-pointer whitespace-nowrap"
              title="مسح الملاحظات"
            >
              <X className="w-3.5 h-3.5" />
              <span>مسح</span>
            </button>
          )}
          <span className="text-[11px] font-mono tabular-nums text-brand-ink/75">
            {value.length}/{maxLength}
          </span>
        </div>
      </div>

      {/* Quick Safe Interactive Suggestion Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {suggestions.map((chip) => {
          const active = isSuggestionIncluded(chip);
          return (
            <button
              key={chip}
              type="button"
              disabled={disabled}
              onClick={() => toggleSuggestion(chip)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                active
                  ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-sm'
                  : 'bg-brand-ink text-brand-on-ink border-brand-ink hover:bg-brand-accent hover:text-brand-on-accent'
              }`}
            >
              {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span>{chip}</span>
            </button>
          );
        })}
      </div>

      {/* Free-Text Input Area */}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, maxLength))}
        placeholder={resolvedPlaceholder}
        disabled={disabled}
        maxLength={maxLength}
        rows={2}
        className="w-full rounded-lg border border-brand-ink/40 bg-brand-canvas px-3.5 py-2.5 text-xs sm:text-sm font-medium text-brand-ink placeholder-brand-ink/55 focus:outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand-accent/60 resize-none transition-colors disabled:opacity-60 leading-relaxed"
      />

      {/* Quiet Anti-Distortion Reassurance Line */}
      <div className="flex items-start gap-2 text-[11px] text-brand-ink/80 leading-relaxed">
        <ShieldCheck className="w-3.5 h-3.5 text-brand-accent-text shrink-0 mt-0.5" />
        <span>
          تُحلَّل ملاحظاتك وتُدمج تلقائياً بصياغة متوازنة تحافظ على ملامح الوجه وحدود المناطق بدون أي تشويه — ويمكنك تركها فارغة تماماً.
        </span>
      </div>
    </div>
  );
}
