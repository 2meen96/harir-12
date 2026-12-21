import { ShieldAlert } from 'lucide-react';

interface SimulationDisclaimerBannerProps {
  compact?: boolean;
  className?: string;
}

export const SIMULATION_DISCLAIMER_TITLE_AR = 'إخلاء مسؤولية التطبيق والعيادة';

export const SIMULATION_DISCLAIMER_SUBTITLE_AR =
  'محاكاة تقريبية قريبة من الواقع · ليست ضماناً 100%';

export const SIMULATION_DISCLAIMER_POINTS_AR = [
  'الصورة المُولَّدة بالذكاء الاصطناعي هي محاكاة رقمية تقريبية تمنح تصوراً قريباً من الواقع بنسبة تقديرية لأغراض الاستشارة فقط، ولا تمثل ضماناً لتطابق النتيجة الفعلية بنسبة 100%.',
  'تختلف النتيجة الحقيقية من شخص لآخر تبعاً لطبيعة الأنسجة، استجابة البشرة أو الشعر، البنية التشريحية الفردية، وعوامل الشفاء الخاصة بكل مراجع.',
  'يُخلي كلٌّ من التطبيق والعيادة (المركز) مسؤوليتهما القانونية والفنية الكاملة عن أي فروقات محتملة بين هذه المحاكاة التوضيحية والنتيجة النهائية بعد الإجراء، ويُعتمد الكشف والتقييم المباشر مع الطبيب أو المختص كمرجع أساسي قبل التنفيذ.'
];

export const SIMULATION_DISCLAIMER_TEXT_AR = SIMULATION_DISCLAIMER_POINTS_AR.join(' ');

export const SIMULATION_CONSENT_CHECKBOX_AR =
  'أقرّ بأنني قرأت وأتفهم أن نتيجة المحاكاة تقريبية قريبة من الواقع فقط وليست مضمونة بنسبة 100%، وأوافق على إخلاء مسؤولية التطبيق والعيادة واعتماد التقييم المباشر مع المختص.';

export default function SimulationDisclaimerBanner({
  compact = false,
  className = ''
}: SimulationDisclaimerBannerProps) {
  return (
    <div
      dir="rtl"
      role="note"
      aria-label={SIMULATION_DISCLAIMER_TITLE_AR}
      className={`w-full rounded-xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent shadow-md select-text transition-colors duration-300 ${
        compact ? 'p-3' : 'p-3.5 sm:p-4'
      } ${className}`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <div className="w-8 h-8 rounded-lg bg-brand-accent text-brand-on-accent flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
          <ShieldAlert className="w-4.5 h-4.5" strokeWidth={2.4} />
        </div>
        <div className="flex-1 min-w-0 space-y-1 text-right">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-[13px] font-black text-brand-accent-on-dark tracking-tight">
              {SIMULATION_DISCLAIMER_TITLE_AR}
            </h4>
            <span className="text-[10px] font-bold text-brand-on-ink/85">
              {SIMULATION_DISCLAIMER_SUBTITLE_AR}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs leading-relaxed text-brand-on-ink font-medium">
            {SIMULATION_DISCLAIMER_TEXT_AR}
          </p>
        </div>
      </div>
    </div>
  );
}
