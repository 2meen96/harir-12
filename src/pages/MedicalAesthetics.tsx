import { Suspense, lazy, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UploadCloud,
  CheckCircle2,
  Fingerprint,
  Sparkles,
  Wand2,
  Bookmark,
  Check,
  Download,
  ArrowRight
} from 'lucide-react';
import {
  analyzeFacialProportions,
  simulateAR,
  FacialAssessment,
  validateClinicalImage,
  harmonizeSpecialNote,
  buildGuardedSpecialNotesPromptBlock
} from '../services/ai';
import { useAuth, saveTryOn } from '../services/firebase';
import ImageComparisonSlider from '../components/ImageComparisonSlider';
import SimulationDisclaimerBanner from '../components/SimulationDisclaimerBanner';
import SimulationConsentModal from '../components/SimulationConsentModal';
import SpecialNotesField from '../components/SpecialNotesField';
import ImageModelSelector from '../components/ImageModelSelector';
import { useSimulationConsent } from '../hooks/useSimulationConsent';
import { Link } from 'react-router-dom';
import { downloadResultImage } from '../utils/downloadImage';
import { VisualFaceMap } from '../components/VisualFaceMap';
import { smartAutoCropPortrait } from '../utils/smartFaceCrop';

const VolumetricScanner = lazy(() =>
  import('../components/VolumetricScanner').then((m) => ({ default: m.VolumetricScanner }))
);

export default function MedicalAesthetics() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'selection' | 'analysis'>('selection');

  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [angleImage, setAngleImage] = useState<string | null>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [imagesConfirmed, setImagesConfirmed] = useState(false);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [validatingImage, setValidatingImage] = useState(false);
  const [treatmentPlan, setTreatmentPlan] = useState<FacialAssessment | null>(null);
  const [finalImage, setFinalImage] = useState<string | null>(null);
  const [editHistory, setEditHistory] = useState<string[]>([]);

  const [ageBracket, setAgeBracket] = useState('30-39');
  const [skinThickness, setSkinThickness] = useState('Average');
  const [primaryGoal, setPrimaryGoal] = useState('Volume Restoration');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedArea, setSelectedArea] = useState('lips');
  const [selectedVolume, setSelectedVolume] = useState('0.5');
  const [selectedMaterial, setSelectedMaterial] = useState('Hyaluronic Acid (e.g. Juvederm/Restylane)');
  const [loadingCustom, setLoadingCustom] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [viewMode, setViewMode] = useState<'2D' | '3D'>('2D');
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
        setBaseImage(smartRes.imageBase64);
        setTreatmentPlan(null);
        setFinalImage(null);
        setEditHistory([]);
        setSaveSuccess(false);
        setSpecialNotes('');
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleAngleUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string | null>>
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setter(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const processFacialAnalysis = async (force: boolean = false) => {
    if (!user) {
      setErrorMsg('يرجى تسجيل الدخول أولاً لإجراء التحليل الطبي والمحاكاة السريرية.');
      return;
    }
    if (!baseImage) return;

    setValidatingImage(true);
    setLoadingAnalysis(false);
    setErrorMsg(null);
    setSaveSuccess(false);

    try {
      let qualityCheck = { isValid: true, issues: [] as string[], instruction: '' };
      if (!force) {
        qualityCheck = await validateClinicalImage(baseImage);
      }
      setValidatingImage(false);

      if (!qualityCheck.isValid) {
        setErrorMsg(`ملاحظة حول جودة الصورة السريرية: ${qualityCheck.issues.join('، ')}. ${qualityCheck.instruction}`);
        return;
      }

      setLoadingAnalysis(true);

      const imagesToAnalyze = [baseImage, angleImage, profileImage].filter(Boolean) as string[];
      const plan = await analyzeFacialProportions(imagesToAnalyze, {
        ageBracket,
        skinThickness,
        primaryGoal
      });

      setTreatmentPlan(plan);

      const harmonizedNote = specialNotes.trim()
        ? await harmonizeSpecialNote({
            rawNote: specialNotes,
            serviceContext:
              'Clinical Golden Ratio facial aesthetic assessment & non-surgical dermal filler/botox simulation',
            allowedZones: plan.treatments,
            gender: 'female',
            mode: 'generate'
          })
        : null;
      const guardedNotesBlock = buildGuardedSpecialNotesPromptBlock(harmonizedNote);

      const prompt = `CLINICAL MANDATE: Generate a high-fidelity, PHOTOREALISTIC clinical "after" image matching this exact treatment plan: ${plan.treatments.join(', ')}.
          RULES FOR STRICT REALISM:
          1. ZERO bone or cranial structure changes. You are ONLY injecting dermal filler (soft tissue volume) and Botox (muscle relaxation).
          2. Maintain exact original lighting, skin texture, pores, blemishes, facial hair, and background. Do NOT airbrush, smoothen over, or apply any "beauty filters".
          3. The result must look like a raw, unedited photograph taken 2 weeks post-procedure in a real medical clinic.
          4. The volume changes MUST be anatomically possible and realistic. Provide a 100% realistic representation of the patient's achievable non-surgical outcome.${guardedNotesBlock}`;

      const visualResult = await simulateAR(baseImage, undefined, prompt);
      setFinalImage(visualResult);
      setEditHistory([visualResult]);
    } catch (err: any) {
      const errorString = err?.message?.toLowerCase() || '';
      let friendlyMsg = err.message || 'تعذر تحليل الوجه أو توليد النتيجة حالياً.';
      if (
        errorString.includes('api key') ||
        errorString.includes('unauthorized') ||
        errorString.includes('401') ||
        err?.status === 401
      ) {
        friendlyMsg = 'تعذر التحقق من مفتاح الخدمة، يرجى المحاولة لاحقاً.';
      } else if (errorString.includes('quota') || errorString.includes('429') || err?.status === 429) {
        friendlyMsg = 'تم بلوغ الحد المؤقت للخدمة، يرجى المحاولة بعد قليل.';
      }
      setErrorMsg(friendlyMsg);
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const processCustomUpdate = async () => {
    if (!baseImage) return;

    setLoadingCustom(true);
    setErrorMsg(null);
    setSaveSuccess(false);
    try {
      const isBotox =
        selectedArea.toLowerCase().includes('botox') ||
        selectedArea.toLowerCase().includes('brow lift');

      let volumeDescription = '';
      if (!isBotox) {
        const vol = parseFloat(selectedVolume);
        if (vol <= 0.5)
          volumeDescription =
            'a very subtle, natural hydration effect. Slight plumping, smoothing of fine lines, barely noticeable size increase';
        else if (vol <= 1.0)
          volumeDescription =
            'a noticeable volume increase. Enhanced borders, moderate projection, visibly fuller but still natural';
        else if (vol <= 1.5)
          volumeDescription =
            'a significant volume increase. Very full appearance, strong projection, highly noticeable augmentation';
        else
          volumeDescription =
            'a dramatic and extreme volume increase! Maximum fullness, highly visible physical expansion and projection of the soft tissue, visually much larger';
      }

      const injectionText = isBotox
        ? `Inject precise Botox to the "${selectedArea}" for a subtle medical relaxation/lift. Show a slight, realistic elevation of the outer brow arch for a more lifted appearance while softening dynamic wrinkles.`
        : `Apply "${selectedVolume}cc" of ${selectedMaterial} dermal filler to the "${selectedArea}". Visually, THIS IS CRITICAL: Create ${volumeDescription} in the "${selectedArea}". MAKE SURE THE PHYSICAL SIZE CHANGE IS OBVIOUS in the image based on this description!`;

      const harmonizedNote = specialNotes.trim()
        ? await harmonizeSpecialNote({
            rawNote: specialNotes,
            serviceContext: isBotox
              ? 'Targeted clinical Botox relaxation'
              : `Targeted dermal filler (${selectedVolume}cc)`,
            allowedZones: [selectedArea],
            gender: 'female',
            mode: 'refine'
          })
        : null;
      const guardedNotesBlock = buildGuardedSpecialNotesPromptBlock(harmonizedNote);

      const prompt = `CLINICAL MANDATE: ${injectionText}
          RULES FOR STRICT REALISM:
          1. This is a non-surgical clinical procedure. NO bone changes. NO cranial/eye/nose shape changes.
          2. Maintain exact original lighting, skin imperfections, pores, and background. ZERO airbrushing, smoothing, or beauty filters.
          3. ${
            isBotox
              ? 'The muscle relaxation must look completely natural and anatomically accurate.'
              : 'The added volume must be physically apparent in the image. Do not ignore the volume request. The specified area MUST look physically larger/projected according to the requested amount.'
          }
          4. Preserve the patient's unique identity perfectly. The image MUST look like a raw clinical photograph, retaining all natural skin textures.${guardedNotesBlock}`;

      const imageToProcess = finalImage || baseImage;
      const visualResult = await simulateAR(imageToProcess, undefined, prompt);
      setFinalImage(visualResult);
      setEditHistory((prev) => [...prev, visualResult]);
    } catch (err: any) {
      const errorString = err?.message?.toLowerCase() || '';
      let friendlyMsg = err.message || 'تعذر تنفيذ التعديل المخصص حالياً.';
      if (errorString.includes('quota') || errorString.includes('429') || err?.status === 429) {
        friendlyMsg = 'تم بلوغ الحد المؤقت للخدمة، يرجى المحاولة بعد قليل.';
      }
      setErrorMsg(friendlyMsg);
    } finally {
      setLoadingCustom(false);
    }
  };

  const handleSaveSimulation = async () => {
    if (!user || !baseImage || !finalImage) return;

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await saveTryOn(user.uid, 'medical-aesthetics', baseImage, '', finalImage);
      setSaveSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'تعذر حفظ المحاكاة حالياً.');
      setSaveSuccess(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div dir="rtl" className="flex-1 max-w-7xl mx-auto w-full px-6 py-12">
      <div className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-5 border-b border-brand-ink/20 pb-6">
        <div>
          <span className="text-xs font-bold text-brand-accent-text block mb-2">
            العلوم السريرية والتجميل الطبي غير الجراحي
          </span>
          <h1 className="font-serif text-4xl md:text-5xl font-bold text-brand-ink">
            التحليل الطبي <span className="hero-accent-highlight">بالنسبة الذهبية</span>
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-brand-ink/75 max-w-md leading-relaxed">
          تحسينات سريرية دقيقة: اختاري التعديل المباشر من عيادة الفيلر أو دعِي النظام يحلل أبعاد وجهكِ ويقترح خطة تجميل متكاملة.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {/* MODE SELECTION SCREEN */}
        {activeTab === 'selection' && (
          <motion.div
            key="selection"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8"
          >
            {/* Specific Try-On Path */}
            <div className="group relative flex flex-col items-center text-center p-10 rounded-2xl border-2 border-brand-ink/25 bg-brand-elevated hover:border-brand-ink transition-all duration-300 shadow-md">
              <div className="w-16 h-16 rounded-2xl bg-brand-ink text-brand-accent-on-dark flex items-center justify-center mb-6">
                <Sparkles size={26} />
              </div>

              <h3 className="font-serif text-2xl font-bold mb-3 text-brand-ink">
                التعديل السريري الموجه
              </h3>
              <p className="text-xs sm:text-sm text-brand-ink/80 leading-relaxed max-w-sm mb-8">
                تعرّفي مباشرة على أشكال الشفاه وتحديد الفك والوجنات وجرّبيها فورياً عبر عيادة الفيلر والبوتوكس التفاعلية.
              </p>

              <Link to="/filler-botox" className="lux-button-solid">
                دخول عيادة الفيلر والبوتوكس
              </Link>
            </div>

            {/* Auto Analysis Path */}
            <div className="group relative flex flex-col items-center text-center p-10 rounded-2xl border-2 border-brand-ink bg-brand-ink text-brand-on-ink transition-all duration-300 shadow-xl">
              <div className="w-16 h-16 rounded-2xl bg-brand-accent text-brand-on-accent flex items-center justify-center mb-6">
                <Fingerprint size={26} />
              </div>

              <h3 className="font-serif text-2xl font-bold mb-3 text-brand-on-ink">
                فحص النسبة الذهبية الشامل
              </h3>
              <p className="text-xs sm:text-sm text-brand-on-ink/85 leading-relaxed max-w-sm mb-8">
                دعِي الذكاء الطبي يمسح هندسة الوجه من 3 زوايا ويقترح خارطة علاجية مخصصة لتحقيق أقصى تناسق وتوازن طبيعي.
              </p>

              <button
                type="button"
                onClick={() => setActiveTab('analysis')}
                className="px-8 py-3 rounded-full bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black transition-colors cursor-pointer"
              >
                بدء المسح والتحليل السريري
              </button>
            </div>
          </motion.div>
        )}

        {/* ANALYSIS INTERFACE */}
        {activeTab === 'analysis' && (
          <motion.div
            key="analysis"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setActiveTab('selection')}
              className="text-xs font-bold text-brand-ink/75 hover:text-brand-ink mb-6 flex items-center gap-2 self-start cursor-pointer"
            >
              <ArrowRight size={15} />
              <span>العودة إلى اختيار الوضع</span>
            </button>

            {!imagesConfirmed ? (
              <div className="flex flex-col items-center w-full max-w-4xl px-2">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-2 text-brand-ink">
                  إعداد الصور السريرية متعددة الزوايا
                </h2>
                <p className="text-xs sm:text-sm text-brand-ink/75 mb-8 max-w-lg text-center">
                  ارفعي حتى 3 زوايا قياسية لتفعيل التحليل الحجمي ثلاثي الأبعاد وتقييم خط البروفايل بدقة.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mb-8">
                  {/* Frontal */}
                  <div
                    className={`relative group cursor-pointer w-full max-w-[280px] mx-auto aspect-[3/4] rounded-2xl overflow-hidden border-2 border-dashed transition-all flex flex-col items-center justify-center shadow-md ${
                      baseImage
                        ? 'border-brand-ink bg-brand-elevated'
                        : 'border-brand-ink/40 bg-brand-elevated hover:border-brand-ink'
                    }`}
                  >
                    {baseImage ? (
                      <>
                        <img src={baseImage} alt="زاوية أمامية" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setBaseImage(null);
                          }}
                          className="absolute inset-0 bg-brand-ink/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-brand-on-ink z-10 cursor-pointer"
                        >
                          <span className="text-xs font-black">إزالة الصورة</span>
                        </button>
                      </>
                    ) : (
                      <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer p-4 text-center">
                        <Fingerprint size={32} className="mb-3 text-brand-accent-text" />
                        <p className="font-serif text-lg font-bold mb-1 text-brand-ink">صورة أمامية</p>
                        <p className="text-xs text-brand-ink/70">زاوية 0° · مطلوبة</p>
                        <input type="file" className="hidden" accept="image/*" onChange={handleUploadRef} />
                      </label>
                    )}
                  </div>

                  {/* 45-Degree */}
                  <div
                    className={`relative group cursor-pointer w-full max-w-[280px] mx-auto aspect-[3/4] rounded-2xl overflow-hidden border-2 border-dashed transition-all flex flex-col items-center justify-center shadow-md ${
                      angleImage
                        ? 'border-brand-ink bg-brand-elevated'
                        : 'border-brand-ink/40 bg-brand-elevated hover:border-brand-ink'
                    }`}
                  >
                    {angleImage ? (
                      <>
                        <img src={angleImage} alt="زاوية 45 درجة" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setAngleImage(null)}
                          className="absolute inset-0 bg-brand-ink/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-brand-on-ink cursor-pointer"
                        >
                          <span className="text-xs font-black">إزالة الصورة</span>
                        </button>
                      </>
                    ) : (
                      <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer p-4 text-center">
                        <UploadCloud size={26} className="mb-3 text-brand-accent-text" />
                        <p className="font-serif text-lg font-bold mb-1 text-brand-ink">زاوية مائلة</p>
                        <p className="text-xs text-brand-ink/70">زاوية 45° · اختيارية</p>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => handleAngleUpload(e, setAngleImage)}
                        />
                      </label>
                    )}
                  </div>

                  {/* 90-Degree */}
                  <div
                    className={`relative group cursor-pointer w-full max-w-[280px] mx-auto aspect-[3/4] rounded-2xl overflow-hidden border-2 border-dashed transition-all flex flex-col items-center justify-center shadow-md ${
                      profileImage
                        ? 'border-brand-ink bg-brand-elevated'
                        : 'border-brand-ink/40 bg-brand-elevated hover:border-brand-ink'
                    }`}
                  >
                    {profileImage ? (
                      <>
                        <img src={profileImage} alt="بروفايل جانبي" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setProfileImage(null)}
                          className="absolute inset-0 bg-brand-ink/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-brand-on-ink cursor-pointer"
                        >
                          <span className="text-xs font-black">إزالة الصورة</span>
                        </button>
                      </>
                    ) : (
                      <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer p-4 text-center">
                        <UploadCloud size={26} className="mb-3 text-brand-accent-text" />
                        <p className="font-serif text-lg font-bold mb-1 text-brand-ink">بروفايل جانبي</p>
                        <p className="text-xs text-brand-ink/70">زاوية 90° · اختيارية</p>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => handleAngleUpload(e, setProfileImage)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!baseImage}
                  onClick={() => setImagesConfirmed(true)}
                  className={`lux-button-solid shadow-xl flex items-center gap-2.5 justify-center w-full max-w-sm py-3.5 ${
                    !baseImage ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  <CheckCircle2 size={16} />
                  <span>المتابعة إلى إعداد التقييم السريري</span>
                </button>
              </div>
            ) : (
              <div className="w-full flex flex-col lg:flex-row gap-10">
                {/* Right Column (Visual Output) */}
                <div className="flex-1 flex flex-col items-center">
                  <div className="w-full max-w-md mb-4 flex justify-between items-center">
                    <span className="text-xs font-bold text-brand-ink/75">العرض البصري للنتيجة</span>
                    <div className="flex bg-brand-elevated rounded-xl border border-brand-ink/25 p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setViewMode('2D')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                          viewMode === '2D'
                            ? 'bg-brand-ink text-brand-on-ink'
                            : 'text-brand-ink/75 hover:text-brand-ink'
                        }`}
                      >
                        عرض ثنائي 2D
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('3D')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                          viewMode === '3D'
                            ? 'bg-brand-ink text-brand-on-ink'
                            : 'text-brand-ink/75 hover:text-brand-ink'
                        }`}
                      >
                        مجسم ثلاثي 3D
                      </button>
                    </div>
                  </div>

                  <div
                    className={`w-full ${
                      finalImage && viewMode === '2D' ? 'max-w-xl' : 'max-w-md aspect-[3/4]'
                    } rounded-2xl overflow-hidden border-2 border-brand-ink/25 shadow-xl relative p-2 bg-brand-elevated`}
                  >
                    {viewMode === '3D' && (finalImage || baseImage) ? (
                      <div className="relative w-full h-full">
                        <Suspense
                          fallback={
                            <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center gap-2 text-xs font-bold text-brand-ink">
                              <div className="w-7 h-7 rounded-full border-2 border-brand-ink border-t-brand-accent animate-spin" />
                              <span>جاري تحميل المجسم ثلاثي الأبعاد...</span>
                            </div>
                          }
                        >
                          <VolumetricScanner
                            images={{
                              frontal: (finalImage || baseImage) as string,
                              angle: angleImage,
                              profile: profileImage
                            }}
                          />
                        </Suspense>
                        {finalImage && (
                          <button
                            type="button"
                            onClick={() => downloadResultImage(finalImage, 'medical-aesthetics-result')}
                            className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 backdrop-blur-md text-xs font-black shadow-lg transition-all cursor-pointer"
                            title="تحميل صورة النتيجة"
                          >
                            <Download size={13} />
                            <span>تحميل الصورة</span>
                          </button>
                        )}
                      </div>
                    ) : finalImage ? (
                      <ImageComparisonSlider
                        beforeImage={baseImage}
                        afterImage={finalImage}
                        previousImage={editHistory.length >= 2 ? editHistory[editHistory.length - 2] : null}
                        editHistory={editHistory}
                        onSelectHistoryImage={(img, idx) => {
                          setFinalImage(img);
                          setEditHistory((prev) => prev.slice(0, idx + 1));
                        }}
                        isLoading={loadingCustom || loadingAnalysis}
                        defaultLiveBlendPct={75}
                        liveBlendTitleAr="تدرج تحسن البشرة (من الجلسة الأولى للنتيجة النهائية)"
                        liveBlendPresets={[
                          { pct: 40, label: 'جلسة أولى 40%' },
                          { pct: 75, label: 'متوسط 75%' },
                          { pct: 100, label: 'نهائي 100%' }
                        ]}
                        downloadFileName="medical-aesthetics-result"
                        bookingContext={{
                          serviceType: 'medical-aesthetics',
                          serviceTitleAr: 'خطة التجميل الطبي السريري',
                          consultationSummary: `الفئة العمرية: ${ageBracket} · نوع البشرة: ${skinThickness} · الهدف الأساسي: ${primaryGoal}${
                            specialNotes.trim() ? `\nملاحظات خاصة: ${specialNotes.trim()}` : ''
                          }`
                        }}
                      />
                    ) : (
                      <div className="relative group w-full h-full rounded-xl overflow-hidden">
                        <img
                          src={baseImage || ''}
                          alt="الصورة السريرية"
                          className={`w-full h-full object-cover transition-all duration-1000 ${
                            loadingAnalysis || validatingImage ? 'opacity-50' : ''
                          }`}
                        />
                        {(loadingAnalysis || validatingImage) && (
                          <div className="absolute inset-0 overflow-hidden pointer-events-none">
                            <div className="absolute inset-0 bg-brand-accent/15 animate-pulse z-10" />
                            <div
                              className="absolute inset-0 opacity-25 z-10"
                              style={{
                                backgroundImage:
                                  'linear-gradient(to right, transparent 49%, var(--theme-accent) 50%, transparent 51%), linear-gradient(to bottom, transparent 49%, var(--theme-accent) 50%, transparent 51%)',
                                backgroundSize: '15% 15%'
                              }}
                            />
                            <motion.div
                              className="absolute left-0 right-0 h-[2px] bg-brand-accent z-20"
                              style={{
                                boxShadow: '0 0 15px var(--theme-accent), 0 0 30px var(--theme-accent)'
                              }}
                              animate={{ top: ['0%', '100%', '0%'] }}
                              transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-center translate-y-16 z-30">
                              <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="text-xs font-black bg-brand-ink/90 px-4 py-2 rounded-xl text-brand-on-ink backdrop-blur-sm border border-brand-accent/50"
                              >
                                {validatingImage
                                  ? 'جاري فحص جودة الصورة السريرية...'
                                  : 'جاري المسح الهندسي والتحليل الطبي...'}
                              </motion.span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {viewMode === '3D' && finalImage && !loadingCustom && !loadingAnalysis && (
                    <div className="w-full max-w-md mt-3.5">
                      <SimulationDisclaimerBanner compact />
                    </div>
                  )}

                  {!loadingAnalysis && !validatingImage && !finalImage && (
                    <div className="flex flex-col items-center gap-5 mt-7 w-full max-w-md">
                      <div className="w-full space-y-4 p-5 rounded-2xl bg-brand-elevated border border-brand-ink/25">
                        <h3 className="text-xs font-black text-brand-accent-text border-b border-brand-ink/20 pb-2">
                          المعطيات السريرية للحالة
                        </h3>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-brand-ink/80">الفئة العمرية</label>
                          <select
                            value={ageBracket}
                            onChange={(e) => setAgeBracket(e.target.value)}
                            className="w-full bg-brand-canvas border border-brand-ink/30 text-brand-ink text-xs font-bold px-3 py-2.5 rounded-xl focus:outline-none focus:border-brand-ink"
                          >
                            <option value="18-29">18 - 29 سنة</option>
                            <option value="30-39">30 - 39 سنة</option>
                            <option value="40-49">40 - 49 سنة</option>
                            <option value="50+">50 سنة فأكثر</option>
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-brand-ink/80">طبيعة وسماكة البشرة</label>
                          <select
                            value={skinThickness}
                            onChange={(e) => setSkinThickness(e.target.value)}
                            className="w-full bg-brand-canvas border border-brand-ink/30 text-brand-ink text-xs font-bold px-3 py-2.5 rounded-xl focus:outline-none focus:border-brand-ink"
                          >
                            <option value="Thin">رقيقة وحساسة</option>
                            <option value="Average">متوسطة متوازنة</option>
                            <option value="Thick">سميكة / دهنية</option>
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-brand-ink/80">الهدف العلاجي الأساسي</label>
                          <select
                            value={primaryGoal}
                            onChange={(e) => setPrimaryGoal(e.target.value)}
                            className="w-full bg-brand-canvas border border-brand-ink/30 text-brand-ink text-xs font-bold px-3 py-2.5 rounded-xl focus:outline-none focus:border-brand-ink"
                          >
                            <option value="Volume Restoration">استعادة الامتلاء والحيوية</option>
                            <option value="Lifting/Tightening">الشد والرفع الطبيعي</option>
                            <option value="Symmetry Correction">تحسين التناظر والتوازن</option>
                            <option value="Preventative Aging">العناية الوقائية المبكرة</option>
                          </select>
                        </div>
                      </div>

                      <ImageModelSelector compact disabled={loadingAnalysis || validatingImage} />

                      <SpecialNotesField
                        value={specialNotes}
                        onChange={setSpecialNotes}
                        domain="medical-female"
                        mode="generate"
                        disabled={loadingAnalysis || validatingImage}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          requireConsent(baseImage, () => {
                            void processFacialAnalysis(false);
                          })
                        }
                        className="lux-button-solid shadow-xl flex items-center gap-2.5 w-full justify-center py-3.5"
                      >
                        <Wand2 size={16} />
                        <span>إعداد الخارطة العلاجية والمحاكاة</span>
                      </button>

                      {errorMsg && (
                        <div className="p-4 bg-brand-ink text-brand-on-ink border-2 border-brand-accent rounded-xl text-xs text-center w-full leading-relaxed space-y-3">
                          <p className="font-bold">{errorMsg}</p>
                          <button
                            type="button"
                            onClick={() =>
                              requireConsent(baseImage, () => {
                                void processFacialAnalysis(true);
                              })
                            }
                            className="px-4 py-2 rounded-lg bg-brand-accent text-brand-on-accent font-black text-xs cursor-pointer"
                          >
                            المتابعة على أي حال
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {finalImage && (
                    <div className="mt-7 w-full max-w-md space-y-4">
                      <div className="flex flex-col gap-3 p-5 rounded-2xl border-2 border-brand-ink/25 bg-brand-elevated relative overflow-hidden">
                        <label className="text-xs font-black text-brand-accent-text">
                          تحسين حجمي سريري آمن
                        </label>
                        <p className="text-xs text-brand-ink/75 leading-relaxed">
                          اختاري المنطقة والجرعة الدقيقة لمعاينة إضافات واقعية متزنة على النتيجة الحالية.
                        </p>

                        <div className="flex flex-col gap-4 relative z-10">
                          <VisualFaceMap
                            selectedArea={selectedArea}
                            onSelectArea={setSelectedArea}
                            imageUrl={finalImage || baseImage || undefined}
                          />

                          {!selectedArea.includes('botox') && (
                            <div className="flex flex-col gap-3.5">
                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-brand-ink/80">نوع المادة الطبية</label>
                                <select
                                  value={selectedMaterial}
                                  onChange={(e) => setSelectedMaterial(e.target.value)}
                                  className="w-full bg-brand-canvas border border-brand-ink/30 text-brand-ink text-xs font-bold px-3 py-2 rounded-xl focus:outline-none focus:border-brand-ink"
                                >
                                  <option value="Hyaluronic Acid (e.g. Juvederm/Restylane)">
                                    حمض الهيالورونيك (امتلاء وترطيب)
                                  </option>
                                  <option value="Biostimulator (e.g. Sculptra/Radiesse)">
                                    محفزات الكولاجين (بناء وشد هيكلي)
                                  </option>
                                </select>
                              </div>

                              <div className="flex flex-col gap-2">
                                <div className="flex justify-between items-center text-xs font-bold text-brand-ink">
                                  <span>الجرعة المقدّرة (مل)</span>
                                  <span className="font-black text-brand-accent-text tabular-nums" dir="ltr">
                                    {Number(selectedVolume).toFixed(1)} cc
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="0.1"
                                  max="2.0"
                                  step="0.1"
                                  value={selectedVolume}
                                  onChange={(e) => setSelectedVolume(e.target.value)}
                                  className="w-full h-1.5 bg-brand-ink/25 rounded-lg appearance-none cursor-pointer"
                                />
                                <div className="flex justify-between text-[11px] text-brand-ink/65 tabular-nums" dir="ltr">
                                  <span>0.1 cc</span>
                                  <span>2.0 cc</span>
                                </div>
                              </div>
                            </div>
                          )}

                          <SpecialNotesField
                            value={specialNotes}
                            onChange={setSpecialNotes}
                            domain="medical-female"
                            mode="refine"
                            disabled={loadingCustom}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              requireConsent(baseImage, () => {
                                void processCustomUpdate();
                              })
                            }
                            disabled={loadingCustom}
                            className="w-full py-3 rounded-xl bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border-2 border-brand-ink text-xs font-black disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                          >
                            {loadingCustom ? (
                              <span className="animate-pulse">جاري التطبيق السريري...</span>
                            ) : (
                              <>
                                <Wand2 size={14} />
                                <span>تطبيق التحسين بأمان</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        {editHistory.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextHist = editHistory.slice(0, -1);
                              setEditHistory(nextHist);
                              setFinalImage(nextHist[nextHist.length - 1]);
                            }}
                            disabled={isSaving || loadingCustom}
                            className="flex-1 min-w-[120px] py-2.5 px-3 rounded-xl border border-brand-ink bg-brand-accent/40 hover:bg-brand-accent text-brand-ink text-xs font-black transition-colors cursor-pointer"
                          >
                            تراجع للتعديل #{editHistory.length - 1}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setFinalImage(null);
                            setEditHistory([]);
                          }}
                          disabled={isSaving || saveSuccess || loadingCustom}
                          className="flex-1 min-w-[100px] py-2.5 px-3 rounded-xl border border-brand-ink/35 hover:border-brand-ink hover:bg-brand-ink hover:text-brand-on-ink text-brand-ink text-xs font-bold transition-colors cursor-pointer"
                        >
                          إعادة للأصل
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadResultImage(finalImage, 'medical-aesthetics-result')}
                          disabled={loadingCustom}
                          className="flex-1 min-w-[120px] py-2.5 px-3 rounded-xl border border-brand-ink bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink flex items-center justify-center gap-1.5 text-xs font-black transition-colors cursor-pointer"
                        >
                          <Download size={14} />
                          <span>تحميل الصورة</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveSimulation}
                          disabled={isSaving || saveSuccess}
                          className={`flex-1 min-w-[100px] py-2.5 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-black transition-colors cursor-pointer ${
                            saveSuccess
                              ? 'border-brand-ink bg-brand-ink text-brand-on-ink'
                              : 'border-brand-ink/35 hover:border-brand-ink text-brand-ink'
                          }`}
                        >
                          {isSaving ? (
                            <span className="animate-pulse">جاري الحفظ...</span>
                          ) : saveSuccess ? (
                            <>
                              <Check size={14} />
                              <span>تم الحفظ</span>
                            </>
                          ) : (
                            <>
                              <Bookmark size={14} />
                              <span>حفظ</span>
                            </>
                          )}
                        </button>
                        <Link
                          to="/services"
                          className="w-full py-3 rounded-xl border-2 border-brand-ink bg-brand-ink hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent flex items-center justify-center gap-2 text-xs font-black transition-colors"
                        >
                          استكشاف بقية الخدمات
                        </Link>
                      </div>

                      {errorMsg && (
                        <p className="text-brand-accent-text font-bold text-xs text-center">{errorMsg}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Left Column: The Medical Breakdown */}
                <div className="flex-1 flex flex-col justify-start">
                  <div className="bg-brand-ink text-brand-on-ink border-2 border-brand-ink rounded-2xl p-6 sm:p-8 relative overflow-hidden min-h-[420px] shadow-xl">
                    <span className="text-xs font-bold text-brand-accent-on-dark block mb-2">
                      التشخيص السريري التفصيلي
                    </span>
                    <h3 className="font-serif text-2xl sm:text-3xl font-bold mb-6 border-b border-brand-on-ink/20 pb-5 text-brand-on-ink">
                      التحليل البنيوي وخارطة التجميل
                    </h3>

                    {loadingAnalysis ? (
                      <div className="space-y-5">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="flex gap-4 opacity-40 animate-pulse">
                            <div className="w-6 h-6 rounded-full bg-brand-on-ink/30" />
                            <div className="h-6 bg-brand-on-ink/25 rounded w-3/4" />
                          </div>
                        ))}
                      </div>
                    ) : treatmentPlan ? (
                      <div className="space-y-7">
                        {/* Assessment Sections */}
                        <div className="space-y-4">
                          <h4 className="text-xs font-black text-brand-accent-on-dark">
                            التقييم السريري لأثلاث الوجه
                          </h4>

                          {[
                            { label: 'الثلث العلوي للوجه', value: treatmentPlan.assessment.upperFace },
                            { label: 'الثلث الأوسط للوجه', value: treatmentPlan.assessment.midFace },
                            { label: 'الثلث السفلي للوجه', value: treatmentPlan.assessment.lowerFace },
                            { label: 'التناظر والتوازن العام', value: treatmentPlan.assessment.symmetry }
                          ].map((section, idx) => (
                            <motion.div
                              initial={{ opacity: 0, x: 10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.1 }}
                              key={section.label}
                              className="border-r-2 border-brand-accent pr-4"
                            >
                              <span className="text-xs font-bold block text-brand-accent-on-dark mb-1">
                                {section.label}
                              </span>
                              <p className="text-xs text-brand-on-ink/90 leading-relaxed">{section.value}</p>
                            </motion.div>
                          ))}
                        </div>

                        {/* Recommended Treatments */}
                        <div className="pt-5 border-t border-brand-on-ink/20">
                          <h4 className="text-xs font-black text-brand-accent-on-dark mb-3.5">
                            البروتوكول العلاجي المقترح
                          </h4>
                          <div className="space-y-2.5">
                            {treatmentPlan.treatments.map((step, idx) => (
                              <motion.div
                                initial={{ opacity: 0, x: 12 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: idx * 0.08 + 0.3 }}
                                key={idx}
                                className="flex gap-2.5 items-start"
                              >
                                <div className="mt-0.5 shrink-0 text-brand-accent-on-dark">
                                  <CheckCircle2 size={15} />
                                </div>
                                <p className="text-xs text-brand-on-ink/90 leading-relaxed">{step}</p>
                              </motion.div>
                            ))}
                          </div>
                        </div>

                        {/* Investment & Recovery */}
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.6 }}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2"
                        >
                          <div className="bg-brand-on-ink/10 p-4 rounded-xl border border-brand-on-ink/20">
                            <span className="text-[11px] font-bold block text-brand-on-ink/75 mb-1">
                              فترة التعافي المتوقعة
                            </span>
                            <p className="text-xs font-bold text-brand-on-ink">
                              {treatmentPlan.recoveryDowntime}
                            </p>
                          </div>
                          <div className="bg-brand-on-ink/10 p-4 rounded-xl border border-brand-on-ink/20">
                            <span className="text-[11px] font-bold block text-brand-on-ink/75 mb-1">
                              التكلفة التقديرية
                            </span>
                            <p className="text-sm font-black text-brand-accent-on-dark tabular-nums" dir="ltr">
                              {treatmentPlan.estimatedInvestment.currency}
                              {treatmentPlan.estimatedInvestment.min.toLocaleString()} -{' '}
                              {treatmentPlan.estimatedInvestment.max.toLocaleString()}
                            </p>
                          </div>
                        </motion.div>

                        <div className="pt-5 border-t border-brand-on-ink/20 text-[11px] text-brand-on-ink/75 leading-relaxed">
                          تنويه طبي: هذه النتائج تمثل محاكاة استرشادية تقديرية، ويبقى الفحص السريري المباشر لدى الطبيب المختص هو المرجع المعتمد لتحديد الخطة النهائية.
                        </div>
                      </div>
                    ) : (
                      <div className="h-64 flex items-center justify-center">
                        <p className="text-xs font-bold text-brand-on-ink/70 text-center max-w-xs leading-relaxed">
                          ارفعي الصورة الأمامية واضغطي «إعداد الخارطة العلاجية» لعرض التقييم السريري المفصل هنا.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <SimulationConsentModal
        isOpen={isConsentOpen}
        onConfirm={handleConfirmConsent}
        onCancel={handleCancelConsent}
      />
    </div>
  );
}
