import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { UploadCloud, Sparkles, ArrowRight, Download } from 'lucide-react';
import { useAuth } from '../services/firebase';
import ImageComparisonSlider from '../components/ImageComparisonSlider';
import {
  autoMakeoverMultipleSuggestions,
  simulateAR,
  harmonizeSpecialNote,
  buildGuardedSpecialNotesPromptBlock
} from '../services/ai';
import CropModal from '../components/CropModal';
import SpecialNotesField from '../components/SpecialNotesField';
import ImageModelSelector from '../components/ImageModelSelector';
import SimulationConsentModal from '../components/SimulationConsentModal';
import { useSimulationConsent } from '../hooks/useSimulationConsent';
import { downloadResultImage } from '../utils/downloadImage';
import { smartAutoCropPortrait } from '../utils/smartFaceCrop';

export default function AutoMakeover() {
  const { user } = useAuth();

  const [targetImage, setTargetImage] = useState<string | null>(null);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);

  const [resultImages, setResultImages] = useState<{ style: string; image: string }[] | null>(null);
  const [selectedResultIndex, setSelectedResultIndex] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('');
  const progressInterval = useRef<NodeJS.Timeout | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [specialNotes, setSpecialNotes] = useState('');
  const {
    isConsentOpen,
    requireConsent,
    handleConfirmConsent,
    handleCancelConsent
  } = useSimulationConsent();

  const handleUploadRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawUrl = reader.result as string;
        if (!rawUrl) return;
        const smartRes = await smartAutoCropPortrait(rawUrl, { maxDim: 1400, quality: 0.9 });
        setImageToCrop(smartRes.imageBase64);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const processAutoMakeover = async () => {
    setErrorMsg(null);
    if (!targetImage || !user) {
      if (!user) setErrorMsg('يرجى تسجيل الدخول أولاً لإجراء المحاكاة التجميلية الذكية.');
      return;
    }

    setLoading(true);
    setProgress(0);
    setLoadingMessage('جاري تحليل ملامح الوجه علمياً...');

    progressInterval.current = setInterval(() => {
      setProgress((prev) => Math.min(prev + Math.random() * 5 + 1, 95));
    }, 600);

    try {
      let guardedNotesBlock = '';
      if (specialNotes.trim()) {
        setLoadingMessage('جاري مواءمة ملاحظاتكِ الخاصة بدقة لمنع التشويه...');
        const harmonizedNote = await harmonizeSpecialNote({
          rawNote: specialNotes,
          serviceContext: 'AI Auto Makeover (makeup, hair styling, hair color)',
          mode: 'generate'
        });
        guardedNotesBlock = buildGuardedSpecialNotesPromptBlock(harmonizedNote);
      }

      setLoadingMessage('جاري تحليل ملامح الوجه علمياً...');
      const analysisPrompts = await autoMakeoverMultipleSuggestions(targetImage, specialNotes);

      setLoadingMessage('تم الانتهاء من التحليل. جاري توليد الإطلالات...');
      setProgress(50);

      const initialResults = analysisPrompts.map((style) => ({ style, image: '' }));
      setResultImages(initialResults);
      setLoading(false);

      const generateForPrompt = async (prompt: string, index: number) => {
        try {
          const res = await simulateAR(
            targetImage,
            null,
            `CRITICAL INSTRUCTION: Analyze the Target User Image and automatically apply a full makeover according to scientific beauty standards. This includes full makeup, hair styling, and hair color adjustment. Use the following AI analysis for reference: ${prompt}${guardedNotesBlock}`,
            'general'
          );
          setResultImages((prev) => {
            if (!prev) return prev;
            const updated = [...prev];
            updated[index] = { ...updated[index], image: res };
            return updated;
          });
        } catch (err) {
          console.error('Failed to generate option', index, err);
        }
      };

      for (let i = 0; i < analysisPrompts.length; i++) {
        await generateForPrompt(analysisPrompts[i], i);
        if (i < analysisPrompts.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 8000));
        }
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e?.message || 'تعذر توليد الإطلالات حالياً، يرجى المحاولة مرة أخرى.');
    } finally {
      if (progressInterval.current) clearInterval(progressInterval.current);
      setLoading(false);
      setProgress(0);
    }
  };

  const handleReset = () => {
    setResultImages(null);
    setSelectedResultIndex(null);
    setSpecialNotes('');
  };

  return (
    <div dir="rtl" className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 md:py-16">
      <div className="mb-12 text-center space-y-3">
        <span className="text-xs font-bold text-brand-accent-text block">
          التحول التجميلي الفوري بضغطة واحدة
        </span>
        <h1 className="font-serif text-4xl md:text-5xl font-bold text-brand-ink">
          التجميل التلقائي <span className="hero-accent-highlight">الشامل</span>
        </h1>
        <p className="text-sm text-brand-ink/75 max-w-xl mx-auto leading-relaxed">
          ارفعي صورتكِ ليقوم النظام بتحليل ملامح الوجه ولون البشرة وتوليد 3 إطلالات متكاملة ومتناسقة تشمل المكياج وتصفيف ولون الشعر.
        </p>
      </div>

      {errorMsg && (
        <div className="w-full max-w-lg mx-auto bg-brand-ink text-brand-on-ink border-2 border-brand-accent text-xs font-bold p-4 text-center rounded-xl mb-8">
          {errorMsg}
        </div>
      )}

      {imageToCrop && (
        <CropModal
          imageSrc={imageToCrop}
          onCropComplete={(croppedImage) => {
            setTargetImage(croppedImage);
            setImageToCrop(null);
          }}
          onCropCancel={() => setImageToCrop(null)}
        />
      )}

      <div className="w-full">
        {loading ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-20"
          >
            <div className="w-12 h-12 border-2 border-brand-ink/20 border-t-brand-ink rounded-full animate-spin mb-6" />
            <p className="text-xs font-bold text-brand-ink mb-4">{loadingMessage}</p>
            <div className="w-64 h-1.5 bg-brand-ink/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-ink transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </motion.div>
        ) : !resultImages ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-8"
          >
            <div
              className={`relative w-64 h-64 border-2 border-dashed ${
                targetImage ? 'border-brand-ink' : 'border-brand-ink/40 hover:border-brand-ink'
              } rounded-full flex flex-col items-center justify-center bg-brand-elevated overflow-hidden group cursor-pointer transition-colors shadow-lg`}
            >
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadRef}
                className="absolute inset-0 opacity-0 cursor-pointer z-20"
              />
              {targetImage ? (
                <>
                  <div className="absolute inset-0 bg-brand-ink/65 z-10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-xs font-black text-brand-on-ink">تغيير الصورة</span>
                  </div>
                  <img src={targetImage} alt="الصورة المرفوعة" className="w-full h-full object-cover" />
                </>
              ) : (
                <div className="flex flex-col items-center text-brand-ink/80 group-hover:text-brand-ink transition-colors">
                  <UploadCloud size={34} className="mb-3 text-brand-accent-text" />
                  <span className="text-xs font-black text-center px-4">ارفعي صورتكِ هنا</span>
                  <span className="text-[11px] text-brand-ink/65 mt-1">صورة أمامية واضحة</span>
                </div>
              )}
            </div>

            <div className="w-full max-w-2xl space-y-4">
              <ImageModelSelector estimatedImageCount={3} disabled={loading} />
              <SpecialNotesField
                value={specialNotes}
                onChange={setSpecialNotes}
                domain="makeover"
                mode="generate"
                disabled={loading}
              />
            </div>

            <button
              type="button"
              onClick={() =>
                requireConsent(targetImage, () => {
                  void processAutoMakeover();
                })
              }
              disabled={!targetImage}
              className={`mt-2 lux-button-solid py-4 px-12 flex justify-center items-center gap-2 ${
                !targetImage ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <Sparkles size={16} />
              <span>ابدئي التجميل التلقائي الآن</span>
            </button>
          </motion.div>
        ) : selectedResultIndex !== null ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-8"
          >
            <div className="w-full max-w-4xl flex justify-between items-center border-b border-brand-ink/20 pb-4">
              <button
                type="button"
                onClick={() => setSelectedResultIndex(null)}
                className="text-xs font-black text-brand-ink hover:text-brand-accent-text transition-colors flex items-center gap-2 cursor-pointer"
              >
                <ArrowRight size={15} />
                <span>العودة إلى الإطلالات الثلاث</span>
              </button>
              <span className="text-xs font-black px-3 py-1 rounded-full bg-brand-ink text-brand-on-ink">
                الإطلالة #{selectedResultIndex + 1}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center w-full max-w-[540px] mx-auto">
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full p-5 bg-brand-ink text-brand-on-ink border border-brand-ink rounded-2xl mb-6 shadow-md"
              >
                <h4 className="text-xs font-black text-brand-accent-on-dark flex items-center gap-2 mb-2">
                  <Sparkles size={14} />
                  <span>التحليل التجميلي الذكي للإطلالة</span>
                </h4>
                <p className="text-xs text-brand-on-ink/90 leading-relaxed">
                  {resultImages[selectedResultIndex].style}
                </p>
              </motion.div>
              <ImageComparisonSlider
                beforeImage={targetImage!}
                afterImage={resultImages[selectedResultIndex].image}
                isLoading={false}
                loadingProgress={100}
                loadingMessage=""
                disableLiveBlend={true}
                downloadFileName={`auto-makeover-option-${selectedResultIndex + 1}`}
                bookingContext={{
                  serviceType: 'auto-makeover',
                  serviceTitleAr: 'التجميل التلقائي بالذكاء الاصطناعي',
                  consultationSummary: `الإطلالة المختارة (خيار #${selectedResultIndex + 1}): ${resultImages[selectedResultIndex].style}${
                    specialNotes.trim() ? `\nملاحظات خاصة: ${specialNotes.trim()}` : ''
                  }`
                }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center gap-10"
          >
            <h3 className="text-2xl font-serif font-bold text-brand-ink">
              اختاري الإطلالة المفضلة لمعاينتها بالتفصيل
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7 w-full max-w-5xl mx-auto">
              {resultImages.map((result, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className={`flex flex-col rounded-2xl overflow-hidden bg-brand-elevated border-2 border-brand-ink/25 hover:border-brand-ink transition-all shadow-md ${
                    result.image ? 'cursor-pointer group' : ''
                  }`}
                  onClick={() => result.image && setSelectedResultIndex(idx)}
                >
                  <div className="w-full aspect-[3/4] overflow-hidden relative bg-brand-ink flex flex-col items-center justify-center">
                    {result.image ? (
                      <>
                        <img
                          src={result.image}
                          alt={`إطلالة ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-brand-ink/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="px-5 py-2.5 rounded-full bg-brand-accent text-brand-on-accent border border-brand-ink text-xs font-black shadow-lg">
                            عرض التفاصيل والمقارنة
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadResultImage(result.image, `auto-makeover-option-${idx + 1}`);
                          }}
                          className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 backdrop-blur-md text-[11px] font-black shadow-lg transition-all cursor-pointer"
                          title="تحميل هذه الإطلالة"
                        >
                          <Download size={13} />
                          <span>تحميل الصورة</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full text-center px-4">
                        <div className="w-8 h-8 border-2 border-brand-on-ink/25 border-t-brand-accent rounded-full animate-spin mb-4" />
                        <span className="text-xs font-bold text-brand-on-ink animate-pulse">
                          جاري توليد الإطلالة {idx + 1}...
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 text-center space-y-1.5">
                    <span className="text-xs font-black text-brand-accent-text block">
                      إطلالة {idx + 1}
                    </span>
                    <p className="text-xs text-brand-ink/80 line-clamp-3 leading-relaxed">
                      {result.style}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="lux-button py-3 px-8 text-xs font-black mt-4"
            >
              تجربة صورة أخرى
            </button>
          </motion.div>
        )}
      </div>

      <SimulationConsentModal
        isOpen={isConsentOpen}
        onConfirm={handleConfirmConsent}
        onCancel={handleCancelConsent}
      />
    </div>
  );
}
