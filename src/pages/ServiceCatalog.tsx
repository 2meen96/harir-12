import { useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { UploadCloud, ArrowLeft } from 'lucide-react';
import { useCatalogs } from '../services/firebase';

const PRESETS: Record<string, { id: string; title: string; src: string }[]> = {
  'hair-color': [
    { id: 'hc-1', title: 'نحاسي غروب الشمس', src: 'https://images.unsplash.com/photo-1595476108010-b4d1f10d5e43?auto=format&fit=crop&w=400&q=80' },
    { id: 'hc-2', title: 'أشقر بلاتيني ثلجي', src: 'https://images.unsplash.com/photo-1605980776566-0486c3ac7617?auto=format&fit=crop&w=400&q=80' },
    { id: 'hc-3', title: 'أزرق منتصف الليل', src: 'https://images.unsplash.com/photo-1616683693504-3ea7e9ad6ece?auto=format&fit=crop&w=400&q=80' }
  ],
  'makeup-transfer': [
    { id: 'mu-1', title: 'أحمر كلاسيكي فاخر', src: 'https://images.unsplash.com/photo-1512496115851-a1c8f137768a?auto=format&fit=crop&w=400&q=80' },
    { id: 'mu-2', title: 'عيون سموكي درامية', src: 'https://images.unsplash.com/photo-1503236823255-94609f598e71?auto=format&fit=crop&w=400&q=80' }
  ]
};

export default function ServiceCatalog() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const customItems = useCatalogs(id);
  const fallbacks = PRESETS[id as keyof typeof PRESETS] || [];

  const combinedPresets = [
    ...customItems.map((c) => ({ id: c.id, title: c.title, src: c.imageUrl })),
    ...fallbacks
  ];

  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);

  const handleProceed = () => {
    if (selectedStyle || id === 'hair-color') {
      if (id === 'bride-journey') {
        navigate('/bride');
      } else {
        navigate('/try-on', { state: { serviceId: id, styleImage: selectedStyle || undefined } });
      }
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (id === 'bride-journey') {
          navigate('/bride');
        } else {
          navigate('/try-on', { state: { serviceId: id, styleImage: reader.result as string } });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div dir="rtl" className="flex-1 max-w-6xl mx-auto w-full px-6 py-12">
      <div className="mb-10 border-b border-brand-ink/20 pb-6">
        <span className="text-xs font-bold text-brand-accent-text block mb-2">
          لوحة الإطلالات المختارة
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-ink">
          كتالوج النماذج المرجعية
        </h2>
        <p className="text-brand-ink/75 text-sm mt-2">
          اختاري من مجموعتنا المنتقاة أو ارفعي صورتكِ المرجعية الخاصة لتطبيقها مباشرة في الاستوديو.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {combinedPresets.map((preset) => {
            const isSelected = selectedStyle === preset.src;
            return (
              <motion.div
                layoutId={preset.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                key={preset.id}
                className={`cursor-pointer group relative overflow-hidden rounded-2xl border-2 transition-all duration-300 bg-brand-ink ${
                  isSelected
                    ? 'border-brand-ink ring-4 ring-brand-accent shadow-xl opacity-100 scale-[1.01]'
                    : 'border-brand-ink/25 opacity-85 hover:opacity-100 hover:border-brand-ink'
                }`}
                onClick={() => setSelectedStyle(preset.src)}
              >
                <img
                  src={preset.src}
                  alt={preset.title}
                  className="w-full aspect-[3/4] object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-brand-ink/95 via-brand-ink/55 to-transparent">
                  <p className="font-serif text-sm font-bold text-brand-on-ink">{preset.title}</p>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="lg:col-span-1 flex flex-col gap-5">
          <div
            className="border-2 border-dashed border-brand-ink/40 hover:border-brand-ink rounded-2xl flex flex-col items-center justify-center p-8 aspect-[3/4] cursor-pointer transition-colors bg-brand-elevated text-brand-ink"
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadCloud size={34} className="mb-4 text-brand-accent-text" />
            <p className="font-black text-sm text-center mb-1.5 text-brand-ink">رفع صورة مرجعية خاصة</p>
            <p className="text-xs text-brand-ink/70 text-center">اختاري أي صورة من جهازكِ</p>
            <input type="file" hidden accept="image/*" ref={fileInputRef} onChange={handleUpload} />
          </div>

          <button
            type="button"
            disabled={!selectedStyle && id !== 'hair-color'}
            onClick={handleProceed}
            className={`lux-button-solid w-full py-3.5 flex items-center justify-center gap-2 ${
              !selectedStyle && id !== 'hair-color' ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <span>{selectedStyle ? 'المتابعة إلى الاستوديو' : id === 'hair-color' ? 'تخطي والضبط في الاستوديو' : 'المتابعة إلى الاستوديو'}</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
