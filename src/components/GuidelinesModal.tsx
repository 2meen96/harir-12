import { motion } from 'motion/react';
import { Camera, Sun, User, UploadCloud, X } from 'lucide-react';

interface GuidelinesModalProps {
  onAcknowledge: () => void;
  onCancel: () => void;
}

export default function GuidelinesModal({ onAcknowledge, onCancel }: GuidelinesModalProps) {
  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-brand-ink/80 backdrop-blur-md"
        onClick={onCancel}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="w-full max-w-lg bg-brand-canvas border-2 border-brand-ink rounded-2xl overflow-hidden shadow-2xl relative z-10"
      >
        <div className="px-6 py-4 bg-brand-ink text-brand-on-ink flex items-center justify-between">
          <div>
            <h3 className="font-serif text-2xl font-bold text-brand-on-ink">إرشادات التصوير السليم</h3>
            <p className="text-xs text-brand-on-ink/80">لضمان أدق وأوضح نتيجة محاكاة ممكنة</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl bg-brand-on-ink/15 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 sm:p-7">
          <div className="flex flex-col gap-5 mb-7">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-ink text-brand-accent-on-dark flex items-center justify-center shrink-0">
                <Sun size={19} />
              </div>
              <div>
                <h4 className="text-sm font-black text-brand-ink mb-0.5">إضاءة واضحة ومتوازنة</h4>
                <p className="text-xs text-brand-ink/75 leading-relaxed">
                  تأكدي من إضاءة الوجه بشكل جيد وواضح بدون ظلال قوية أو إضاءة خلفية ساطعة.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-ink text-brand-accent-on-dark flex items-center justify-center shrink-0">
                <Camera size={19} />
              </div>
              <div>
                <h4 className="text-sm font-black text-brand-ink mb-0.5">الوجه مقابل الكاميرا مباشرة</h4>
                <p className="text-xs text-brand-ink/75 leading-relaxed">
                  انظري مباشرة إلى الكاميرا بوضعية أمامية مستقيمة وتجنبي الزوايا الجانبية الحادة.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-ink text-brand-accent-on-dark flex items-center justify-center shrink-0">
                <User size={19} />
              </div>
              <div>
                <h4 className="text-sm font-black text-brand-ink mb-0.5">وجه خالٍ من العوائق</h4>
                <p className="text-xs text-brand-ink/75 leading-relaxed">
                  يُفضل إزالة النظارات وإبعاد خصلات الشعر التي تغطي الجبهة أو تفاصيل الوجه.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onAcknowledge}
            className="w-full lux-button-solid py-3.5 flex items-center justify-center gap-2 text-xs"
          >
            <UploadCloud size={16} />
            <span>فهمت، لنقم برفع الصورة الآن</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
