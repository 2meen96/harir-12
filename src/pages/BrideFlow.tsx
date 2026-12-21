import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UploadCloud,
  Check,
  ChevronLeft,
  Palette,
  Scissors,
  Sparkles,
  Wand2,
  Eye,
  Download
} from 'lucide-react';
import {
  simulateAR,
  suggestStyles,
  AIStyleSuggestion,
  extractColorPalette,
  ColorPaletteItem,
  extractStyleDetails,
  harmonizeSpecialNote,
  buildGuardedSpecialNotesPromptBlock
} from '../services/ai';
import { useAuth } from '../services/firebase';
import ImageComparisonSlider from '../components/ImageComparisonSlider';
import { VisualFaceMap } from '../components/VisualFaceMap';
import GuidelinesModal from '../components/GuidelinesModal';
import CropModal from '../components/CropModal';
import SpecialNotesField, { type SpecialNotesDomain } from '../components/SpecialNotesField';
import ImageModelSelector from '../components/ImageModelSelector';
import SimulationConsentModal from '../components/SimulationConsentModal';
import { useSimulationConsent } from '../hooks/useSimulationConsent';
import { downloadResultImage } from '../utils/downloadImage';
import { smartAutoCropPortrait } from '../utils/smartFaceCrop';

const FLOW_STEPS = [
  { id: 0, title: 'الصورة الأساسية', icon: UploadCloud, subtitle: 'البداية' },
  { id: 1, title: 'لون الشعر', icon: Palette, subtitle: 'المرحلة 1' },
  { id: 2, title: 'تسريحة الشعر', icon: Scissors, subtitle: 'المرحلة 2' },
  { id: 3, title: 'مكياج العروس', icon: Sparkles, subtitle: 'المرحلة 3' },
  { id: 4, title: 'عدسات العيون', icon: Eye, subtitle: 'المرحلة 4' },
  { id: 5, title: 'الإطلالة النهائية', icon: Check, subtitle: 'الختام' }
];

const CATALOG_MAKEUP = [
  { id: 'cat-1', title: 'كلاسيك مات فاخر', src: 'https://images.unsplash.com/photo-1596704017254-9b121068fb31?q=80&w=600&auto=format&fit=crop' },
  { id: 'cat-2', title: 'سوفت غلام ناعم', src: 'https://images.unsplash.com/photo-1512413915509-3286b24d17c7?q=80&w=600&auto=format&fit=crop' },
  { id: 'cat-3', title: 'وردي ندي مشرق', src: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=600&auto=format&fit=crop' },
  { id: 'cat-4', title: 'سموكي ملكي جريء', src: 'https://images.unsplash.com/photo-1542452255-1f95a4f6ab73?q=80&w=600&auto=format&fit=crop' }
];

const CATALOG_HAIR = [
  { id: 'hair-cat-1', title: 'شينيون مرفوع أنيق', src: 'https://images.unsplash.com/photo-1595475884562-073c30d45670?q=80&w=600&auto=format&fit=crop' },
  { id: 'hair-cat-2', title: 'تموجات هوليوود ناعمة', src: 'https://images.unsplash.com/photo-1562322140-8baeececf3ce?q=80&w=600&auto=format&fit=crop' },
  { id: 'hair-cat-3', title: 'كعكة كلاسيكية فاخرة', src: 'https://images.unsplash.com/photo-1580614838380-4927f8059080?q=80&w=600&auto=format&fit=crop' },
  { id: 'hair-cat-4', title: 'خصلات منسدلة مموجة', src: 'https://images.unsplash.com/photo-1620353163777-1f4a9b2bdf36?q=80&w=600&auto=format&fit=crop' }
];

const CATALOG_LENSES = [
  { id: 'lens-1', title: 'عسلي طبيعي دافئ', src: 'https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?q=80&w=600&auto=format&fit=crop' },
  { id: 'lens-2', title: 'أزرق ياقوتي', src: 'https://images.unsplash.com/photo-1588691512409-ecfcba2e86bb?q=80&w=600&auto=format&fit=crop' },
  { id: 'lens-3', title: 'أخضر زمردي', src: 'https://images.unsplash.com/photo-1510520434124-5bc7e642b61f?q=80&w=600&auto=format&fit=crop' },
  { id: 'lens-4', title: 'رمادي فضي ناعم', src: 'https://images.unsplash.com/photo-1533036814238-d621fc422bc7?q=80&w=600&auto=format&fit=crop' }
];

export default function BrideFlow() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [editHistory, setEditHistory] = useState<string[]>([]);
  const [stepReferences, setStepReferences] = useState<Record<number, string>>({});
  const [lastReferenceImg, setLastReferenceImg] = useState<string | null>(null);

  const [referenceImg, setReferenceImg] = useState<string | null>(null);
  const [generatedImg, setGeneratedImg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [withVeil, setWithVeil] = useState(false);
  const [specialNotes, setSpecialNotes] = useState('');
  const [adjustment, setAdjustment] = useState('');
  const progressInterval = useRef<NodeJS.Timeout | null>(null);
  const {
    isConsentOpen,
    requireConsent,
    handleConfirmConsent,
    handleCancelConsent
  } = useSimulationConsent();

  const stepNotesDomain: SpecialNotesDomain =
    step === 1 || step === 2 ? 'hair' : step === 4 ? 'lenses' : 'bridal';

  const [activeTab, setActiveTab] = useState<'upload' | 'manual' | 'ai' | 'catalog'>('upload');
  const [manualColor, setManualColor] = useState('');
  const [analyzingHair, setAnalyzingHair] = useState(false);
  const [hairSuggestions, setHairSuggestions] = useState<AIStyleSuggestion[]>([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState<AIStyleSuggestion | null>(null);

  const [makeupToggles, setMakeupToggles] = useState({ eyes: true, lips: true, foundation: true });

  const [detectedPalette, setDetectedPalette] = useState<ColorPaletteItem[]>([]);
  const [detectingPalette, setDetectingPalette] = useState(false);
  const [extractedStyleInfo, setExtractedStyleInfo] = useState<any>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showGuidelines, setShowGuidelines] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if ([1, 2, 3].includes(step) && referenceImg) {
      setDetectingPalette(true);
      extractColorPalette(referenceImg, step === 3 ? 'makeup' : 'hair')
        .then((palette) => {
          if (isMounted) setDetectedPalette(palette);
        })
        .finally(() => {
          if (isMounted) setDetectingPalette(false);
        });
    } else {
      setDetectedPalette([]);
    }
    return () => {
      isMounted = false;
    };
  }, [referenceImg, step]);

  const getTargetImage = () => {
    if (step === 1) return baseImage;
    if (step === 2) return history[0] || baseImage;
    if (step === 3) return history[1] || history[0] || baseImage;
    if (step === 4) return history[2] || history[1] || history[0] || baseImage;
    return baseImage;
  };

  const handleGuidelinesAck = () => {
    setShowGuidelines(false);
    fileInputRef.current?.click();
  };

  const triggerUpload = () => {
    if (step === 0 && !baseImage) {
      setShowGuidelines(true);
    } else {
      fileInputRef.current?.click();
    }
  };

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

  const handleCropComplete = (croppedBase64: string) => {
    setImageToCrop(null);
    if (step === 0) {
      setBaseImage(croppedBase64);
      setHistory([]);
      setEditHistory([]);
      setStepReferences({});
      setLastReferenceImg(null);
    } else {
      setReferenceImg(croppedBase64);
      setLastReferenceImg(croppedBase64);
      setStepReferences((prev) => ({ ...prev, [step]: croppedBase64 }));
      setManualColor('');
      setSelectedSuggestion(null);
      setAdjustment('');
    }
  };

  const handleAnalysis = async () => {
    const targetImage = getTargetImage();
    if (!targetImage) return;
    setAnalyzingHair(true);
    setErrorMsg(null);
    try {
      const type = step === 3 ? 'makeup-transfer' : 'hair-color';
      const suggestions = await suggestStyles(targetImage, type);
      setHairSuggestions(suggestions);
    } catch (err: any) {
      console.error(err);
      const isQuotaExceeded =
        err?.message?.includes('429') ||
        err?.status === 'RESOURCE_EXHAUSTED' ||
        err?.message?.includes('quota');
      setErrorMsg(
        isQuotaExceeded
          ? 'تم بلوغ الحد المؤقت للخدمة حالياً، يرجى المحاولة بعد قليل.'
          : err.message || 'تعذر التحليل حالياً، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setAnalyzingHair(false);
    }
  };

  const processGeneration = async (isRefinement = false) => {
    setErrorMsg(null);
    if (!isRefinement) setExtractedStyleInfo(null);
    if (!user) {
      setErrorMsg('يرجى تسجيل الدخول أولاً لبدء تجهيز إطلالة العروس.');
      return;
    }
    setLoading(true);
    setProgress(0);
    setLoadingMessage('نُحلل ملامح الوجه...');

    progressInterval.current = setInterval(() => {
      setProgress((prev) => Math.min(prev + Math.random() * 5 + 1, 95));
    }, 600);

    try {
      const targetImage = getTargetImage();
      if (!targetImage) throw new Error('يرجى رفع الصورة الأساسية أولاً.');

      let p_userPayload = generatedImg || targetImage;
      let p_stylePayload: string | null | undefined = referenceImg;
      if (referenceImg) {
        setLastReferenceImg(referenceImg);
        setStepReferences((prev) => ({ ...prev, [step]: referenceImg }));
      }
      let basePrompt = '';

      if (step === 1) {
        if (activeTab === 'manual' && manualColor) {
          basePrompt = `CRITICAL INSTRUCTION: You MUST change the hair color in the TARGET USER IMAGE to this specific hex color/description: ${manualColor}. DO NOT RETURN THE ORIGINAL IMAGE UNCHANGED. Apply the new color realistically. EXTREME ISOLATION REQUIRED: STRICTLY PROTECT the face, skin, eyes, lips, makeup, hands, and background from ANY color spill or tint. DO NOT change the angle of the head, pose, or camera perspective.`;
          p_stylePayload = undefined;
        } else if (activeTab === 'ai' && selectedSuggestion) {
          basePrompt = `CRITICAL INSTRUCTION: You MUST change the hair color in the TARGET USER IMAGE to this specific color: ${selectedSuggestion.colorName} (${selectedSuggestion.hexCode}). DO NOT RETURN THE ORIGINAL IMAGE UNCHANGED. Apply the new color realistically. EXTREME ISOLATION REQUIRED: STRICTLY PROTECT the face, skin, eyes, lips, makeup, hands, and background from ANY color spill or tint. DO NOT change the angle of the head, pose, or camera perspective.`;
          p_stylePayload = undefined;
        } else {
          basePrompt =
            'CRITICAL INSTRUCTION: You MUST extract the exact hair color from the STYLE REFERENCE IMAGE and apply it ONLY to the hair in the TARGET USER IMAGE. DO NOT RETURN THE ORIGINAL IMAGE UNCHANGED. The hair color MUST visibly change to match the reference. EXTREME ISOLATION REQUIRED: STRICTLY PROTECT the face, skin, eyes, lips, makeup, hands, and background from ANY color spill or tint. DO NOT change the angle of the head, pose, or camera perspective.';
        }
      } else if (step === 2) {
        basePrompt = `CRITICAL INSTRUCTION: You are an expert bridal hair stylist AI. Apply the hair structural styling, cut, curls, or updo from the STYLE REFERENCE IMAGE onto the TARGET USER IMAGE. ${
          withVeil
            ? '\n\nMANDATE: REVEAL a visible, elegant bridal veil (طرحة عروس) smoothly placed on her head/hair.'
            : '\n\nMANDATE: Strictly DO NOT include a veil.'
        }\n\nAlter ONLY the hair geometry/style (and veil if requested). KEEP the facial identity, skin, makeup, hands, and hair color exactly as they are in the target image. Ensure that the hair color DOES NOT CHANGE AT ALL. Match the original hair color perfectly. DO NOT change the angle of the head, pose, or camera perspective.`;
      } else if (step === 3) {
        if (activeTab === 'ai' && selectedSuggestion) {
          basePrompt = `CRITICAL INSTRUCTION: You are an expert bridal makeup artist AI. Apply a bridal makeup look to the TARGET USER IMAGE specifically matching this description: ${selectedSuggestion.colorName} (${selectedSuggestion.explanation}, dominant hex: ${selectedSuggestion.hexCode}). ${
            withVeil
              ? '\n\nMANDATE: Ensure a bridal veil (طرحة) is vividly and gracefully present on her head.'
              : ''
          }\n\nApply full makeup vividly based on the description. DO NOT change the facial bone structure, identity, or hair style/color. Preserve the background and pose exactly. DO NOT change the angle of the head.`;
          p_stylePayload = undefined;
        } else {
          basePrompt = `CRITICAL INSTRUCTION: You are an expert bridal makeup artist AI. Extract the exact bridal makeup look (lipstick shade, foundation, blush, eyes) from the STYLE REFERENCE IMAGE and apply it to the TARGET USER IMAGE. ${
            withVeil
              ? '\n\nMANDATE: Ensure a bridal veil (طرحة) is vividly and gracefully present on her head.'
              : ''
          }\n\nApply full makeup vividly. DO NOT change the facial bone structure, identity, or hair style/color. DO NOT change the angle of the head, pose, or camera perspective.`;
        }
      } else if (step === 4) {
        if (activeTab === 'manual' && manualColor) {
          basePrompt = `CRITICAL INSTRUCTION: You are an expert AI photo editor. Change the subject's eye color in the TARGET USER IMAGE to match this description/hex: ${manualColor}. ONLY change the iris color of the eyes. DO NOT change the facial identity, skin, makeup, hair, or background. DO NOT change the angle of the head, pose, or camera perspective.`;
          p_stylePayload = undefined;
        } else {
          basePrompt =
            'CRITICAL INSTRUCTION: You are an expert AI photo editor. Extract the exact eye (iris) color from the STYLE REFERENCE IMAGE and apply it to the TARGET USER IMAGE. ONLY change the iris color. DO NOT change the facial identity, skin, makeup, hair, or background. Perfect extreme isolation. DO NOT change the angle of the head, pose, or camera perspective.';
        }
      }

      if (isRefinement && adjustment.trim() !== '' && generatedImg) {
        setLoadingMessage('نوازن ملاحظة التعديل بدقة لمنع التشويه...');
        const harmonizedRev = await harmonizeSpecialNote({
          rawNote: adjustment,
          serviceContext: `Bridal styling micro-refinement (${FLOW_STEPS[step]?.title || 'Final Look'})`,
          mode: 'refine'
        });
        const revisionDirective = harmonizedRev.safeRefinementEn || adjustment.trim();
        const guardedBlock = buildGuardedSpecialNotesPromptBlock(harmonizedRev);

        p_userPayload = generatedImg;
        p_stylePayload = undefined;
        basePrompt = `[CLIENT REVISION REQUEST]: ${revisionDirective}\n\nCRITICAL MANDATE: Apply this exact adjustment to the specific elements mentioned. Do NOT change anything else about the face, identity, hair, veil, or background. Perfect extreme isolation. DO NOT change the angle of the head, pose, or camera perspective.${guardedBlock}`;
      } else if (!isRefinement && specialNotes.trim() !== '') {
        setLoadingMessage('نوازن ملاحظاتكِ الخاصة بدقة لمنع التشويه...');
        const harmonizedStepNote = await harmonizeSpecialNote({
          rawNote: specialNotes,
          serviceContext: `Bridal styling step: ${FLOW_STEPS[step]?.title || 'Bridal look'}`,
          mode: 'generate'
        });
        basePrompt += buildGuardedSpecialNotesPromptBlock(harmonizedStepNote);
      }

      if (!isRefinement) {
        if ((step === 1 || step === 4) && activeTab === 'manual') {
          if (!manualColor.trim()) throw new Error('يرجى كتابة درجة اللون المطلوبة أولاً.');
        } else if ((step === 1 || step === 3) && activeTab === 'ai') {
          if (!selectedSuggestion) throw new Error('يرجى اختيار أحد الاقتراحات الذكية أولاً.');
        } else if (!p_stylePayload) {
          throw new Error('يرجى رفع أو اختيار صورة مرجعية أولاً.');
        }
      }

      if (p_stylePayload && p_stylePayload.startsWith('http')) {
        try {
          const res = await fetch(p_stylePayload);
          if (!res.ok) throw new Error(`Failed to fetch image: ${res.statusText}`);
          const blob = await res.blob();
          p_stylePayload = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => resolve(reader.result as string);
          });
        } catch (e) {
          console.error('Failed to convert image url to base64', e);
          throw new Error('فشل تحميل الصورة المرجعية. يرجى اختيار صورة أخرى.');
        }
      }

      const operationType = step === 3 ? 'makeup' : step === 4 ? 'general' : 'hair';

      let styleDetailsObj = null;
      if (p_stylePayload && !isRefinement && (operationType === 'makeup' || step === 1)) {
        setLoadingMessage('نستخلص الألوان المرجعية بدقة...');
        try {
          styleDetailsObj = await extractStyleDetails(p_stylePayload, operationType as 'makeup' | 'hair');
          setExtractedStyleInfo(styleDetailsObj);
        } catch (e) {
          console.error('Failed to extract specific style details', e);
        }
      }

      setLoadingMessage('نطبق اللمسات الملكية للعروس...');
      const result = await simulateAR(
        p_userPayload,
        p_stylePayload,
        basePrompt,
        operationType,
        step === 3 ? makeupToggles : undefined,
        step === 3 ? 100 : undefined,
        styleDetailsObj
      );

      setProgress(100);
      setLoadingMessage('اكتملت المعالجة');

      setGeneratedImg(result);
      setEditHistory((prev) => [...prev, result]);
      if (isRefinement) {
        setAdjustment('');
      }
    } catch (err: any) {
      console.error(err);
      const isQuotaExceeded = err?.message?.includes('429') || err?.status === 'RESOURCE_EXHAUSTED';
      setErrorMsg(
        isQuotaExceeded
          ? 'تم بلوغ الحد المؤقت للخدمة حالياً، يرجى المحاولة بعد قليل.'
          : err?.message || 'تعذر تنفيذ المرحلة الحالية، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      if (progressInterval.current) clearInterval(progressInterval.current);
      setLoading(false);
      setProgress(0);
    }
  };

  const proceedToNextStep = (skip = false) => {
    const target = getTargetImage();
    const finalImageForThisStep = !skip && generatedImg ? generatedImg : target;

    setHistory((prev) => {
      const newHist = [...prev];
      newHist[step - 1] = finalImageForThisStep!;
      return newHist;
    });

    setGeneratedImg(null);
    setReferenceImg(null);
    setSpecialNotes('');
    setAdjustment('');
    setActiveTab('upload');
    setManualColor('');
    setSelectedSuggestion(null);
    setHairSuggestions([]);
    setWithVeil(false);
    setStep((s) => s + 1);
  };

  const canExecuteStep =
    step === 1 || step === 4
      ? activeTab === 'upload' || activeTab === 'catalog'
        ? Boolean(referenceImg)
        : activeTab === 'manual'
        ? Boolean(manualColor.trim())
        : Boolean(selectedSuggestion)
      : step === 3 && activeTab === 'ai'
      ? Boolean(selectedSuggestion)
      : Boolean(referenceImg);

  return (
    <div dir="rtl" className="flex-1 w-full relative min-h-screen pb-20 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 py-10 md:py-14 relative z-10">
        {/* Header */}
        <div className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-5 border-b border-brand-ink/20 pb-6">
          <div>
            <span className="text-xs font-bold text-brand-accent-text block mb-2">
              جناح العروس الملكي · رحلة تجهيز متكاملة
            </span>
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-brand-ink">
              تصميم <span className="hero-accent-highlight">إطلالة العروس</span> خطوة بخطوة
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-brand-ink/75 max-w-sm leading-relaxed">
            خمس مراحل تراكمية متناسقة تجمع لون الشعر، التسريحة، المكياج الملكي، العدسات، والطرحة في جلسة واحدة.
          </p>
        </div>

        {/* Linear Stepper */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mb-10">
          {FLOW_STEPS.map((s) => {
            const isActive = step === s.id;
            const isDone = step > s.id;
            return (
              <div key={s.id} className="flex flex-col gap-2">
                <div className="h-1.5 w-full bg-brand-ink/15 relative overflow-hidden rounded-full">
                  <motion.div
                    className="absolute top-0 right-0 bottom-0 bg-brand-ink"
                    initial={{ width: '0%' }}
                    animate={{ width: step >= s.id ? '100%' : '0%' }}
                    transition={{ duration: 0.5, ease: 'easeInOut' }}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[11px] font-black tabular-nums ${
                      isActive || isDone ? 'text-brand-accent-text' : 'text-brand-ink/45'
                    }`}
                  >
                    0{s.id + 1}
                  </span>
                  <span
                    className={`text-xs font-bold truncate ${
                      isActive
                        ? 'text-brand-ink'
                        : isDone
                        ? 'text-brand-ink/75'
                        : 'text-brand-ink/45'
                    }`}
                  >
                    {s.title}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Error Message */}
        <AnimatePresence>
          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="w-full mb-6 p-4 border-2 border-brand-accent bg-brand-ink text-brand-on-ink rounded-xl flex items-center justify-between gap-4"
            >
              <p className="text-xs font-bold">{errorMsg}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Container */}
        <div className="w-full bg-brand-elevated border-2 border-brand-ink/20 rounded-2xl p-6 md:p-10 shadow-xl relative overflow-hidden min-h-[65vh]">
          <AnimatePresence mode="wait">
            {/* STEP 0: BASE UPLOAD */}
            {step === 0 && (
              <motion.div
                key="step0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center justify-center min-h-[400px]"
              >
                <div className="text-center mb-8">
                  <div className="w-12 h-12 bg-brand-ink text-brand-accent-on-dark rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <UploadCloud size={22} />
                  </div>
                  <h3 className="font-serif text-3xl font-bold mb-2 text-brand-ink">
                    رفع الصورة الأساسية للعروس
                  </h3>
                  <p className="text-xs sm:text-sm text-brand-ink/75 max-w-md mx-auto leading-relaxed">
                    ارفعي صورة أمامية واضحة وعالية الدقة للبدء في مراحل تجهيز الإطلالة الملكية.
                  </p>
                </div>

                {!baseImage ? (
                  <div
                    className="relative group cursor-pointer w-full max-w-sm mx-auto aspect-[3/4] rounded-2xl overflow-hidden border-2 border-dashed border-brand-ink/40 bg-brand-canvas hover:border-brand-ink transition-all flex flex-col items-center justify-center shadow-lg"
                    onClick={triggerUpload}
                  >
                    <div className="w-20 h-20 rounded-full border-2 border-dashed border-brand-ink/40 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <span className="text-3xl font-light text-brand-ink">+</span>
                    </div>
                    <span className="text-xs font-black text-brand-ink mt-4">اضغطي لرفع الصورة</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-6">
                    <div className="w-full max-w-sm rounded-2xl overflow-hidden border-2 border-brand-ink relative group shadow-xl bg-brand-ink">
                      <img
                        src={baseImage}
                        alt="الصورة الأساسية"
                        className="w-full h-auto object-contain block max-h-[55vh] mx-auto"
                      />
                      <div className="absolute inset-0 bg-brand-ink/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setBaseImage(null)}
                          className="text-xs font-black border border-brand-on-ink text-brand-on-ink px-6 py-2.5 rounded-full hover:bg-brand-accent hover:text-brand-on-accent hover:border-brand-accent transition-colors cursor-pointer"
                        >
                          تغيير الصورة
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="lux-button-solid px-10 py-4 flex items-center gap-2.5 text-sm"
                    >
                      <span>بدء المرحلة الأولى: لون الشعر</span>
                      <ChevronLeft size={16} />
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* STEPS 1-4: GENERATIVE PHASES */}
            {[1, 2, 3, 4].includes(step) && (
              <motion.div
                key={`step${step}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col lg:flex-row gap-10"
              >
                {/* Controls Column */}
                <div className="w-full lg:w-[42%] flex flex-col">
                  <span className="text-xs font-bold text-brand-accent-text mb-1">
                    {FLOW_STEPS[step].subtitle}
                  </span>
                  <h3 className="font-serif text-3xl font-bold mb-1.5 text-brand-ink">
                    {FLOW_STEPS[step].title}
                  </h3>
                  <p className="text-xs text-brand-ink/75 mb-6 leading-relaxed">
                    اختاري الصورة المرجعية أو الدرجة المناسبة لهذه المرحلة لتطبيقها بتناسق تام.
                  </p>

                  {/* Mode Tabs */}
                  <div className="flex flex-wrap bg-brand-ink/10 border border-brand-ink/25 p-1 rounded-xl gap-1 mb-5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('upload')}
                      className={`flex-1 min-w-[80px] py-2.5 px-2 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                        activeTab === 'upload'
                          ? 'bg-brand-ink text-brand-on-ink'
                          : 'text-brand-ink/80 hover:text-brand-ink'
                      }`}
                    >
                      رفع مرجع
                    </button>
                    {[1, 4].includes(step) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('manual')}
                        className={`flex-1 min-w-[80px] py-2.5 px-2 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                          activeTab === 'manual'
                            ? 'bg-brand-ink text-brand-on-ink'
                            : 'text-brand-ink/80 hover:text-brand-ink'
                        }`}
                      >
                        كتابة اللون
                      </button>
                    )}
                    {[1, 3].includes(step) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('ai')}
                        className={`flex-1 min-w-[80px] py-2.5 px-2 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                          activeTab === 'ai'
                            ? 'bg-brand-ink text-brand-on-ink'
                            : 'text-brand-ink/80 hover:text-brand-ink'
                        }`}
                      >
                        اقتراح ذكي
                      </button>
                    )}
                    {[2, 3, 4].includes(step) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('catalog')}
                        className={`flex-1 min-w-[80px] py-2.5 px-2 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                          activeTab === 'catalog'
                            ? 'bg-brand-ink text-brand-on-ink'
                            : 'text-brand-ink/80 hover:text-brand-ink'
                        }`}
                      >
                        الكتالوج
                      </button>
                    )}
                  </div>

                  {/* Upload Tab */}
                  {activeTab === 'upload' && (
                    <div
                      className={`relative group cursor-pointer w-full max-w-xs mx-auto rounded-2xl overflow-hidden border-2 border-dashed transition-all flex flex-col items-center justify-center bg-brand-canvas shadow-md ${
                        referenceImg
                          ? 'border-brand-ink'
                          : 'border-brand-ink/40 hover:border-brand-ink aspect-square'
                      }`}
                      onClick={triggerUpload}
                    >
                      {referenceImg ? (
                        <>
                          <img
                            src={referenceImg}
                            alt="الصورة المرجعية"
                            className="w-full h-auto object-contain block bg-brand-ink"
                          />
                          <div className="absolute inset-0 bg-brand-ink/65 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <span className="text-xs font-black border border-brand-on-ink text-brand-on-ink px-4 py-2 rounded-full">
                              تغيير المرجع
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-3 p-6 text-center">
                          <Wand2 size={26} className="text-brand-accent-text" />
                          <span className="text-xs font-black text-brand-ink">رفع صورة مرجعية للمرحلة</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Detected Palette */}
                  {[1, 2, 3].includes(step) && activeTab === 'upload' && detectingPalette && (
                    <div className="mt-4 flex items-center gap-2 p-3.5 border border-brand-ink/20 rounded-xl bg-brand-canvas text-xs font-bold text-brand-ink">
                      <span className="w-3 h-3 rounded-full border-2 border-brand-ink/25 border-t-brand-ink animate-spin" />
                      <span>جاري استخلاص الألوان المرجعية...</span>
                    </div>
                  )}

                  {[1, 2, 3].includes(step) &&
                    (activeTab === 'upload' || activeTab === 'catalog') &&
                    !detectingPalette &&
                    detectedPalette.length > 0 && (
                      <div className="mt-4 flex flex-col gap-3 p-4 border border-brand-ink/25 rounded-xl bg-brand-canvas">
                        <span className="text-xs font-black text-brand-ink flex items-center gap-2">
                          <Palette size={13} className="text-brand-accent-text" />
                          <span>لوحة الألوان المستخلصة ({step === 3 ? 'المكياج' : 'الشعر'})</span>
                        </span>
                        <div className="flex gap-2">
                          {detectedPalette.map((color, idx) => (
                            <div key={idx} className="flex flex-col items-center gap-1.5 flex-1">
                              <div
                                className="w-8 h-8 rounded-full border-2 border-brand-ink/30 shadow-sm"
                                style={{ backgroundColor: color.hex }}
                                title={color.label}
                              />
                              <span className="text-[10px] font-bold text-brand-ink/75 text-center line-clamp-1">
                                {color.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Manual Tab */}
                  {[1, 4].includes(step) && activeTab === 'manual' && (
                    <div className="bg-brand-canvas p-4 rounded-xl border border-brand-ink/25">
                      <div className="relative">
                        <Palette
                          size={15}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-ink/60"
                        />
                        <input
                          type="text"
                          placeholder={
                            step === 1
                              ? 'اكتبي درجة لون الشعر (مثال: عسلي دافئ، أشقر رمادي...)'
                              : 'اكتبي لون العدسات (مثال: عسلي طبيعي، رمادي ناعم...)'
                          }
                          value={manualColor}
                          onChange={(e) => setManualColor(e.target.value)}
                          className="w-full bg-brand-elevated border-2 border-brand-ink/30 p-3.5 pl-11 text-xs font-bold text-brand-ink rounded-xl focus:outline-none focus:border-brand-ink placeholder:text-brand-ink/50"
                        />
                      </div>
                    </div>
                  )}

                  {/* AI Suggestions Tab */}
                  {[1, 3].includes(step) && activeTab === 'ai' && (
                    <div className="flex flex-col gap-3">
                      {hairSuggestions.length === 0 ? (
                        <button
                          type="button"
                          onClick={handleAnalysis}
                          disabled={analyzingHair}
                          className="w-full py-3.5 bg-brand-ink text-brand-on-ink hover:bg-brand-accent hover:text-brand-on-accent border-2 border-brand-ink text-xs font-black rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          {analyzingHair ? (
                            <span className="animate-pulse flex items-center gap-2">
                              <Wand2 size={14} className="animate-spin" />
                              جاري تحليل ملامح العروس...
                            </span>
                          ) : (
                            <>
                              <Sparkles size={14} />
                              <span>اقتراح درجات متناسقة مع بشرتكِ</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <div className="flex flex-col gap-2.5 max-h-[280px] overflow-y-auto pl-1">
                          {hairSuggestions.map((sug, idx) => {
                            const isSelected = selectedSuggestion?.colorName === sug.colorName;
                            return (
                              <div
                                key={idx}
                                onClick={() => setSelectedSuggestion(sug)}
                                className={`p-3.5 border-2 rounded-xl text-right cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'border-brand-ink bg-brand-ink text-brand-on-ink'
                                    : 'border-brand-ink/25 bg-brand-canvas text-brand-ink hover:border-brand-ink'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 mb-1.5">
                                  <div
                                    className="w-5 h-5 rounded-full border border-brand-on-ink/40 shadow-sm shrink-0"
                                    style={{ backgroundColor: sug.hexCode }}
                                  />
                                  <span className="text-xs font-black">{sug.colorName}</span>
                                </div>
                                <p
                                  className={`text-[11px] leading-relaxed ${
                                    isSelected ? 'text-brand-on-ink/85' : 'text-brand-ink/75'
                                  }`}
                                >
                                  {sug.explanation}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Catalog Tab */}
                  {[2, 3, 4].includes(step) && activeTab === 'catalog' && (
                    <div className="grid grid-cols-2 gap-3.5 max-h-[380px] overflow-y-auto pl-1">
                      {(step === 3
                        ? CATALOG_MAKEUP
                        : step === 4
                        ? CATALOG_LENSES
                        : CATALOG_HAIR
                      ).map((item) => {
                        const isSelected = referenceImg === item.src;
                        return (
                          <div
                            key={item.id}
                            onClick={() => {
                              setReferenceImg(item.src);
                              setLastReferenceImg(item.src);
                              setStepReferences((prev) => ({ ...prev, [step]: item.src }));
                            }}
                            className={`relative cursor-pointer aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all bg-brand-ink ${
                              isSelected
                                ? 'border-brand-ink ring-2 ring-brand-accent scale-[1.01]'
                                : 'border-brand-ink/25 opacity-85 hover:opacity-100 hover:border-brand-ink'
                            }`}
                          >
                            <img
                              src={item.src}
                              className="w-full h-full object-cover"
                              alt={item.title}
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-ink/95 via-brand-ink/50 to-transparent p-3 pt-8">
                              <span className="text-xs font-bold text-brand-on-ink">{item.title}</span>
                            </div>
                            {isSelected && (
                              <div className="absolute top-2 right-2 w-6 h-6 bg-brand-accent text-brand-on-accent rounded-full flex items-center justify-center border border-brand-ink">
                                <Check size={13} strokeWidth={3} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Bridal Veil Toggle */}
                  {[2, 3].includes(step) && (
                    <div
                      onClick={() => setWithVeil(!withVeil)}
                      className={`mt-5 p-4 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                        withVeil
                          ? 'border-brand-ink bg-brand-ink text-brand-on-ink'
                          : 'border-brand-ink/25 bg-brand-canvas text-brand-ink hover:border-brand-ink'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            withVeil
                              ? 'bg-brand-accent text-brand-on-accent'
                              : 'bg-brand-ink/10 text-brand-ink'
                          }`}
                        >
                          <Sparkles size={14} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-black">إضافة طرحة العروس</span>
                          <span
                            className={`text-[11px] ${
                              withVeil ? 'text-brand-on-ink/75' : 'text-brand-ink/65'
                            }`}
                          >
                            خيار اختياري لإبراز إطلالة الزفاف
                          </span>
                        </div>
                      </div>
                      <div
                        className={`w-11 h-6 rounded-full relative transition-colors ${
                          withVeil ? 'bg-brand-accent' : 'bg-brand-ink/25'
                        }`}
                      >
                        <div
                          className={`absolute top-1 bottom-1 w-4 rounded-full transition-all ${
                            withVeil ? 'left-1 bg-brand-on-accent' : 'right-1 bg-brand-ink'
                          }`}
                        />
                      </div>
                    </div>
                  )}

                  {/* Smart Laser Face Map for Makeup & Lenses */}
                  {(step === 3 || step === 4) && (
                    <div className="mt-5">
                      <VisualFaceMap
                        mode={step === 4 ? 'lenses' : 'makeup'}
                        imageUrl={getTargetImage() || undefined}
                        makeupToggles={makeupToggles}
                        onToggleMakeupZone={(zone) =>
                          setMakeupToggles((prev) => ({ ...prev, [zone]: !prev[zone] }))
                        }
                      />
                    </div>
                  )}

                  {/* Makeup Toggles */}
                  {step === 3 && (
                    <div className="mt-4 flex flex-col gap-2.5">
                      <p className="text-xs font-black text-brand-ink/80">تحديد مناطق نقل المكياج</p>
                      {[
                        { id: 'eyes', label: 'مكياج العيون', sub: 'ظلال، آيلاينر، رموش', value: makeupToggles.eyes },
                        { id: 'lips', label: 'لون الشفاه', sub: 'أحمر شفاه، تحديد، لمعة', value: makeupToggles.lips },
                        {
                          id: 'foundation',
                          label: 'أساس البشرة والكنتور',
                          sub: 'كريم الأساس، البلاشر، الإضاءة',
                          value: makeupToggles.foundation
                        }
                      ].map((toggle) => (
                        <div
                          key={toggle.id}
                          onClick={() =>
                            setMakeupToggles((prev) => ({
                              ...prev,
                              [toggle.id]: !prev[toggle.id as keyof typeof prev]
                            }))
                          }
                          className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                            toggle.value
                              ? 'border-brand-ink bg-brand-ink text-brand-on-ink'
                              : 'border-brand-ink/25 bg-brand-canvas text-brand-ink/75 hover:border-brand-ink'
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="text-xs font-black">{toggle.label}</span>
                            <span
                              className={`text-[11px] mt-0.5 ${
                                toggle.value ? 'text-brand-on-ink/80' : 'text-brand-ink/65'
                              }`}
                            >
                              {toggle.sub}
                            </span>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full flex items-center justify-center border-2 ${
                              toggle.value
                                ? 'bg-brand-accent border-brand-accent'
                                : 'border-brand-ink/40 bg-transparent'
                            }`}
                          >
                            {toggle.value && (
                              <Check size={10} className="text-brand-on-accent" strokeWidth={3} />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Live Calibration Notice for Bridal Makeup Step */}
                  {step === 3 && (
                    <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-brand-canvas border border-brand-ink/15 text-[11px] font-bold text-brand-ink/80 leading-relaxed">
                      يُطبّق مكياج العروس بدقة كاملة (100%) مع تحكم مباشر ومستقل بعد التوليد لكل من العيون والشفاه والبشرة بدءاً من 75%.
                    </div>
                  )}

                  <div className="mt-5 space-y-4">
                    <ImageModelSelector compact disabled={loading} />
                    <SpecialNotesField
                      value={specialNotes}
                      onChange={setSpecialNotes}
                      domain={stepNotesDomain}
                      mode="generate"
                      disabled={loading}
                    />
                  </div>

                  <div className="flex items-center gap-3 mt-5">
                    <button
                      type="button"
                      disabled={loading || !canExecuteStep}
                      onClick={() =>
                        requireConsent(baseImage, () => {
                          void processGeneration(false);
                        })
                      }
                      className={`flex-1 lux-button-solid py-3.5 flex justify-center items-center gap-2 ${
                        loading || !canExecuteStep ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      {loading ? 'جاري التنفيذ...' : 'تطبيق هذه المرحلة'}
                    </button>
                    <button
                      type="button"
                      onClick={() => proceedToNextStep(true)}
                      className="px-5 py-3.5 border border-brand-ink/40 hover:border-brand-ink hover:bg-brand-ink hover:text-brand-on-ink rounded-full text-xs font-bold text-brand-ink transition-colors cursor-pointer"
                    >
                      تخطي
                    </button>
                  </div>
                </div>

                {/* Output Column */}
                <div className="w-full lg:w-[58%] flex flex-col">
                  {!generatedImg ? (
                    <div className="w-full max-w-[440px] mx-auto aspect-[3/4] border-2 border-dashed border-brand-ink/30 bg-brand-canvas flex flex-col items-center justify-center rounded-2xl relative overflow-hidden">
                      <span className="text-xs font-bold text-brand-ink/75 bg-brand-elevated px-5 py-2.5 rounded-full border border-brand-ink/25">
                        بانتظار تطبيق المرحلة للمعاينة هنا
                      </span>
                    </div>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col gap-6 items-center w-full"
                    >
                      {extractedStyleInfo && !loading && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="w-full max-w-[520px] mx-auto p-4 bg-brand-ink text-brand-on-ink rounded-2xl shadow-md"
                        >
                          <h4 className="text-xs font-black text-brand-accent-on-dark flex items-center gap-2 mb-2">
                            <Sparkles size={13} />
                            <span>تحليل الإطلالة المطبّقة</span>
                          </h4>
                          <p className="text-xs text-brand-on-ink/85 leading-relaxed mb-3">
                            {extractedStyleInfo.description}
                          </p>
                          <div className="flex gap-2 flex-wrap items-center">
                            <span className="text-[11px] font-bold text-brand-on-ink/75">الكثافة:</span>
                            <span className="text-[11px] font-black text-brand-on-accent bg-brand-accent px-2.5 py-0.5 rounded-md">
                              {extractedStyleInfo.intensity || 'متوازنة'}
                            </span>
                            {extractedStyleInfo.colors?.map((c: any, i: number) => (
                              <div
                                key={i}
                                className="flex items-center gap-1.5 bg-brand-on-ink/10 px-2.5 py-1 rounded-md border border-brand-on-ink/20"
                              >
                                <div
                                  className="w-3 h-3 rounded-full border border-brand-on-ink/40"
                                  style={{ backgroundColor: c.hex }}
                                />
                                <span className="text-[11px] font-bold text-brand-on-ink">{c.label}</span>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      <div className="w-full max-w-[660px] mx-auto rounded-2xl overflow-hidden shadow-xl border border-brand-ink/25 p-3 bg-brand-canvas">
                        <ImageComparisonSlider
                          beforeImage={
                            step === 3 || step === 4 ? getTargetImage() || baseImage! : baseImage!
                          }
                          beforeLabel={
                            step === 3
                              ? 'قبل المكياج'
                              : step === 4
                              ? 'قبل العدسات'
                              : 'الصورة الأصلية'
                          }
                          afterImage={generatedImg}
                          previousImage={
                            editHistory.length >= 2
                              ? editHistory[editHistory.length - 2]
                              : getTargetImage()
                          }
                          referenceImage={referenceImg || stepReferences[step] || lastReferenceImg}
                          editHistory={editHistory}
                          onSelectHistoryImage={(img, idx) => {
                            setGeneratedImg(img);
                            setEditHistory((prev) => prev.slice(0, idx + 1));
                          }}
                          isLoading={loading}
                          loadingProgress={progress}
                          loadingMessage={loadingMessage}
                          disableLiveBlend={step !== 3 && step !== 4}
                          enableDetailZoom={step === 4}
                          liveBlendZones={
                            step === 3
                              ? [
                                  ...(makeupToggles.eyes
                                    ? [{ id: 'makeup_eyes', labelAr: 'العيون والحواجب', maskZoneId: 'makeup_eyes' }]
                                    : []),
                                  ...(makeupToggles.lips
                                    ? [{ id: 'makeup_lips', labelAr: 'الشفاه والروج', maskZoneId: 'makeup_lips' }]
                                    : []),
                                  ...(makeupToggles.foundation
                                    ? [{ id: 'makeup_skin', labelAr: 'البشرة والبلاشر', maskZoneId: 'makeup_skin' }]
                                    : [])
                                ]
                              : []
                          }
                          defaultLiveBlendPct={step === 4 ? 85 : 75}
                          liveBlendTitleAr={
                            step === 3
                              ? 'المعايرة المباشرة لكثافة مكياج العروس'
                              : step === 4
                              ? 'قوة وضوح عدسات العروس'
                              : undefined
                          }
                          liveBlendPresets={
                            step === 4
                              ? [
                                  { pct: 65, label: 'طبيعي 65%' },
                                  { pct: 85, label: 'واضح 85%' },
                                  { pct: 100, label: 'كامل 100%' }
                                ]
                              : undefined
                          }
                          downloadFileName={`bridal-step-${step}`}
                          bookingContext={{
                            serviceType: 'bride-journey',
                            serviceTitleAr: 'جناح وتجهيز العروس المتكامل',
                            consultationSummary: `المرحلة الحالية: ${FLOW_STEPS[step].title} (عدد التعديلات المتراكمة: ${editHistory.length})${
                              specialNotes.trim() ? `\nملاحظات خاصة: ${specialNotes.trim()}` : ''
                            }`
                          }}
                        />
                      </div>

                      <div className="w-full max-w-[520px] mx-auto flex flex-col gap-3.5 bg-brand-canvas p-5 border border-brand-ink/25 rounded-2xl">
                        <SpecialNotesField
                          value={adjustment}
                          onChange={setAdjustment}
                          domain={stepNotesDomain}
                          mode="refine"
                          disabled={loading}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            requireConsent(baseImage, () => {
                              void processGeneration(true);
                            })
                          }
                          disabled={loading || !adjustment.trim()}
                          className="w-full py-3 px-6 rounded-xl border-2 border-brand-ink bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink text-xs font-black transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          تطبيق التعديل الخاص بأمان
                        </button>
                        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => downloadResultImage(generatedImg, `bridal-step-${step}`)}
                            disabled={loading || !generatedImg}
                            className="flex-1 py-3.5 px-4 rounded-xl border border-brand-ink bg-brand-elevated hover:bg-brand-ink text-brand-ink hover:text-brand-on-ink text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Download size={14} />
                            <span>تحميل الصورة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => proceedToNextStep(false)}
                            className="flex-[1.5] lux-button-solid py-3.5 text-xs gap-2 flex items-center justify-center rounded-xl"
                          >
                            <span>اعتماد والانتقال للمرحلة التالية</span>
                            <ChevronLeft size={15} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}

            {/* STEP 5: FINAL REVEAL */}
            {step === 5 && (
              <motion.div
                key="step5"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="flex flex-col items-center justify-center text-center w-full"
              >
                <div className="mb-8 space-y-2">
                  <span className="inline-block px-4 py-1.5 rounded-full bg-brand-ink text-brand-on-ink text-xs font-black">
                    اكتملت جميع المراحل · تعديلات تراكمية محفوظة ({editHistory.length})
                  </span>
                  <h3 className="font-serif text-4xl md:text-5xl font-bold text-brand-ink">
                    إطلالتكِ الملكية النهائية
                  </h3>
                </div>

                <div className="w-full max-w-[720px] mx-auto mb-8">
                  <ImageComparisonSlider
                    beforeImage={baseImage!}
                    afterImage={
                      generatedImg ||
                      editHistory[editHistory.length - 1] ||
                      history[3] ||
                      history[2] ||
                      history[1] ||
                      history[0] ||
                      baseImage!
                    }
                    previousImage={editHistory.length >= 2 ? editHistory[editHistory.length - 2] : null}
                    referenceImage={lastReferenceImg}
                    editHistory={editHistory}
                    onSelectHistoryImage={(img, idx) => {
                      setGeneratedImg(img);
                      setEditHistory((prev) => prev.slice(0, idx + 1));
                    }}
                    isLoading={loading}
                    loadingProgress={progress}
                    loadingMessage={loadingMessage}
                    disableLiveBlend={true}
                    downloadFileName="bridal-final-look"
                    bookingContext={{
                      serviceType: 'bride-journey',
                      serviceTitleAr: 'جناح وتجهيز العروس — الإطلالة النهائية',
                      consultationSummary: `إطلالة العروس النهائية المعتمدة (عدد التعديلات المتراكمة: ${editHistory.length})`
                    }}
                  />
                </div>

                {/* Additional Cumulative Refinements */}
                <div className="w-full max-w-xl mx-auto mb-8 flex flex-col gap-3 bg-brand-canvas p-5 border border-brand-ink/25 rounded-2xl">
                  <SpecialNotesField
                    value={adjustment}
                    onChange={setAdjustment}
                    domain="bridal"
                    mode="refine"
                    titleAr={`ملاحظات خاصة لتعديل الإطلالة النهائية (#${editHistory.length + 1})`}
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const currentFinal =
                        generatedImg ||
                        editHistory[editHistory.length - 1] ||
                        history[3] ||
                        history[2] ||
                        history[1] ||
                        history[0] ||
                        baseImage;
                      if (!currentFinal || !adjustment.trim()) return;
                      requireConsent(baseImage, () => {
                        setGeneratedImg(currentFinal);
                        setTimeout(() => {
                          void processGeneration(true);
                        }, 0);
                      });
                    }}
                    disabled={loading || !adjustment.trim()}
                    className="w-full py-3 px-6 rounded-xl border-2 border-brand-ink bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink text-xs font-black whitespace-nowrap disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    تطبيق التعديل #{editHistory.length + 1} بأمان
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      downloadResultImage(
                        generatedImg ||
                          editHistory[editHistory.length - 1] ||
                          history[3] ||
                          history[2] ||
                          history[1] ||
                          history[0] ||
                          baseImage,
                        'bridal-final-look'
                      )
                    }
                    className="lux-button-solid flex items-center gap-2.5 px-8 py-3.5 text-xs"
                  >
                    <Download size={15} />
                    <span>تحميل الإطلالة النهائية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(0);
                      setBaseImage(null);
                      setHistory([]);
                      setEditHistory([]);
                      setStepReferences({});
                      setLastReferenceImg(null);
                    }}
                    className="lux-button flex items-center gap-2.5 px-8 py-3.5 text-xs"
                  >
                    <Wand2 size={14} />
                    <span>بدء جلسة جديدة</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <input type="file" hidden accept="image/*" ref={fileInputRef} onChange={handleUploadRef} />

      <AnimatePresence>
        {showGuidelines && (
          <GuidelinesModal
            onAcknowledge={handleGuidelinesAck}
            onCancel={() => setShowGuidelines(false)}
          />
        )}
      </AnimatePresence>

      {imageToCrop && (
        <CropModal
          imageSrc={imageToCrop}
          onCropComplete={handleCropComplete}
          onCropCancel={() => setImageToCrop(null)}
        />
      )}

      <SimulationConsentModal
        isOpen={isConsentOpen}
        onConfirm={handleConfirmConsent}
        onCancel={handleCancelConsent}
      />
    </div>
  );
}
