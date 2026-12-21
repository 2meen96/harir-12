import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { UploadCloud, ArrowLeft, Camera, Palette, Sparkles, Download, Crop } from 'lucide-react';
import { motion } from 'motion/react';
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
import { useAuth, saveTryOn } from '../services/firebase';
import ImageComparisonSlider from '../components/ImageComparisonSlider';
import CropModal from '../components/CropModal';
import { VisualFaceMap } from '../components/VisualFaceMap';
import SpecialNotesField, { type SpecialNotesDomain } from '../components/SpecialNotesField';
import ImageModelSelector from '../components/ImageModelSelector';
import SimulationConsentModal from '../components/SimulationConsentModal';
import { useSimulationConsent } from '../hooks/useSimulationConsent';
import { downloadResultImage } from '../utils/downloadImage';
import { smartAutoCropPortrait } from '../utils/smartFaceCrop';

const SERVICE_TITLES_AR: Record<string, { title: string; subtitle: string }> = {
  'hair-color': {
    title: 'استوديو صبغات وتلوين الشعر',
    subtitle: 'جرّبي درجات الألوان العالمية أو ارفعي صورة مرجعية لمطابقتها بدقة فورية'
  },
  'makeup-transfer': {
    title: 'استوديو المكياج الاحترافي',
    subtitle: 'نقل إطلالات المكياج الكاملة مع التحكم الذكي في مناطق الوجه وكثافة اللون'
  },
  'nail-art': {
    title: 'استوديو تصميم الأظافر والمانيكير',
    subtitle: 'معاينة ألوان ونقوش الأظافر العصرية مباشرة قبل التنفيذ'
  },
  lenses: {
    title: 'استوديو عدسات العيون التجميلية',
    subtitle: 'اختبري درجات العدسات الطبيعية والملونة بتناغم واقعي مع إضاءة العين'
  }
};

export default function TryOn() {
  const location = useLocation();
  const { user } = useAuth();
  const { serviceId: rawServiceId, styleImage } = location.state || {};
  const serviceId: string = rawServiceId || 'hair-color';

  const serviceHeader = SERVICE_TITLES_AR[serviceId] || {
    title: 'الاستوديو التجميلي التفاعلي',
    subtitle: 'محاكاة واقعية عالية الدقة مع الحفاظ الكامل على ملامحكِ الطبيعية'
  };

  const [targetImage, setTargetImage] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [editHistory, setEditHistory] = useState<string[]>([]);
  const [specialNotes, setSpecialNotes] = useState('');
  const [adjustment, setAdjustment] = useState('');
  const [loading, setLoading] = useState(false);
  const {
    isConsentOpen,
    requireConsent,
    handleConfirmConsent,
    handleCancelConsent
  } = useSimulationConsent();

  const notesDomain: SpecialNotesDomain =
    serviceId === 'makeup-transfer'
      ? 'makeup'
      : serviceId === 'hair-color' || serviceId === 'hair-styling'
      ? 'hair'
      : serviceId === 'lenses'
      ? 'lenses'
      : serviceId === 'nail-art'
      ? 'nails'
      : 'medical-female';

  const [progress, setProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('');
  const progressInterval = useRef<NodeJS.Timeout | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analyzingHair, setAnalyzingHair] = useState(false);
  const [hairSuggestions, setHairSuggestions] = useState<AIStyleSuggestion[]>([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState<AIStyleSuggestion | null>(null);
  const [manualColor, setManualColor] = useState('');
  const [localStyleImage, setLocalStyleImage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upload' | 'manual' | 'ai'>('manual');
  const [makeupToggles, setMakeupToggles] = useState({ eyes: true, lips: true, foundation: true });

  const [detectedPalette, setDetectedPalette] = useState<ColorPaletteItem[]>([]);
  const [detectingPalette, setDetectingPalette] = useState(false);
  const [extractedStyleInfo, setExtractedStyleInfo] = useState<any>(null);

  const [isDraggingRef, setIsDraggingRef] = useState(false);
  const [isDraggingTarget, setIsDraggingTarget] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const localStyleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isMounted = true;
    const styleImg = localStyleImage || styleImage;
    if (styleImg && serviceId !== 'hair-styling') {
      setDetectingPalette(true);
      extractColorPalette(styleImg, serviceId === 'makeup-transfer' ? 'makeup' : 'hair')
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
  }, [localStyleImage, styleImage, serviceId]);

  const [originalTargetUncropped, setOriginalTargetUncropped] = useState<string | null>(null);
  const [smartCropNoticeAr, setSmartCropNoticeAr] = useState<string | null>(null);
  const [manualCropSource, setManualCropSource] = useState<string | null>(null);

  const applyUploadedTarget = async (rawDataUrl: string) => {
    const smartRes = await smartAutoCropPortrait(rawDataUrl, {
      maxDim: 1400,
      quality: 0.9,
      skipFaceCrop: serviceId === 'nail-art'
    });
    setOriginalTargetUncropped(smartRes.originalBase64);
    setSmartCropNoticeAr(smartRes.wasAutoCropped ? smartRes.reasonAr : null);
    setTargetImage(smartRes.imageBase64);
    setResultImage(null);
    setEditHistory([]);
    setHairSuggestions([]);
    setSelectedSuggestion(null);
    setManualColor('');
    setLocalStyleImage(null);
    setSpecialNotes('');
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawUrl = reader.result as string;
        if (rawUrl) await applyUploadedTarget(rawUrl);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleLocalStyleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalStyleImage(reader.result as string);
        setManualColor('');
        setSelectedSuggestion(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOverRef = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingRef(true);
  };

  const handleDragLeaveRef = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingRef(false);
  };

  const handleDropRef = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingRef(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalStyleImage(reader.result as string);
        setManualColor('');
        setSelectedSuggestion(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOverTarget = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingTarget(true);
  };

  const handleDragLeaveTarget = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingTarget(false);
  };

  const handleDropTarget = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingTarget(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawUrl = reader.result as string;
        if (rawUrl) await applyUploadedTarget(rawUrl);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleHairAnalysis = async () => {
    if (!targetImage) return;
    setAnalyzingHair(true);
    setErrorMsg(null);
    try {
      const suggestions = await suggestStyles(targetImage, serviceId);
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
          : err.message || 'تعذر إتمام التحليل حالياً، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setAnalyzingHair(false);
    }
  };

  const processGeneration = async (isRefinement = false) => {
    setErrorMsg(null);
    if (!isRefinement) setExtractedStyleInfo(null);
    if (!targetImage || !user) {
      if (!user) setErrorMsg('يرجى تسجيل الدخول أولاً لتشغيل المحاكاة التجميلية.');
      return;
    }

    if (
      ['hair-color', 'makeup-transfer', 'nail-art', 'lenses'].includes(serviceId) &&
      !styleImage &&
      !localStyleImage &&
      !isRefinement &&
      !selectedSuggestion &&
      manualColor.trim() === ''
    ) {
      setErrorMsg('يرجى رفع صورة مرجعية، أو اختيار اقتراح ذكي، أو كتابة الدرجة المطلوبة.');
      return;
    }

    setLoading(true);
    setProgress(0);
    setLoadingMessage('نُحلل ملامح الوجه...');

    progressInterval.current = setInterval(() => {
      setProgress((prev) => Math.min(prev + Math.random() * 5 + 1, 95));
    }, 600);

    try {
      const promptMap: Record<string, string> = {
        'hair-color':
          "CRITICAL INSTRUCTION: You are an expert hair colorist AI. Your ONLY job is to change the color of the hair in the TARGET USER IMAGE to exactly match the hair color in the STYLE REFERENCE IMAGE.\n\nMANDATE:\n1. The original hair color in the TARGET USER IMAGE must be 100% REPLACED and OVERWRITTEN.\n2. Do NOT try to blend the new color with the old color. If the target is dark black and the reference is bright blonde, the result MUST BE bright blonde.\n3. Make sure to color EVERY SINGLE strand of hair, including the roots and the ends.\n4. You are strictly forbidden from altering the target user's face, skin tone, makeup, eyes, lips, under-eye area, hands, or background. ANY color spill onto the skin or makeup is a complete failure. Only the hair strands should change color. Keep the original lipstick and eyeshadow EXACTLY the same.",
        'makeup-transfer':
          "CRITICAL INSTRUCTION: You are performing a MAKEUP TRANSFER operation. Extract the FULL MAKEUP LOOK from the Style Reference (lipstick, foundation, eyeshadow, eyeliner, blush).\n\nMANDATE:\n1. Apply this exact makeup onto the Target User vividly.\n2. DO NOT change the user's hair color, facial structure, identity, or background.\n3. The final output must be exactly the TARGET USER wearing the reference's complete makeup.",
        'nail-art':
          "CRITICAL INSTRUCTION: You are performing a NAIL ART transfer. Apply the exact nail polish color and art from the Style Reference onto the user's nails.\n\nMANDATE:\n1. ONLY alter the nails.\n2. DO NOT alter the hands, skin tone, rings, or background.",
        'fillers-botox':
          "CRITICAL INSTRUCTION: You are performing a SUBTLE AESTHETIC enhancement. Apply a highly subtle, natural-looking aesthetic touch (e.g., smoothed fine lines, subtle lip hydration) inspired by the Style Reference.\n\nMANDATE: MUST preserve 100% of the user's core facial identity, makeup, eye shape, hair, and bone structure.",
        lenses:
          'CRITICAL INSTRUCTION: You are performing an EYE COLOR change. Extract the exact eye (iris) color from the Style Reference and apply it to the Target User Image.\n\nMANDATE:\n1. ONLY alter the irises.\n2. DO NOT change the facial identity, skin, makeup, hair, or background.'
      };

      let basePrompt =
        promptMap[serviceId] ||
        'Perform highly precise AR try-on matching the reference image. Preserve core identity completely.';
      let userImagePayload = resultImage || targetImage;
      let styleImagePayload: string | undefined = localStyleImage || styleImage;

      if (serviceId === 'hair-color' && manualColor.trim() !== '' && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert hair colorist AI. Change the color of the hair in the TARGET USER IMAGE to exactly this color: ${manualColor.trim()}.
MANDATE:
1. The original hair color MUST be 100% REPLACED.
2. Color EVERY SINGLE strand of hair.
3. Protect the user's face, skin tone, makeup, lips, and under-eye area completely. ONLY change the hair color.`;
      } else if (serviceId === 'hair-color' && selectedSuggestion && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert hair colorist AI. Change the color of the hair in the TARGET USER IMAGE to exactly: ${selectedSuggestion.colorName} (Hex: ${selectedSuggestion.hexCode}).
MANDATE:
1. The original hair color MUST be 100% REPLACED.
2. Color EVERY SINGLE strand of hair.
3. Protect the user's face, skin tone, makeup, lips, and under-eye area completely. ONLY change the hair color.`;
      } else if (serviceId === 'makeup-transfer' && manualColor.trim() !== '' && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert makeup artist AI. Apply exactly this makeup style to the TARGET USER IMAGE: ${manualColor.trim()}.
MANDATE:
1. Apply the makeup vividly and realistically.
2. Protect the user's hair color, facial identity, eye color, and background perfectly. ONLY apply makeup.`;
      } else if (serviceId === 'makeup-transfer' && selectedSuggestion && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert makeup artist AI. Apply exactly this makeup style to the TARGET USER IMAGE: ${selectedSuggestion.colorName}.
MANDATE:
1. Apply the makeup vividly and realistically.
2. Protect the user's hair color, facial identity, eye color, and background perfectly. ONLY apply makeup.`;
      } else if (serviceId === 'nail-art' && manualColor.trim() !== '' && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert nail artist AI. Change the nail polish/art in the TARGET USER IMAGE to exactly this style: ${manualColor.trim()}.
MANDATE:
1. Change ONLY the nails.
2. Protect the hands, skin tone, rings, background, and everything else entirely.`;
      } else if (serviceId === 'nail-art' && selectedSuggestion && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert nail artist AI. Change the nail polish/art in the TARGET USER IMAGE to exactly this style: ${selectedSuggestion.colorName} (Hex: ${selectedSuggestion.hexCode}).
MANDATE:
1. Change ONLY the nails.
2. Protect the hands, skin tone, rings, background, and everything else entirely.`;
      } else if (serviceId === 'lenses' && manualColor.trim() !== '' && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert AI photo editor. Change the eye color of the TARGET USER IMAGE to exactly this description/hex: ${manualColor.trim()}.
MANDATE:
1. ONLY alter the irises.
2. Protect the face, skin tone, makeup, hair, and background completely.`;
      } else if (serviceId === 'lenses' && selectedSuggestion && !isRefinement) {
        styleImagePayload = undefined;
        basePrompt = `CRITICAL INSTRUCTION: You are an expert AI photo editor. Change the eye color of the TARGET USER IMAGE to exactly: ${selectedSuggestion.colorName} (Hex: ${selectedSuggestion.hexCode}).
MANDATE:
1. ONLY alter the irises.
2. Protect the face, skin tone, makeup, hair, and background completely.`;
      }

      if (isRefinement && adjustment.trim() !== '' && resultImage) {
        setLoadingMessage('نوازن ملاحظة التعديل بدقة لمنع التشويه...');
        const harmonizedRevision = await harmonizeSpecialNote({
          rawNote: adjustment,
          serviceContext: `Post-result visual refinement for ${serviceId}`,
          mode: 'refine'
        });
        const revisionDirective = harmonizedRevision.safeRefinementEn || adjustment.trim();
        const guardedBlock = buildGuardedSpecialNotesPromptBlock(harmonizedRevision);

        userImagePayload = resultImage;
        styleImagePayload = undefined;
        basePrompt = `[CLIENT REVISION REQUEST]: ${revisionDirective}

CRITICAL MANDATE:
1. EXTREME ISOLATION: ONLY change the specific element mentioned in the revision request. Do absolutely nothing else.
2. For example, if asked to change the eyeshadow color, you MUST keep the lipstick, eyeliner, blush, and foundation EXACTLY the same color and style they currently are. Do NOT touch any other facial feature.
3. If asked to change lipstick, keep eyes EXACTLY as they are.
4. Protect the identity, lighting, background, and skin texture completely.${guardedBlock}`;
      } else if (!isRefinement && specialNotes.trim() !== '') {
        setLoadingMessage('نوازن ملاحظاتكِ الخاصة بدقة لمنع التشويه...');
        const harmonizedInitial = await harmonizeSpecialNote({
          rawNote: specialNotes,
          serviceContext: `Initial virtual try-on generation for ${serviceId}`,
          mode: 'generate'
        });
        basePrompt += buildGuardedSpecialNotesPromptBlock(harmonizedInitial);
      }

      if (styleImagePayload && styleImagePayload.startsWith('http')) {
        try {
          const res = await fetch(styleImagePayload);
          if (!res.ok) throw new Error(`Failed to fetch image: ${res.statusText}`);
          const blob = await res.blob();
          styleImagePayload = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => resolve(reader.result as string);
          });
        } catch (e) {
          console.error('Failed to convert image url to base64', e);
          throw new Error('فشل تحميل الصورة المرجعية. يرجى اختيار صورة أخرى.');
        }
      }

      const operationType =
        serviceId === 'hair-color'
          ? 'hair'
          : serviceId === 'makeup-transfer'
          ? 'makeup'
          : 'general';

      let styleDetailsObj = null;
      if (styleImagePayload && !isRefinement && (operationType === 'makeup' || operationType === 'hair')) {
        setLoadingMessage('نستخلص الألوان المرجعية بدقة...');
        try {
          styleDetailsObj = await extractStyleDetails(styleImagePayload, operationType);
          setExtractedStyleInfo(styleDetailsObj);
        } catch (e) {
          console.error('Failed to extract specific style details', e);
        }
      }

      setLoadingMessage('نطبق اللمسات التجميلية الآن...');
      const result = await simulateAR(
        userImagePayload,
        styleImagePayload,
        basePrompt,
        operationType,
        serviceId === 'makeup-transfer' ? makeupToggles : undefined,
        serviceId === 'makeup-transfer' ? 100 : undefined,
        styleDetailsObj
      );

      setResultImage(result);
      setEditHistory((prev) => [...prev, result]);
      if (isRefinement) {
        setAdjustment('');
      }

      saveTryOn(user.uid, serviceId, styleImage, targetImage, result).catch(console.error);
    } catch (err: any) {
      console.error(err);
      const isQuotaExceeded =
        err?.message?.includes('429') ||
        err?.status === 'RESOURCE_EXHAUSTED' ||
        err?.message?.includes('quota');
      setErrorMsg(
        isQuotaExceeded
          ? 'تم بلوغ الحد المؤقت للخدمة حالياً، يرجى المحاولة بعد قليل.'
          : err?.message || 'تعذر تنفيذ المحاكاة، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      if (progressInterval.current) clearInterval(progressInterval.current);
      setProgress(100);
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 md:py-12">
      <div className="mb-10 text-center space-y-2 border-b border-brand-ink/20 pb-6">
        <span className="text-xs font-bold text-brand-accent-text block">
          المحاكاة التجميلية التفاعلية عالية الدقة
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-brand-ink">
          {serviceHeader.title}
        </h1>
        <p className="text-xs sm:text-sm text-brand-ink/75 max-w-xl mx-auto">
          {serviceHeader.subtitle}
        </p>
      </div>

      {!resultImage ? (
        <>
          {['hair-color', 'makeup-transfer', 'nail-art', 'lenses'].includes(serviceId) ? (
            <div
              className={`grid grid-cols-1 ${
                targetImage ? 'md:grid-cols-2' : ''
              } gap-10 items-start justify-items-center max-w-4xl mx-auto`}
            >
              {/* Step 1: Target Upload */}
              <div className="space-y-4 flex flex-col items-center">
                <p className="font-black text-xs text-brand-accent-text">
                  الخطوة 1: ارفعي صورتكِ الشخصية
                </p>

                {!targetImage ? (
                  <div
                    className={`w-64 aspect-[3/4] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors bg-brand-elevated shadow-md ${
                      isDraggingTarget
                        ? 'border-brand-ink bg-brand-accent/30'
                        : 'border-brand-ink/35 hover:border-brand-ink'
                    }`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOverTarget}
                    onDragLeave={handleDragLeaveTarget}
                    onDrop={handleDropTarget}
                  >
                    <Camera size={38} className="mb-3 text-brand-accent-text" />
                    <p className="font-black text-xs text-brand-ink">
                      {isDraggingTarget ? 'أفلتي الصورة هنا' : 'التقطي أو ارفعي صورة'}
                    </p>
                    <span className="text-[11px] text-brand-ink/70 mt-1.5">
                      أو اسحبي الصورة وأفلتيها هنا
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="w-64 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-brand-ink relative shadow-lg bg-brand-ink">
                      <img src={targetImage} alt="الصورة الأساسية" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setTargetImage(null);
                          setOriginalTargetUncropped(null);
                          setSmartCropNoticeAr(null);
                          setSelectedSuggestion(null);
                          setManualColor('');
                          setLocalStyleImage(null);
                        }}
                        className="absolute top-2.5 right-2.5 bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer"
                      >
                        تغيير
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualCropSource(originalTargetUncropped || targetImage)}
                        className="absolute bottom-2.5 left-2.5 bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Crop size={12} />
                        <span>قصّ يدوي</span>
                      </button>
                    </div>
                    {smartCropNoticeAr && (
                      <div className="w-64 px-3 py-2 rounded-xl bg-brand-accent/25 border border-brand-ink/25 text-center space-y-1">
                        <p className="text-[11px] font-bold text-brand-ink leading-snug">
                          {smartCropNoticeAr}
                        </p>
                        {originalTargetUncropped && originalTargetUncropped !== targetImage && (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetImage(originalTargetUncropped);
                              setSmartCropNoticeAr(null);
                            }}
                            className="text-[10px] font-black underline text-brand-ink hover:opacity-75 cursor-pointer"
                          >
                            استرجاع الصورة كاملة
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <input type="file" hidden accept="image/*" ref={fileInputRef} onChange={handleUpload} />
              </div>

              {/* Step 2: Color / Style Strategy */}
              {targetImage && (
                <div className="w-full max-w-md space-y-5 flex flex-col">
                  <p className="font-black text-xs text-brand-accent-text text-center">
                    الخطوة 2: اختاري طريقة تحديد الإطلالة
                  </p>

                  <div className="flex bg-brand-ink/10 border border-brand-ink/25 p-1 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('upload')}
                      className={`flex-1 py-2.5 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                        activeTab === 'upload'
                          ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                          : 'text-brand-ink/80 hover:text-brand-ink'
                      }`}
                    >
                      صورة مرجعية
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('manual')}
                      className={`flex-1 py-2.5 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                        activeTab === 'manual'
                          ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                          : 'text-brand-ink/80 hover:text-brand-ink'
                      }`}
                    >
                      كتابة اللون
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ai')}
                      className={`flex-1 py-2.5 text-xs font-black transition-colors rounded-lg cursor-pointer ${
                        activeTab === 'ai'
                          ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                          : 'text-brand-ink/80 hover:text-brand-ink'
                      }`}
                    >
                      اقتراح ذكي
                    </button>
                  </div>

                  <div className="min-h-[190px] flex flex-col justify-center">
                    {activeTab === 'upload' && (
                      <div className="space-y-4 flex flex-col items-center">
                        <p className="text-xs text-brand-ink/75 text-center">
                          لديكِ صورة لإطلالة أعجبتكِ؟ سنطابق درجتها وتفاصيلها بدقة.
                        </p>
                        {!(localStyleImage || styleImage) ? (
                          <div
                            onClick={() => localStyleInputRef.current?.click()}
                            onDragOver={handleDragOverRef}
                            onDragLeave={handleDragLeaveRef}
                            onDrop={handleDropRef}
                            className={`w-48 aspect-[3/4] border-2 border-dashed rounded-2xl cursor-pointer flex flex-col items-center justify-center p-4 text-center transition-colors bg-brand-elevated ${
                              isDraggingRef
                                ? 'border-brand-ink bg-brand-accent/25'
                                : 'border-brand-ink/35 hover:border-brand-ink'
                            }`}
                          >
                            <UploadCloud size={26} className="mb-2 text-brand-accent-text" />
                            <span className="text-xs font-black text-brand-ink">
                              {isDraggingRef ? 'أفلتي هنا' : 'رفع صورة مرجعية'}
                            </span>
                            <span className="text-[11px] text-brand-ink/65 mt-1.5">أو بالسحب والإفلات</span>
                          </div>
                        ) : (
                          <div className="relative w-48 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-brand-ink bg-brand-ink shadow-md">
                            <img
                              src={localStyleImage || styleImage || ''}
                              alt="الصورة المرجعية"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setLocalStyleImage(null)}
                              className="absolute top-2 right-2 bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer"
                            >
                              إزالة
                            </button>
                          </div>
                        )}
                        <input
                          type="file"
                          hidden
                          accept="image/*"
                          ref={localStyleInputRef}
                          onChange={handleLocalStyleUpload}
                        />

                        {detectingPalette && (
                          <div className="mt-2 flex items-center justify-center gap-2 p-3.5 border border-brand-ink/20 rounded-xl bg-brand-elevated w-full text-xs font-bold text-brand-ink">
                            <span className="w-3 h-3 rounded-full border-2 border-brand-ink/25 border-t-brand-ink animate-spin" />
                            <span>جاري استخلاص لوحة الألوان...</span>
                          </div>
                        )}

                        {!detectingPalette && detectedPalette.length > 0 && (
                          <div className="mt-2 flex flex-col gap-3 p-4 border border-brand-ink/25 rounded-xl bg-brand-elevated w-full">
                            <span className="text-xs font-black text-brand-ink flex items-center gap-2">
                              <Palette size={14} className="text-brand-accent-text" />
                              <span>
                                الألوان المستخلصة ({serviceId === 'makeup-transfer' ? 'المكياج' : 'الشعر'})
                              </span>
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
                      </div>
                    )}

                    {activeTab === 'manual' && (
                      <div className="space-y-3">
                        <p className="text-xs text-brand-ink/75 text-center">
                          اكتبي الدرجة أو الستايل المطلوب أو اختاري اللون مباشرة من لوحة الألوان.
                        </p>
                        <div className="relative flex items-center">
                          <input
                            type="color"
                            className="absolute left-3 w-8 h-8 opacity-0 cursor-pointer z-10"
                            onChange={(e) => {
                              const val = e.target.value;
                              setManualColor(val);
                              setSelectedSuggestion(null);
                              setLocalStyleImage(null);
                            }}
                            title="اختيار درجة اللون"
                          />
                          <div
                            className="absolute left-3 w-8 h-8 rounded-lg pointer-events-none border-2 border-brand-ink/40 flex items-center justify-center bg-brand-canvas"
                            style={{
                              backgroundColor: manualColor.match(/^#[0-9a-fA-F]{6}$/)
                                ? manualColor
                                : undefined
                            }}
                          >
                            {!manualColor.match(/^#[0-9a-fA-F]{6}$/) && (
                              <Palette size={14} className="text-brand-ink" />
                            )}
                          </div>
                          <input
                            type="text"
                            placeholder="مثال: أشقر رمادي فاتح، بني شوكولاتة، سموكي ناعم..."
                            value={manualColor}
                            onChange={(e) => {
                              setManualColor(e.target.value);
                              setSelectedSuggestion(null);
                              setLocalStyleImage(null);
                            }}
                            className="w-full bg-brand-elevated border-2 border-brand-ink/30 p-3.5 pl-14 text-xs font-bold text-brand-ink rounded-xl placeholder:text-brand-ink/50 focus:border-brand-ink focus:outline-none transition-colors"
                          />
                        </div>
                      </div>
                    )}

                    {activeTab === 'ai' && (
                      <div className="space-y-4">
                        <p className="text-xs text-brand-ink/75 text-center">
                          دعِي النظام يحلل لون بشرتكِ وملامحكِ ويقترح أنسب الدرجات لكِ تلقائياً.
                        </p>
                        <button
                          type="button"
                          onClick={handleHairAnalysis}
                          disabled={analyzingHair}
                          className="w-full py-3.5 bg-brand-ink text-brand-on-ink hover:bg-brand-accent hover:text-brand-on-accent border-2 border-brand-ink text-xs font-black rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {analyzingHair ? (
                            <span className="animate-pulse">جاري تحليل الملامح...</span>
                          ) : (
                            <>
                              <Sparkles size={15} />
                              <span>تحليل البشرة واقتراح الدرجات</span>
                            </>
                          )}
                        </button>

                        {hairSuggestions.length > 0 && (
                          <div className="flex flex-col gap-2.5 mt-3 max-h-[280px] overflow-y-auto pl-1">
                            {hairSuggestions.map((sug, i) => {
                              const isSelected = selectedSuggestion?.colorName === sug.colorName;
                              return (
                                <div
                                  key={i}
                                  onClick={() => {
                                    setSelectedSuggestion(sug === selectedSuggestion ? null : sug);
                                    if (sug !== selectedSuggestion) {
                                      setManualColor('');
                                      setLocalStyleImage(null);
                                    }
                                  }}
                                  className={`p-3.5 border-2 rounded-xl text-right cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-brand-ink bg-brand-ink text-brand-on-ink'
                                      : 'border-brand-ink/25 bg-brand-elevated text-brand-ink hover:border-brand-ink'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 mb-1.5">
                                    <div
                                      className="w-5 h-5 rounded-full border border-brand-on-ink/40 shrink-0 shadow-sm"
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
                  </div>

                  {/* Makeup & Lenses Smart Laser Node Targeting HUD */}
                  {(serviceId === 'makeup-transfer' || serviceId === 'lenses') && (
                    <div className="mt-2 w-full">
                      <VisualFaceMap
                        mode={serviceId === 'lenses' ? 'lenses' : 'makeup'}
                        imageUrl={targetImage || undefined}
                        makeupToggles={makeupToggles}
                        onToggleMakeupZone={(zone) =>
                          setMakeupToggles((prev) => ({ ...prev, [zone]: !prev[zone] }))
                        }
                      />
                    </div>
                  )}

                  {/* Makeup Transfer Toggles */}
                  {serviceId === 'makeup-transfer' && (
                    <div className="flex flex-col gap-2.5 w-full">
                      <p className="text-xs font-black text-brand-ink/80 text-center">
                        تحديد مناطق نقل المكياج
                      </p>
                      {[
                        {
                          id: 'eyes',
                          label: 'مكياج العيون',
                          sub: 'الظلال، الآيلاينر، الرموش',
                          value: makeupToggles.eyes
                        },
                        {
                          id: 'lips',
                          label: 'لون الشفاه',
                          sub: 'أحمر الشفاه، الملمع، التحديد',
                          value: makeupToggles.lips
                        },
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
                              : 'border-brand-ink/25 bg-brand-elevated text-brand-ink/70 hover:border-brand-ink'
                          }`}
                        >
                          <div className="flex flex-col text-right">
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
                            className={`w-4 h-4 rounded-full flex items-center justify-center border-2 transition-all ${
                              toggle.value
                                ? 'bg-brand-accent border-brand-accent'
                                : 'border-brand-ink/40 bg-transparent'
                            }`}
                          >
                            {toggle.value && <div className="w-1.5 h-1.5 rounded-full bg-brand-on-accent" />}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Live Calibration Notice for Makeup Transfer */}
                  {serviceId === 'makeup-transfer' && (
                    <div className="w-full px-3.5 py-2.5 rounded-xl bg-brand-elevated border border-brand-ink/15 text-[11px] font-bold text-brand-ink/80 leading-relaxed">
                      يُطبّق المكياج بدقة كاملة (100%) ويُعرض بعد التوليد بمعايرة مباشرة لكل منطقة (العيون · الشفاه · البشرة) بدءاً من 75% لتتمكني من الزيادة أو التخفيف فوراً.
                    </div>
                  )}

                  {/* Image Generation Model & Estimated Cost Selector */}
                  <ImageModelSelector compact disabled={loading} />

                  {/* Optional Special Notes */}
                  <SpecialNotesField
                    value={specialNotes}
                    onChange={setSpecialNotes}
                    domain={notesDomain}
                    mode="generate"
                    disabled={loading}
                  />

                  {/* Error & Generate CTA */}
                  <div className="pt-4 border-t border-brand-ink/20 flex flex-col items-center gap-3">
                    {errorMsg && (
                      <div className="w-full p-3.5 border-2 border-brand-accent bg-brand-ink text-brand-on-ink rounded-xl text-center text-xs font-bold leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        requireConsent(targetImage, () => {
                          void processGeneration(false);
                        })
                      }
                      disabled={!targetImage || loading}
                      className={`lux-button-solid w-full flex items-center justify-center gap-2 py-4 ${
                        !targetImage || loading ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      {loading ? (
                        <div className="flex flex-col items-center justify-center w-full">
                          <span className="text-xs font-black">
                            {loadingMessage} ({Math.floor(progress)}%)
                          </span>
                          <div className="w-3/4 h-1 bg-brand-on-accent/25 rounded-full mt-2 overflow-hidden">
                            <div
                              className="h-full bg-brand-on-accent transition-all duration-300"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          <span>توليد المحاكاة الآن</span>
                          <ArrowLeft size={16} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* --- OTHER SERVICES --- */
            <div
              className={`grid grid-cols-1 ${
                styleImage ? 'md:grid-cols-2' : ''
              } gap-10 items-center justify-items-center max-w-4xl mx-auto`}
            >
              {styleImage && (
                <div className="space-y-4 flex flex-col items-center w-full max-w-sm">
                  <p className="font-black text-xs text-brand-ink">الصورة المرجعية المختارة</p>
                  <div className="w-48 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-brand-ink/30 bg-brand-elevated shadow-md">
                    <img
                      src={styleImage}
                      alt="الإطلالة المرجعية"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  {detectingPalette && (
                    <div className="flex items-center justify-center gap-2 p-3.5 border border-brand-ink/20 rounded-xl bg-brand-elevated w-full text-xs font-bold text-brand-ink">
                      <span className="w-3 h-3 rounded-full border-2 border-brand-ink/25 border-t-brand-ink animate-spin" />
                      <span>جاري استخلاص الألوان...</span>
                    </div>
                  )}

                  {!detectingPalette && detectedPalette.length > 0 && (
                    <div className="flex flex-col gap-3 p-4 border border-brand-ink/25 rounded-xl bg-brand-elevated w-full">
                      <span className="text-xs font-black text-brand-ink flex items-center justify-center gap-2">
                        <Palette size={14} className="text-brand-accent-text" />
                        <span>لوحة الألوان المستخلصة</span>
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
                </div>
              )}

              {/* Target Upload */}
              <div className="space-y-5 flex flex-col items-center w-full max-w-md">
                <p className="font-black text-xs text-brand-accent-text">ارفعي صورتكِ الشخصية</p>

                {!targetImage ? (
                  <div
                    className={`w-64 aspect-[3/4] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors bg-brand-elevated shadow-md ${
                      isDraggingTarget
                        ? 'border-brand-ink bg-brand-accent/25'
                        : 'border-brand-ink/35 hover:border-brand-ink'
                    }`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOverTarget}
                    onDragLeave={handleDragLeaveTarget}
                    onDrop={handleDropTarget}
                  >
                    <Camera size={38} className="mb-3 text-brand-accent-text" />
                    <p className="font-black text-xs text-brand-ink">
                      {isDraggingTarget ? 'أفلتي الصورة هنا' : 'التقطي أو ارفعي صورة'}
                    </p>
                    <span className="text-[11px] text-brand-ink/70 mt-1.5">أو بالسحب والإفلات</span>
                  </div>
                ) : (
                  <div className="w-64 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-brand-ink relative shadow-lg bg-brand-ink">
                    <img src={targetImage} alt="الصورة الأساسية" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setTargetImage(null)}
                      className="absolute top-2.5 right-2.5 bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/30 px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer"
                    >
                      تغيير
                    </button>
                  </div>
                )}
                <input type="file" hidden accept="image/*" ref={fileInputRef} onChange={handleUpload} />

                {errorMsg && (
                  <div className="w-full p-3.5 border-2 border-brand-accent bg-brand-ink text-brand-on-ink rounded-xl text-center text-xs font-bold leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                <div className="w-full">
                  <SpecialNotesField
                    value={specialNotes}
                    onChange={setSpecialNotes}
                    domain={notesDomain}
                    mode="generate"
                    disabled={loading}
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    requireConsent(targetImage, () => {
                      void processGeneration(false);
                    })
                  }
                  disabled={!targetImage || loading}
                  className={`lux-button-solid w-64 flex flex-col items-center justify-center gap-2 py-3.5 ${
                    !targetImage || loading ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {loading ? (
                    <div className="flex flex-col items-center justify-center w-full">
                      <span className="text-xs font-black">
                        {loadingMessage} ({Math.floor(progress)}%)
                      </span>
                      <div className="w-3/4 h-1 bg-brand-on-accent/25 rounded-full mt-2 overflow-hidden">
                        <div
                          className="h-full bg-brand-on-accent transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 py-0.5">
                      <span>توليد المحاكاة الآن</span>
                      <ArrowLeft size={16} />
                    </div>
                  )}
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Result View */
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-8"
        >
          <div className="flex flex-col items-center justify-center w-full max-w-[680px] mx-auto">
            {extractedStyleInfo && !loading && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-[520px] mx-auto p-5 bg-brand-ink text-brand-on-ink border border-brand-ink rounded-2xl mb-6 shadow-md"
              >
                <h4 className="text-xs font-black text-brand-accent-on-dark flex items-center gap-2 mb-2.5">
                  <Sparkles size={14} />
                  <span>التحليل الذكي للإطلالة المطبّقة</span>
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

            <ImageComparisonSlider
              beforeImage={targetImage!}
              afterImage={resultImage}
              previousImage={editHistory.length >= 2 ? editHistory[editHistory.length - 2] : null}
              referenceImage={localStyleImage || styleImage || null}
              editHistory={editHistory}
              onSelectHistoryImage={(img, idx) => {
                setResultImage(img);
                setEditHistory((prev) => prev.slice(0, idx + 1));
              }}
              isLoading={loading}
              disableLiveBlend={serviceId !== 'makeup-transfer' && serviceId !== 'lenses'}
              enableDetailZoom={serviceId === 'nail-art' || serviceId === 'lenses'}
              liveBlendZones={
                serviceId === 'makeup-transfer'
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
              defaultLiveBlendPct={serviceId === 'lenses' ? 85 : 75}
              liveBlendTitleAr={
                serviceId === 'makeup-transfer'
                  ? 'المعايرة المباشرة لكثافة المكياج'
                  : serviceId === 'lenses'
                  ? 'قوة وضوح لون العدسة'
                  : undefined
              }
              liveBlendPresets={
                serviceId === 'lenses'
                  ? [
                      { pct: 65, label: 'طبيعي 65%' },
                      { pct: 85, label: 'واضح 85%' },
                      { pct: 100, label: 'كامل 100%' }
                    ]
                  : undefined
              }
              downloadFileName={`tryon-${serviceId}`}
              bookingContext={{
                serviceType: serviceId,
                serviceTitleAr:
                  serviceId === 'hair-color'
                    ? 'استوديو صبغات وألوان الشعر'
                    : serviceId === 'makeup-transfer'
                    ? 'استوديو المكياج الاحترافي'
                    : serviceId === 'nail-art'
                    ? 'استوديو تصميم الأظافر'
                    : serviceId === 'lenses'
                    ? 'تجربة عدسات العيون'
                    : 'التجربة التجميلية الافتراضية',
                consultationSummary: [
                  `تجربة افتراضية محفوظة (عدد التعديلات: ${Math.max(1, editHistory.length)})`,
                  ...(specialNotes.trim() ? [`ملاحظات خاصة: ${specialNotes.trim()}`] : []),
                  ...(adjustment.trim() ? [`ملاحظة التعديل المختار: ${adjustment.trim()}`] : [])
                ].join('\n')
              }}
            />
          </div>

          {/* Client Refinement Protocol */}
          <div className="w-full max-w-lg bg-brand-elevated border-2 border-brand-ink/25 p-5 rounded-2xl space-y-4 shadow-sm">
            <div className="flex justify-between items-center gap-3">
              <span className="text-xs font-black text-brand-ink">تعديل إضافي دقيق على النتيجة</span>

              <div className="relative group cursor-pointer flex items-center gap-2 text-brand-ink bg-brand-canvas px-3 py-1.5 border border-brand-ink/35 rounded-xl hover:bg-brand-accent hover:text-brand-on-accent transition-colors">
                <Palette size={13} />
                <span className="text-[11px] font-black">اختيار لون محدد</span>
                <input
                  type="color"
                  onChange={(e) => {
                    const val = e.target.value;
                    const injection = `(درجة اللون: ${val})`;
                    setAdjustment((prev) => {
                      const regex = /\(درجة اللون: #[0-9a-fA-F]{6}\)/g;
                      if (regex.test(prev)) {
                        return prev.replace(regex, injection);
                      }
                      return (prev + (prev.trim() === '' ? '' : ' ') + injection).slice(0, 280);
                    });
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  title="اختر درجة لون محددة لإضافتها إلى الملاحظة"
                />
              </div>
            </div>

            <SpecialNotesField
              value={adjustment}
              onChange={setAdjustment}
              domain={notesDomain}
              mode="refine"
              disabled={loading}
            />
            <button
              type="button"
              onClick={() =>
                requireConsent(targetImage, () => {
                  void processGeneration(true);
                })
              }
              disabled={loading || !adjustment.trim()}
              className={`w-full py-3 rounded-xl border-2 border-brand-ink font-black text-xs transition-colors ${
                !loading && adjustment.trim()
                  ? 'bg-brand-accent text-brand-on-accent hover:bg-brand-ink hover:text-brand-on-ink cursor-pointer'
                  : 'bg-brand-ink/10 text-brand-ink/50 opacity-60 cursor-not-allowed'
              }`}
            >
              تطبيق التعديل المخصص بأمان
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {editHistory.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  if (editHistory.length > 1) {
                    const nextHist = editHistory.slice(0, -1);
                    setEditHistory(nextHist);
                    setResultImage(nextHist[nextHist.length - 1]);
                  }
                }}
                disabled={loading}
                className="lux-button disabled:opacity-50 cursor-pointer"
              >
                تراجع للتعديل السابق (#{editHistory.length - 1})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setResultImage(null);
                setEditHistory([]);
              }}
              disabled={loading}
              className="lux-button disabled:opacity-50"
            >
              محاكاة جديدة
            </button>
            <button
              type="button"
              onClick={() => downloadResultImage(resultImage, `tryon-${serviceId}`)}
              disabled={loading || !resultImage}
              className="lux-button-solid flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download size={14} />
              <span>تحميل الصورة</span>
            </button>
          </div>

          {errorMsg && (
            <p className="text-xs font-bold text-brand-accent-text text-center">{errorMsg}</p>
          )}
        </motion.div>
      )}

      {manualCropSource && (
        <CropModal
          imageSrc={manualCropSource}
          onCropCancel={() => setManualCropSource(null)}
          onCropComplete={(croppedImg) => {
            setManualCropSource(null);
            setTargetImage(croppedImg);
            setSmartCropNoticeAr('تم تطبيق القصّ اليدوي للصورة');
          }}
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
