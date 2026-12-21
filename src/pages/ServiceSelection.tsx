import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Crown, Wand2 } from 'lucide-react';
import { useOffers } from '../services/firebase';
import Interactive3DCard from '../components/Interactive3DCard';

const SERVICES = [
  {
    id: 'fillers-botox',
    title: 'عيادة الفيلر والبوتوكس والخيوط',
    badge: 'العيادة السريرية',
    img: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80',
    desc: 'محاكاة تراكمية للفيلر والبوتوكس والخيوط التجميلية مع النقاط الليزرية الذكية والوصفة الطبية.'
  },
  {
    id: 'hair-color',
    title: 'صبغات وتلوين الشعر',
    badge: 'استوديو الشعر',
    img: 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=800&q=80',
    desc: 'تجربة درجات ألوان الشعر العالمية أو مطابقة أي لون مرجعي بدقة فورية.'
  },
  {
    id: 'makeup-transfer',
    title: 'استوديو المكياج الاحترافي',
    badge: 'نقل المكياج',
    img: 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format&fit=crop&w=800&q=80',
    desc: 'نقل إطلالات المكياج الفاخرة مع التحكم في كثافة العيون والشفاه والبشرة.'
  },
  {
    id: 'nail-art',
    title: 'تصميم الأظافر والمانيكير',
    badge: 'فن الأظافر',
    img: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80',
    desc: 'معاينة ألوان وتصاميم الأظافر العصرية مباشرة قبل التنفيذ.'
  },
  {
    id: 'lenses',
    title: 'عدسات العيون التجميلية',
    badge: 'عدسات العيون',
    img: 'https://images.unsplash.com/photo-1588691512409-ecfcba2e86bb?auto=format&fit=crop&w=800&q=80',
    desc: 'تجربة درجات العدسات الطبيعية والملونة بتناغم واقعي مع إضاءة العين.'
  }
];

export default function ServiceSelection() {
  const dynamicOffers = useOffers();

  return (
    <div dir="rtl" className="flex-1 max-w-[1440px] mx-auto w-full px-6 sm:px-10 lg:px-16 py-10 md:py-14 space-y-12">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-ink/20 pb-6">
        <div>
          <div className="text-xs font-bold text-brand-accent-text mb-2">
            بوابة الخدمات التجميلية والسريرية ثلاثية الأبعاد
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-brand-ink">
            اختاري القسم المطلوب للبدء الفوري
          </h1>
        </div>
        <p className="text-sm text-brand-ink/75 max-w-md leading-relaxed">
          بطاقات تفاعلية ثلاثية الأبعاد تستجيب للمس والماوس؛ انتقلي مباشرة إلى أي عيادة أو استوديو تجميلي بنقرة واحدة.
        </p>
      </div>

      {/* 5-Service Interactive 3D Tilt Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        {SERVICES.map((service, idx) => {
          const activeOffer = dynamicOffers[service.id];
          const bypassCatalog = ['hair-color', 'makeup-transfer', 'nail-art', 'lenses'].includes(service.id);
          const serviceLink =
            service.id === 'fillers-botox'
              ? '/filler-botox'
              : bypassCatalog
                ? '/try-on'
                : `/services/${service.id}`;
          const stateData = bypassCatalog ? { serviceId: service.id } : undefined;
          const isClinic = service.id === 'fillers-botox';

          return (
            <Link to={serviceLink} state={stateData} key={service.id} className="block h-full">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05, duration: 0.35 }}
                className="h-full"
              >
                <Interactive3DCard
                  className={`group h-full flex flex-col justify-between rounded-2xl overflow-hidden border-2 transition-colors duration-300 bg-brand-elevated ${
                    isClinic
                      ? 'border-brand-ink shadow-lg'
                      : 'border-brand-ink/25 hover:border-brand-ink'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden relative bg-brand-ink">
                    <img
                      src={service.img}
                      alt={service.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/95 via-brand-ink/35 to-transparent" />
                    <div
                      className="absolute bottom-3 right-3 left-3 flex items-center justify-between gap-2 text-xs text-brand-on-ink font-bold"
                      style={{ transform: 'translateZ(20px)' }}
                    >
                      <span className="px-2.5 py-0.5 rounded-md bg-brand-accent text-brand-on-accent border border-brand-ink/40 font-black">
                        {service.badge}
                      </span>
                      {activeOffer && (
                        <span className="truncate text-brand-accent-on-dark">· {activeOffer}</span>
                      )}
                    </div>
                  </div>

                  <div
                    className="p-5 flex-1 flex flex-col justify-between gap-4"
                    style={{ transform: 'translateZ(18px)' }}
                  >
                    <div>
                      <h2 className="font-serif text-xl font-bold text-brand-ink group-hover:text-brand-accent-text transition-colors">
                        {service.title}
                      </h2>
                      <p className="text-xs text-brand-ink/80 mt-1.5 leading-relaxed">
                        {service.desc}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-brand-ink/20 flex items-center justify-between text-xs font-black text-brand-accent-text">
                      <span>{isClinic ? 'دخول العيادة المتخصصة' : 'فتح الاستوديو التفاعلي'}</span>
                      <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Interactive3DCard>
              </motion.div>
            </Link>
          );
        })}
      </div>

      {/* Featured Dual Suite 3D Tilt Banners: Bridal Journey + AI Auto Makeover */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        {/* Bridal Journey Suite */}
        <Link to="/bride" className="group block">
          <Interactive3DCard
            maxTiltDeg={6}
            className="rounded-2xl overflow-hidden border-2 border-brand-ink bg-brand-ink min-h-[280px] flex flex-col justify-end p-6 sm:p-8"
          >
            <img
              src="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80"
              alt="جناح العروس الملكي"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-[50%_30%] group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/95 via-brand-ink/65 to-brand-ink/25" />

            <div className="relative z-10 space-y-2.5 text-brand-on-ink" style={{ transform: 'translateZ(22px)' }}>
              <div className="flex items-center gap-2 text-xs text-brand-accent-on-dark font-bold">
                <Crown className="w-4 h-4" />
                <span>باقة العروس الشاملة · الجناح الملكي</span>
                {dynamicOffers['bride-journey'] && <span>· {dynamicOffers['bride-journey']}</span>}
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-on-ink">
                رحلة تجهيز العروس المتكاملة (5 مراحل)
              </h3>
              <p className="text-xs sm:text-sm text-brand-on-ink/85 max-w-xl leading-relaxed">
                صممي إطلالة زفافكِ خطوة بخطوة: لون الشعر، التسريحة، المكياج الملكي، العدسات، والطرحة في جلسة متسلسلة واحدة.
              </p>
              <div className="pt-2">
                <span className="inline-flex items-center gap-2 text-xs font-black px-5 py-2.5 rounded-full bg-brand-accent text-brand-on-accent group-hover:bg-brand-elevated transition-colors">
                  <span>بدء رحلة العروس</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </Interactive3DCard>
        </Link>

        {/* AI Auto Makeover Suite */}
        <Link to="/auto-makeover" className="group block">
          <Interactive3DCard
            maxTiltDeg={6}
            className="rounded-2xl overflow-hidden border-2 border-brand-ink bg-brand-ink min-h-[280px] flex flex-col justify-end p-6 sm:p-8"
          >
            <img
              src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1200&q=80"
              alt="التجميل التلقائي الذكي"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-[50%_30%] group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/95 via-brand-ink/65 to-brand-ink/25" />

            <div className="relative z-10 space-y-2.5 text-brand-on-ink" style={{ transform: 'translateZ(22px)' }}>
              <div className="flex items-center gap-2 text-xs text-brand-accent-on-dark font-bold">
                <Wand2 className="w-4 h-4" />
                <span>التحول الفوري الذكي · توصيات مخصصة</span>
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-on-ink">
                التجميل التلقائي الشامل بضغطة واحدة
              </h3>
              <p className="text-xs sm:text-sm text-brand-on-ink/85 max-w-xl leading-relaxed">
                ارفعي صورتكِ ليقوم النظام بتحليل أبعاد الوجه ولون البشرة وتوليد 3 إطلالات متكاملة (شعر ومكياج وتصفيف) مصممة خصيصاً لكِ.
              </p>
              <div className="pt-2">
                <span className="inline-flex items-center gap-2 text-xs font-black px-5 py-2.5 rounded-full bg-brand-accent text-brand-on-accent group-hover:bg-brand-elevated transition-colors">
                  <span>تجربة التجميل التلقائي</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </Interactive3DCard>
        </Link>
      </div>
    </div>
  );
}
