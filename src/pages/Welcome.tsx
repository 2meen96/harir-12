import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Syringe, Crown, Wand2, Sparkles } from 'lucide-react';
import Interactive3DCard from '../components/Interactive3DCard';

const QUICK_DESTINATIONS = [
  {
    title: 'عيادة الفيلر والبوتوكس والخيوط',
    subtitle: 'بناء تراكمي للجرعات · نقاط ليزرية ذكية · وصفة طبية مطبوعة',
    tagAr: 'الجناح السريري',
    path: '/filler-botox',
    icon: Syringe
  },
  {
    title: 'جناح العروس المتكامل',
    subtitle: 'تنسيق الشعر · المكياج · العدسات · الطرحة الملكية',
    tagAr: 'إطلالة العروس',
    path: '/bride',
    icon: Crown
  },
  {
    title: 'التجميل التلقائي الذكي',
    subtitle: 'تحليل ملامح الوجه واقتراح 3 إطلالات متكاملة بضغطة واحدة',
    tagAr: 'تجميل فوري',
    path: '/auto-makeover',
    icon: Wand2
  },
  {
    title: 'استوديو التجميل التفاعلي',
    subtitle: 'صبغات الشعر · المكياج الاحترافي · الأظافر · العدسات',
    tagAr: 'استوديو الجمال',
    path: '/services',
    icon: Sparkles
  }
];

export default function Welcome() {
  return (
    <div dir="rtl" className="flex-1 flex flex-col justify-between bg-brand-canvas text-brand-ink transition-colors duration-300">
      {/* Main Editorial Hero */}
      <section className="max-w-[1440px] mx-auto w-full px-6 sm:px-10 lg:px-16 py-12 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-4xl flex flex-col justify-center space-y-6"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold tracking-wide text-brand-ink">
            <Sparkles className="w-4 h-4 text-brand-accent-text" />
            <span>المركز الطبي والتجميلي الرقمي المتكامل</span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span className="opacity-85">معاينة تجميلية دقيقة قبل التنفيذ</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-black leading-[1.12] tracking-tight text-brand-ink">
            اكتشفي ملامح جمالكِ المثالي{' '}
            <span className="hero-accent-highlight">بدقة سريرية ذكية</span> وهوية عصرية
          </h1>

          <p className="text-base sm:text-lg text-brand-ink/85 font-medium leading-relaxed max-w-2xl">
            منصة متكاملة تجمع بين محاكاة الإجراءات الطبية اللاجراحية بالنقاط الليزرية الذكية (الفيلر، البوتوكس، الخيوط التجميلية، وإبر النضارة) مع استوديوهات التجميل الفاخرة وجناح العروس مع الحفاظ التلقائي على هوية وملامح الوجه.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-3">
            <Link
              to="/services"
              className="lux-button-solid px-8 py-4 text-sm inline-flex items-center gap-3 whitespace-nowrap"
            >
              <span>استكشاف جميع الخدمات</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <Link
              to="/filler-botox"
              className="lux-button px-7 py-4 text-sm inline-flex items-center gap-2.5 whitespace-nowrap"
            >
              <Syringe className="w-4 h-4" />
              <span>دخول عيادة الفيلر والبوتوكس</span>
            </Link>
          </div>

          <div className="pt-8 border-t border-brand-ink/20 grid grid-cols-3 gap-6 max-w-xl">
            <div>
              <div className="text-xl sm:text-2xl font-serif font-black text-brand-ink">
                خريطة ذكية
              </div>
              <div className="text-xs font-semibold text-brand-ink/75 mt-1">
                نقاط ليزرية دقيقة للوجه
              </div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-serif font-black tabular-nums text-brand-accent-text">
                100%
              </div>
              <div className="text-xs font-semibold text-brand-ink/75 mt-1">
                حفاظ تلقائي على الهوية والملامح
              </div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-serif font-black text-brand-ink">
                تقرير طبي
              </div>
              <div className="text-xs font-semibold text-brand-ink/75 mt-1">
                وصفة سريرية جاهزة للطباعة
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Bottom 4-Column 3D Perspective Quick Navigation Strip */}
      <section className="border-t border-brand-ink/20 bg-brand-ink/5">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-8">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-xs font-extrabold tracking-wide text-brand-accent-text">
                بوابات الوصول السريع
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-black text-brand-ink mt-0.5">
                اختاري وجهتكِ التجميلية أو السريرية للبدء فوراً
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {QUICK_DESTINATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.path} to={item.path} className="block h-full">
                  <Interactive3DCard className="group h-full p-5 rounded-2xl bg-brand-elevated/80 border-2 border-brand-ink/25 hover:border-brand-ink hover:bg-brand-ink hover:text-brand-on-ink shadow-sm hover:shadow-xl flex flex-col justify-between gap-4 transition-all duration-300">
                    <div
                      className="flex items-center justify-between"
                      style={{ transform: 'translateZ(26px)' }}
                    >
                      <div className="w-10 h-10 rounded-xl bg-brand-accent border border-brand-ink flex items-center justify-center text-brand-on-accent shadow-xs">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-brand-ink/80 group-hover:text-brand-accent-on-dark transition-colors">
                          {item.tagAr}
                        </span>
                        <ArrowLeft className="w-4 h-4 text-brand-ink/70 group-hover:text-brand-accent-on-dark group-hover:-translate-x-1 transition-all" />
                      </div>
                    </div>

                    <div style={{ transform: 'translateZ(18px)' }}>
                      <h3 className="font-serif text-lg font-black text-brand-ink group-hover:text-brand-on-ink transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs font-medium text-brand-ink/80 group-hover:text-brand-on-ink/85 mt-1.5 leading-relaxed transition-colors">
                        {item.subtitle}
                      </p>
                    </div>
                  </Interactive3DCard>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
