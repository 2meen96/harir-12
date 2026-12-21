import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UploadCloud,
  Wand2,
  RefreshCcw,
  Plus,
  Trash2,
  Syringe,
  Sparkles,
  FileText,
  Calculator,
  User,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Printer,
  Minus,
  Droplets,
  SunMedium,
  Activity,
  Flame,
  Layers,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Download,
  Lock,
  Unlock,
  Cpu,
  Eye,
  Eraser,
  Paintbrush,
  Building2,
  BadgePercent,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  History,
  Calendar,
  Award,
  Crop
} from 'lucide-react';
import ImageComparisonSlider, { type LiveBlendZone } from '../components/ImageComparisonSlider';
import CropModal from '../components/CropModal';
import { smartAutoCropPortrait } from '../utils/smartFaceCrop';
import { useTheme } from '../context/ThemeContext';
import { useImageModel } from '../context/ImageModelContext';
import ImageModelSelector from '../components/ImageModelSelector';
import SimulationDisclaimerBanner, {
  SIMULATION_DISCLAIMER_TITLE_AR,
  SIMULATION_DISCLAIMER_TEXT_AR
} from '../components/SimulationDisclaimerBanner';
import SimulationConsentModal from '../components/SimulationConsentModal';
import { useSimulationConsent } from '../hooks/useSimulationConsent';
import {
  PresetVisualThumbnail,
  PresetZoomModal
} from '../components/PresetVisualMedia';
import ClinicalInjectionMap, {
  type InjectionPoint,
  type ThreadVector
} from '../components/ClinicalInjectionMap';
import { downloadResultImage } from '../utils/downloadImage';
import {
  generateAnatomicalZoneMask,
  compositeRegionLockedImage,
  detectAnatomicalLaserNodes,
  type ManualMaskStroke,
  type SmartLaserNodeMap
} from '../services/masking';
import {
  harmonizeSpecialNote,
  buildGuardedSpecialNotesPromptBlock
} from '../services/ai';
import SpecialNotesField from '../components/SpecialNotesField';

export type TreatmentCategory =
  | 'filler'
  | 'botox'
  | 'pigmentation'
  | 'skinbooster'
  | 'threads'
  | 'lipolysis';

export type ClinicalUnit = 'cc' | 'Units' | 'Vial' | 'Syringe' | 'Threads';

export type StageLevel = 1 | 2 | 3 | 4;

export interface ZoneShapePreset {
  id: string;
  labelAr: string;
  subLabelAr: string;
  promptDescEn: string;
  image3dUrl?: string;
  contourTagAr?: string;
  svgType?:
    | 'russian'
    | 'classic'
    | 'heart'
    | 'barbie'
    | 'contour'
    | 'keyhole'
    | 'hollywood'
    | 'inverted'
    | 'male_hydration'
    | 'male_symmetry';
}

export const STAGE_CONFIG: Record<
  StageLevel,
  {
    stage: StageLevel;
    labelAr: string;
    shortAr: string;
    pct: number;
    descAr: string;
    promptScaleEn: string;
    dilationOffset: number;
  }
> = {
  1: {
    stage: 1,
    labelAr: 'المرحلة 1 — لمسة ناعمة (25%)',
    shortAr: 'المرحلة 1',
    pct: 25,
    descAr: 'امتلاء أو شد خفيف جداً وطبيعي مع ترطيب ناعم',
    promptScaleEn:
      'STAGE 1 / 4 (25% SUBTLE MICRO-ENHANCEMENT): Apply a delicate, conservative 25% anatomical enhancement—soft hydration and gentle contour refinement while keeping volume subtle.',
    dilationOffset: -0.06
  },
  2: {
    stage: 2,
    labelAr: 'المرحلة 2 — طبيعي متناسق (50%)',
    shortAr: 'المرحلة 2',
    pct: 50,
    descAr: 'امتلاء وتحديد متوازن يمنح تناسقاً مثالياً للملامح',
    promptScaleEn:
      'STAGE 2 / 4 (50% BALANCED NATURAL FULLNESS): Apply a clear, harmonious 50% clinical volume/lift enhancement with balanced anatomical proportions.',
    dilationOffset: 0.03
  },
  3: {
    stage: 3,
    labelAr: 'المرحلة 3 — بارز ومحدد (75%)',
    shortAr: 'المرحلة 3',
    pct: 75,
    descAr: 'بروز واضح ورسمة محددة الحواف بامتلاء غني وجذاب',
    promptScaleEn:
      'STAGE 3 / 4 (75% PRONOUNCED SCULPTED DEFINITION): Apply a strong, pronounced 75% volumetric fullness and crisp anatomical contour projection clearly sharper than Stage 2.',
    dilationOffset: 0.14
  },
  4: {
    stage: 4,
    labelAr: 'المرحلة 4 — أقصى امتلاء ونحت (100%)',
    shortAr: 'المرحلة 4',
    pct: 100,
    descAr: 'أعلى درجة امتلاء وبروز ونحت هيكلي فائق الوضوح',
    promptScaleEn:
      'STAGE 4 / 4 (125% HIGH-IMPACT FULL-CAPACITY SCULPT & PLUMP): Apply bold 125% unmistakable clinical fullness, high-definition structural projection, complete wrinkle erasure, and razor-sharp contour definition—clearly more transformative than timid natural retouching while remaining 100% photorealistic with authentic skin pores.',
    dilationOffset: 0.28
  }
};

export const FEMALE_LIP_SHAPE_PRESETS: ZoneShapePreset[] = [
  {
    id: 'russian',
    labelAr: 'الرسمة الروسية المرفوعة (Russian Lip)',
    subLabelAr: 'رفع عمودي مسطح الحواف مع قلب محدد بالوسط بدون بروز للأمام',
    promptDescEn:
      'RUSSIAN LIP TECHNIQUE: Vertically lift and evert the upper and lower vermilion border into a flat-profile, tall heart-shaped center with a crisp lifted Cupid’s bow and zero forward duck-lip projection.',
    image3dUrl: '/src/assets/images/lip_3d_russian_1796224929744.jpg',
    contourTagAr: 'رفع عمودي + تحديد الحواف 3D',
    svgType: 'russian'
  },
  {
    id: 'classic',
    labelAr: 'الرسمة الكلاسيكية الطبيعية (Classic Natural)',
    subLabelAr: 'امتلاء متناسق بنسبة ذهبية 1:1.6 يحافظ على شكل الشفة الأصلي',
    promptDescEn:
      'CLASSIC NATURAL GOLDEN-RATIO LIP: Enhance upper and lower lip pillowy fullness harmoniously in a 1:1.6 golden ratio while preserving the patient’s natural lip shape.',
    image3dUrl: '/src/assets/images/lip_3d_classic_1796224930978.jpg',
    contourTagAr: 'نسبة ذهبية طبيعية 1:1.6',
    svgType: 'classic'
  },
  {
    id: 'heart',
    labelAr: 'شفة القلب / قوس كيوبيد (Heart Cupid’s Bow)',
    subLabelAr: 'إبراز قمتي قوس كيوبيد بشكل حرف M مع امتلاء مركزي جذاب',
    promptDescEn:
      'HEART-SHAPED CUPID’S BOW LIP: Sculpt two pronounced M-shaped Cupid’s bow peaks on the upper lip with a plump central tubercle and tapered lateral corners.',
    image3dUrl: '/src/assets/images/lip_3d_heart_1796224933820.jpg',
    contourTagAr: 'تحديد قمتي كيوبيد حرف M',
    svgType: 'heart'
  },
  {
    id: 'barbie',
    labelAr: 'رسمة باربي / الدمية (Barbie Doll Lip)',
    subLabelAr: 'امتلاء سفلي مخملي مزدوج مع رفع مركزي ناعم للشفة العليا',
    promptDescEn:
      'BARBIE DOLL PLUMP LIP: Create lush, extra-plump dual lower-lip cushions paired with a lifted, full central upper lip and smooth glossy-looking hydration.',
    image3dUrl: '/src/assets/images/lip_3d_barbie_1796224934239.jpg',
    contourTagAr: 'فصين سفليين + رفع مركزي',
    svgType: 'barbie'
  },
  {
    id: 'contour',
    labelAr: 'كونتور تحديد الإطار (Contour Border Lip)',
    subLabelAr: 'رسم حواف الشفة بدقة عالية مع رفع زوايا الفم الجانبية',
    promptDescEn:
      'RAZOR-SHARP VERMILION CONTOUR LIP: Sharply define the outer white-roll vermilion border and philtrum columns while lifting the lateral mouth corners.',
    image3dUrl: '/src/assets/images/lip_3d_russian_1796224929744.jpg',
    contourTagAr: 'تحديد الإطار الخارجي وزوايا الفم',
    svgType: 'contour'
  },
  {
    id: 'keyhole',
    labelAr: 'رسمة الامتلاء المزدوج (Keyhole Pout)',
    subLabelAr: 'فصين ممتلئين في الشفة السفلى مع فتحة مركزية ناعمة بالوسط',
    promptDescEn:
      'KEYHOLE POUT LIP: Sculpt symmetrical plush left and right lower-lip pillows separated by a delicate central vertical cleft and a subtle central keyhole gap.',
    image3dUrl: '/src/assets/images/lip_3d_keyhole_1796224935532.jpg',
    contourTagAr: 'فتحة Keyhole المركزية',
    svgType: 'keyhole'
  },
  {
    id: 'hollywood',
    labelAr: 'الرسمة الهوليوودية العريضة (Hollywood Full)',
    subLabelAr: 'توزيع الامتلاء على كامل عرض الابتسامة والأطراف الجانبية',
    promptDescEn:
      'HOLLYWOOD WIDE GLAMOUR LIP: Expand volume evenly from center to the lateral outer lip segments for a wider, balanced red-carpet smile fullness.',
    image3dUrl: '/src/assets/images/lip_3d_hollywood_1796224936154.jpg',
    contourTagAr: 'امتلاء عريض لكامل الابتسامة',
    svgType: 'hollywood'
  },
  {
    id: 'inverted',
    labelAr: 'الرسمة المقلوبة (Top-Heavy Inverted)',
    subLabelAr: 'تركيز الامتلاء والقلب في الشفة العليا بنسبة موازية للسفلى',
    promptDescEn:
      'TOP-HEAVY INVERTED LIP: Emphasize prominent upper-lip projection and vertical height (1:1 to 1.1:1 upper-to-lower ratio) with sleek lower-lip support.',
    image3dUrl: '/src/assets/images/lip_3d_heart_1796224933820.jpg',
    contourTagAr: 'قلب وامتلاء علوي مضاعف 1:1',
    svgType: 'inverted'
  }
];

export const MALE_LIP_SHAPE_PRESETS: ZoneShapePreset[] = [
  {
    id: 'male_hydration',
    labelAr: 'ترطيب وتوريد طبيعي غير ملحوظ (Invisible Hydration)',
    subLabelAr: 'إزالة التشققات والجفاف بمظهر رجالي مطفي بدون أي نفخ أنثوي',
    promptDescEn:
      'INVISIBLE MALE LIP HYDRATION: Smooth dry chapped vertical lip lines into healthy, matte masculine lips with zero feminine plumping and zero gloss.',
    image3dUrl: '/src/assets/images/lip_3d_classic_1796224930978.jpg',
    contourTagAr: 'ترطيب علاجي مطفي طبيعي',
    svgType: 'male_hydration'
  },
  {
    id: 'male_symmetry',
    labelAr: 'توازن الشفة الرجالية الهيكلي (Masculine Symmetry)',
    subLabelAr: 'موازنة خفيفة لعرض الشفة المتناظر مع الحفاظ التام على الطابع الرجالي',
    promptDescEn:
      'MASCULINE STRUCTURAL LIP SYMMETRY: Restore subtle horizontal masculine lip balance and smooth texture while keeping flat borders and 100% matte masculine anatomy.',
    image3dUrl: '/src/assets/images/lip_3d_hollywood_1796224936154.jpg',
    contourTagAr: 'موازنة تناظر الشفة الرجالية',
    svgType: 'male_symmetry'
  }
];

export function getShapePresetsForZone(
  zoneId: string | undefined,
  gender: 'female' | 'male',
  category: TreatmentCategory
): ZoneShapePreset[] {
  if (zoneId === 'lips') {
    return gender === 'male' ? MALE_LIP_SHAPE_PRESETS : FEMALE_LIP_SHAPE_PRESETS;
  }

  if (gender === 'male') {
    switch (zoneId) {
      case 'jawline':
        return [
          {
            id: 'male_texas_90',
            labelAr: 'تكساس الرجالي الحاد 90° (Texas Angular 90°)',
            subLabelAr: 'تعريض زاوية الفك للخارج بزاوية 90 درجة حادة وخط فك مستقيم',
            promptDescEn:
              'AGGRESSIVE MASCULINE TEXAS 90-DEGREE JAWLINE: Boldly flare left and right posterior gonial jaw angles outward by 22–30% into a sharp, chiseled 90-degree square mandibular corner, carve a razor-straight bony jawline ridge with crisp specular highlight from ear to chin, hollow out the sub-cheek contour, and cut a deep dark submandibular shadow separating the jawbone sharply from the neck.'
          },
          {
            id: 'male_spartan_chisel',
            labelAr: 'النحت الهيكلي المحفور (Spartan Chiseled Jaw)',
            subLabelAr: 'إبراز عظم الفك مع نحت ظل عميق تحت الوجنة لمظهر رياضي',
            promptDescEn:
              'ULTRA-CHISELED SPARTAN JAWLINE: Carve a dramatic, deep hollow sub-cheek contour shadow directly above a prominent, razor-sharp flared bony mandibular ledge with intense 3D light-and-shadow contrast.'
          },
          {
            id: 'male_natural_jaw',
            labelAr: 'تحديد الفك الرجالي المتناسق (Executive Jawline)',
            subLabelAr: 'شد وتحديد خط الفك السفلي بانتقال طبيعي متزن بدون مبالغة',
            promptDescEn:
              'SHARP EXECUTIVE MASCULINE JAWLINE: Clearly widen the lower mandibular corners and carve a crisp, straight, taut jawline edge with strong submandibular shadow separation.'
          }
        ];
      case 'chin':
        return [
          {
            id: 'male_square_chin',
            labelAr: 'الذقن المربع العريض (Broad Square Menton)',
            subLabelAr: 'تعريض قاعدة الذقن الأمامية لتساوي عرض قاعدة الأنف بطابع رجولي قوي',
            promptDescEn:
              'BROAD SQUARE MASCULINE CHIN: Widen the anterior bony chin pad horizontally into a strong, square masculine menton.'
          },
          {
            id: 'male_athletic_projection',
            labelAr: 'بروز البروفايل الهيكلي (Athletic Anterior Projection)',
            subLabelAr: 'تقديم الذقن للأمام لموازنة خط البروفايل الجانبي مع الفك',
            promptDescEn:
              'ATHLETIC CHIN PROJECTION: Project the bony menton forward for a strong, balanced masculine lower-third profile.'
          },
          {
            id: 'male_cleft_sculpt',
            labelAr: 'نحت الذقن المحدد المركزي (Defined Masculine Contour)',
            subLabelAr: 'تحديد زوايا الذقن الأمامية مع إبراز الهيكل العظمي السفلي',
            promptDescEn:
              'DEFINED BILATERAL MASCULINE CHIN: Highlight bilateral anterior chin tubercles for a chiseled masculine lower jaw.'
          }
        ];
      case 'cheeks':
        return [
          {
            id: 'male_lateral_zygoma',
            labelAr: 'بروز القوس الوجني الجانبي (High Lateral Zygoma)',
            subLabelAr: 'دعم عظمي جانبي عالٍ بدون أي تكوير في تفاحة الخد الأمامية',
            promptDescEn:
              'HIGH LATERAL ZYGOMATIC ARCH: Project outer lateral cheekbone arches strictly along the bone with zero front apple-cheek rounding.'
          },
          {
            id: 'male_hollow_sculpt',
            labelAr: 'نحت الوجنة الهيكلي (Model Sub-Malar Sculpt)',
            subLabelAr: 'رفع القوس العظمي العلوي لإبراز ظل الخد السفلي الرجالي',
            promptDescEn:
              'MASCULINE SUB-MALAR SCULPT: Accentuate the upper zygomatic ridge to create a sleek, chiseled masculine midface shadow.'
          }
        ];
      default:
        break;
    }
  }

  switch (zoneId) {
    case 'jawline':
      return [
        {
          id: 'nefertiti_sharp',
          labelAr: 'رسمة نفرتيتي المحددة (Sharp Nefertiti Contour)',
          subLabelAr: 'خط فك مرسوم بدقة من الأذن للذقن يفصل الوجه عن الرقبة',
          promptDescEn:
            'RAZOR-SHARP NEFERTITI JAWLINE: Eliminate ALL lower-jaw softness and jowl heaviness, carving an unmistakably taut, razor-sharp continuous mandibular bone ridge from below the ears to the chin with a crisp highlight on the jawbone and a deep clean shadow separating the jaw cleanly from the neck.'
        },
        {
          id: 'fem_texas',
          labelAr: 'تكساس الأنثوي المحدد بقوة (Sharp Texas Jaw)',
          subLabelAr: 'إبراز حاد وواضح لزاوية الفك الخلفية مع شد مستقيم لخط الفك',
          promptDescEn:
            'SHARP SCULPTED FEMININE TEXAS JAWLINE: Boldly project and flare the left and right posterior mandibular gonial angles outward by 14–20% into crisp, high-fashion angular jaw corners below the ears, pull the lower jaw edge into a razor-straight chiseled diagonal line toward the chin, slim the lower sub-malar cheeks for contrast, and carve a strong, unmistakable dark submandibular shadow separating the sharp jawbone cleanly from the neck.'
        },
        {
          id: 'v_line_slim',
          labelAr: 'رسمة الـ V-Line الناعمة (Slender V-Line)',
          subLabelAr: 'تحديد انسيابي ينحف الثلث السفلي للوجه باتجاه الذقن',
          promptDescEn:
            'SCULPTED SLENDER V-LINE JAW CONTOUR: Visibly taper and tighten the lower jawline sharply toward a sleek sculpted chin with zero jowl fullness and a crisp high-contrast jawline border.'
        }
      ];
    case 'chin':
      return [
        {
          id: 'v_shape_chin',
          labelAr: 'رسمة الذقن الـ V-Shape (Feminine V-Taper)',
          subLabelAr: 'تحديد واستطالة ناعمة لقمة الذقن تمنح الوجه انسيابية أنثوية',
          promptDescEn:
            'FEMININE V-SHAPE CHIN: Gently taper and project the central chin apex into an elegant, harmonious V-contour.'
        },
        {
          id: 'heart_chin',
          labelAr: 'رسمة الوجه القلبي (Soft Heart Chin)',
          subLabelAr: 'امتلاء مركزي ناعم ومتناسق يدعم استدارة قمة الذقن',
          promptDescEn:
            'SOFT HEART-SHAPED CHIN: Create a smooth, rounded central chin cushion that completes a heart-shaped facial proportion.'
        },
        {
          id: 'e_line_profile',
          labelAr: 'موازنة البروفايل الجانبي (E-Line Profile Balance)',
          subLabelAr: 'إبراز الذقن للأمام لموازنة بروز الشفاه والأنف',
          promptDescEn:
            'E-LINE PROFILE CHIN PROJECTION: Project the chin forward to align harmoniously with the aesthetic Ricketts E-line.'
        }
      ];
    case 'cheeks':
      return [
        {
          id: 'top_model_zygoma',
          labelAr: 'رسمة كونتور العارضات (Top-Model High Contour)',
          subLabelAr: 'رفع القوس الوجني العلوي وإبراز إضاءة الخد الجانبية (CK1-CK2)',
          promptDescEn:
            'TOP-MODEL HIGH ZYGOMATIC CONTOUR: Lift and project the high outer cheekbone arch for a sculpted model cheekbone highlight.'
        },
        {
          id: 'apple_cheek',
          labelAr: 'امتلاء تفاحة الخد الناعم (Soft Apple Cheek)',
          subLabelAr: 'امتلاء شبابي في منتصف الوجنة يرفع الوجه ويزيل الذبول',
          promptDescEn:
            'YOUTHFUL APPLE-CHEEK FULLNESS: Restore soft, lifted medial-and-lateral cheek volume for a fresh, rejuvenated midface.'
        },
        {
          id: 'vector_lift_cheek',
          labelAr: 'شد منتصف الوجه الهيكلي (Midface Vector Lift)',
          subLabelAr: 'دعم نقاط الرفع العميقة لشد الخد وتخفيف طية الابتسامة',
          promptDescEn:
            'STRUCTURAL MIDFACE VECTOR LIFT: Deep supraperiosteal cheekbone support lifting sagging midface tissues upward and outward.'
        }
      ];
    case 'tear_trough':
      return [
        {
          id: 'flat_rested',
          labelAr: 'تعبئة التجويف الدمعي بالكامل (Smooth Rested Under-Eye)',
          subLabelAr: 'إخفاء الخفسة والظل الغائر تحت العين لانتقال أملس مع الخد',
          promptDescEn:
            'SMOOTH TEAR-TROUGH FILL: Completely fill the sunken under-eye hollow so the lower eyelid transitions seamlessly into the upper cheek.'
        },
        {
          id: 'bag_camouflage',
          labelAr: 'تمويه الانتفاخ والهالات الغائرة (Lid-Cheek Blending)',
          subLabelAr: 'موازنة فرق المستوى تحت الجفن السفلي وإزالة مظهر الإرهاق',
          promptDescEn:
            'LID-CHEEK JUNCTION BLENDING: Camouflage lower-eyelid bags and dark tear-trough grooves for a bright, well-rested orbital contour.'
        }
      ];
    case 'nose':
      return [
        {
          id: 'straight_bridge',
          labelAr: 'استقامة جسر الأنف (Straight Dorsal Bridge)',
          subLabelAr: 'تمويه تحدب عظمة الأنف لجعل الجسر مستقيماً ومتناسقاً',
          promptDescEn:
            'STRAIGHT DORSAL NASAL BRIDGE: Fill above and below any dorsal hump to create a perfectly straight, refined nasal bridge profile.'
        },
        {
          id: 'pixie_tip_lift',
          labelAr: 'رفع أرنبة الأنف واستقامة الجسر (Tip Lift & Straightening)',
          subLabelAr: 'رفع بسيط وجذاب لأرنبة الأنف مع تحديد خط الوسط',
          promptDescEn:
            'LIQUID RHINOPLASTY TIP LIFT & STRAIGHT BRIDGE: Straighten the nasal dorsum and subtly rotate/lift the nasal tip for a refined profile.'
        }
      ];
    case 'nasolabial':
      return [
        {
          id: 'pyriform_lift',
          labelAr: 'رفع قاعدة الابتسامة العميقة (Pyriform Fossa Support)',
          subLabelAr: 'دعم الحفرة الكمثرية بجانب الأنف لفتح طية الابتسامة طبيعياً',
          promptDescEn:
            'PYRIFORM FOSSA & NASOLABIAL LIFT: Elevate the deep nasal-base depression and soften the nasolabial crease without stiffness.'
        },
        {
          id: 'full_fold_smooth',
          labelAr: 'تمليس خطوط الابتسامة وحول الفم (Full Crease Smoothing)',
          subLabelAr: 'تعبئة وتنعيم كامل امتداد خط الابتسامة من الأنف لزاوية الفم',
          promptDescEn:
            'COMPLETE NASOLABIAL FOLD SMOOTHING: Fill and smooth the entire length of the nasolabial smile folds for a smooth perioral transition.'
        }
      ];
    case 'double_chin_lipo':
    case 'jowl_lipo':
      return [
        {
          id: 'razor_neck_angle',
          labelAr: 'نحت الزاوية الحادة للذقن والرقبة (90° Cervicomental Sculpt)',
          subLabelAr: 'إذابة دهون اللغلوغ بالكامل وإبراز ظل الفك السفلي الحاد',
          promptDescEn:
            'SHARP CERVICOMENTAL NECK SCULPT: Dissolve submental double-chin fat pad and carve a crisp, tight shadow under the jawline.'
        },
        {
          id: 'slim_lower_contour',
          labelAr: 'تنحيف أسفل الوجه واللغلوغ (Lower-Face & Submental Slimming)',
          subLabelAr: 'تخفيف امتلاء اللغلوغ وأسفل الخدين لملامح أنحف وأكثر تحديداً',
          promptDescEn:
            'SUBMENTAL & JOWL FAT REDUCTION: Visibly slim heavy submental and lower-jowl fat pockets for a tight, contoured lower face.'
        }
      ];
    default:
      break;
  }

  if (category === 'botox') {
    return [
      {
        id: 'botox_natural_dynamic',
        labelAr: 'تمليس التجاعيد مع تعابير حيوية (Baby Botox Natural)',
        subLabelAr: 'إخفاء الخطوط المزعجة مع الحفاظ على حركة الوجه الطبيعية',
        promptDescEn:
          'NATURAL BABY-BOTOX SMOOTHING: Smooth dynamic lines and creases while keeping natural, relaxed facial expression.'
      },
      {
        id: 'botox_flawless_glass',
        labelAr: 'إخفاء كامل ومشدود للتجاعيد (Flawless Smooth Lift)',
        subLabelAr: 'بشرة ملساء مشدودة خالية تماماً من خطوط التعبير والتقطيب',
        promptDescEn:
          'COMPLETE BOTULINUM WRINKLE ERASING: Completely erase creases and frown/forehead lines for a smooth, tight skin surface.'
      }
    ];
  }

  if (category === 'threads') {
    return [
      {
        id: 'threads_v_vector',
        labelAr: 'سحب ورفع باتجاه الأعلى والخارج (High V-Vector Lift)',
        subLabelAr: 'شد الأنسجة المترهلة للأعلى لإبراز الكنتور المشدود',
        promptDescEn:
          'HIGH V-VECTOR THREAD SUSPENSION: Mechanically lift sagging tissues upward and laterally along the SMAS vector.'
      },
      {
        id: 'threads_sharp_contour',
        labelAr: 'شد وتحديد الحواف السفلية (Crisp Contour Tightening)',
        subLabelAr: 'إزالة الترهل وتحديد خط الفك والوجنة بوضوح عالٍ',
        promptDescEn:
          'CRISP THREAD CONTOUR TIGHTENING: Tighten skin laxity and sharpen facial borders along the thread vectors.'
      }
    ];
  }

  return [
    {
      id: 'skin_glass_radiance',
      labelAr: 'نضارة البشرة الزجاجية المشدودة (Glass-Skin Bio-Glow)',
      subLabelAr: 'شد مائي فوري وتقليص المسام وتوحيد لون البشرة',
      promptDescEn:
        'GLASS-SKIN BIO-REMODELING & RADIANCE: Refine pores, clear hyperpigmentation, and tighten dermal texture with luminous clarity.'
    },
    {
      id: 'skin_deep_repair',
      labelAr: 'ترميم المسام وتصفية التصبغات (Deep Pore & Tone Repair)',
      subLabelAr: 'تصفية الهالات والكلف وتنعيم ملمس الجلد والندبات',
      promptDescEn:
        'DEEP PORE & PIGMENTATION CLEARANCE: Erase dark spots, under-eye circles, and skin roughness for an even, smooth complexion.'
    }
  ];
}

export function LipShapeSvgIcon({
  type,
  active,
  image3dUrl,
  contourTagAr,
  stage = 2
}: {
  type?: ZoneShapePreset['svgType'];
  active: boolean;
  image3dUrl?: string;
  contourTagAr?: string;
  stage?: StageLevel;
}) {
  // Subtle stage-responsive visual scale (Stage 1 = 0.96, Stage 2 = 1.0, Stage 3 = 1.04, Stage 4 = 1.08)
  const stageScale =
    stage === 1 ? 'scale-[0.97]' : stage === 3 ? 'scale-[1.03]' : stage === 4 ? 'scale-[1.06]' : 'scale-100';

  // Custom 3D image transform per lip style so each preset looks visually distinct and anatomically accurate
  const imageTransformClass =
    type === 'inverted'
      ? 'scale-y-110 -translate-y-1'
      : type === 'contour'
      ? 'contrast-125 saturate-110'
      : type === 'hollywood'
      ? 'scale-x-105'
      : '';

  return (
    <div
      className={`relative w-16 h-11 rounded-lg overflow-hidden bg-brand-ink border shrink-0 transition-all ${
        active ? 'border-brand-ink shadow-sm' : 'border-brand-ink/40'
      }`}
    >
      {/* 1. Resilient 3D Volumetric Multi-Layer SVG Lip Base (Always present behind image per Zero-Broken-Image Policy) */}
      <svg
        viewBox="0 0 240 130"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`lip3dBg-${type || 'def'}`} cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="var(--theme-ink)" stopOpacity="0.88" />
            <stop offset="100%" stopColor="var(--theme-ink)" />
          </radialGradient>
          <linearGradient id={`lip3dUpper-${type || 'def'}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--theme-on-ink)" />
            <stop offset="55%" stopColor="var(--theme-on-ink)" stopOpacity="0.72" />
            <stop offset="100%" stopColor="var(--theme-ink)" stopOpacity="0.92" />
          </linearGradient>
          <radialGradient id={`lip3dLower-${type || 'def'}`} cx="50%" cy="38%" r="55%">
            <stop offset="0%" stopColor="var(--theme-on-ink)" />
            <stop offset="45%" stopColor="var(--theme-on-ink)" stopOpacity="0.78" />
            <stop offset="100%" stopColor="var(--theme-ink)" />
          </radialGradient>
        </defs>
        <rect width="240" height="130" fill={`url(#lip3dBg-${type || 'def'})`} />
        {/* Volumetric 3D Lip Pillow Fallback */}
        <path
          d="M 28 66 C 55 42, 86 24, 106 38 L 120 48 L 134 38 C 154 24, 185 42, 212 66 Q 120 73 28 66 Z"
          fill={`url(#lip3dUpper-${type || 'def'})`}
        />
        <path
          d="M 28 66 Q 120 73 212 66 C 188 104, 152 114, 120 112 C 88 114, 52 104, 28 66 Z"
          fill={`url(#lip3dLower-${type || 'def'})`}
        />
      </svg>

      {/* 2. High-Resolution 3D Realistic Lip Studio Render */}
      {image3dUrl && (
        <img
          src={image3dUrl}
          alt={contourTagAr || '3D Lip Shape Render'}
          referrerPolicy="no-referrer"
          className={`relative z-10 w-full h-full object-cover transition-transform duration-300 ${stageScale} ${imageTransformClass}`}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}

      {/* 3. Measured Contrast Vignette Scrim + Precision 3D Anatomical Contour & Vector Overlay */}
      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-brand-ink/85 via-transparent to-brand-ink/45" />

      <svg
        viewBox="0 0 240 130"
        className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <filter id={`contourGlow-${type || 'def'}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {type === 'russian' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Crisp Russian Lip Vertical Lift Vectors & Flat Heart Cupid's Bow Outline */}
            <path
              d="M 42 64 C 66 42, 92 24, 108 36 L 120 45 L 132 36 C 148 24, 174 42, 198 64"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M 52 74 C 76 102, 100 108, 120 108 C 140 108, 164 102, 188 74"
              fill="none"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
            {/* Vertical Eversion Lift Arrows */}
            <path d="M 105 46 L 105 23 M 101 27 L 105 22 L 109 27" stroke="var(--theme-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M 135 46 L 135 23 M 131 27 L 135 22 L 139 27" stroke="var(--theme-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M 120 52 L 120 31 M 116 35 L 120 30 L 124 35" stroke="var(--theme-on-ink)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>
        )}

        {type === 'classic' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Golden Ratio 1 : 1.6 Harmonic Contour Lines */}
            <path
              d="M 40 65 C 68 45, 92 33, 108 41 L 120 47 L 132 41 C 148 33, 172 45, 200 65"
              fill="none"
              stroke="var(--theme-on-ink)"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
            <path
              d="M 46 72 C 74 102, 98 108, 120 108 C 142 108, 166 102, 194 72"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.2"
            />
            <text x="120" y="30" textAnchor="middle" fill="var(--theme-on-ink)" fontSize="9.5" fontWeight="800">
              1.0
            </text>
            <text x="120" y="96" textAnchor="middle" fill="var(--theme-accent)" fontSize="10.5" fontWeight="900">
              1.618
            </text>
          </g>
        )}

        {type === 'heart' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Pronounced M-Shaped Cupid's Bow Peaks & Heart Outline */}
            <path
              d="M 48 64 C 72 42, 94 20, 108 34 L 120 49 L 132 34 C 146 20, 168 42, 192 64"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="106" cy="31" r="3.5" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            <circle cx="134" cy="31" r="3.5" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            <circle cx="120" cy="48" r="3" fill="var(--theme-on-ink)" />
          </g>
        )}

        {type === 'barbie' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Barbie Doll Dual Lower-Lip Cushions & Central Split */}
            <path
              d="M 44 63 C 68 40, 94 28, 109 38 L 120 45 L 131 38 C 146 28, 172 40, 196 63"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.2"
            />
            <line
              x1="120"
              y1="68"
              x2="120"
              y2="110"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <ellipse cx="92" cy="88" rx="22" ry="12" fill="none" stroke="var(--theme-on-ink)" strokeWidth="1.6" strokeDasharray="3 3" />
            <ellipse cx="148" cy="88" rx="22" ry="12" fill="none" stroke="var(--theme-on-ink)" strokeWidth="1.6" strokeDasharray="3 3" />
          </g>
        )}

        {type === 'contour' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Razor-Sharp Double White-Roll Vermilion Border & Corner Lift */}
            <path
              d="M 34 65 C 62 39, 90 25, 108 37 L 120 46 L 132 37 C 150 25, 178 39, 206 65 C 180 103, 148 111, 120 111 C 92 111, 60 103, 34 65 Z"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="3"
            />
            <path
              d="M 40 65 C 66 43, 92 30, 108 41 L 120 49 L 132 41 C 148 30, 174 43, 200 65 C 176 98, 146 106, 120 106 C 94 106, 64 98, 40 65 Z"
              fill="none"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.5"
              strokeDasharray="4 2"
            />
            {/* Corner Lift Markers */}
            <path d="M 32 62 L 24 52 M 23 58 L 24 52 L 30 53" stroke="var(--theme-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M 208 62 L 216 52 M 210 53 L 216 52 L 217 58" stroke="var(--theme-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        )}

        {type === 'keyhole' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Keyhole Central Teardrop Gap Outline */}
            <ellipse
              cx="120"
              cy="67"
              rx="8"
              ry="13"
              fill="var(--theme-ink)" fillOpacity="0.55"
              stroke="var(--theme-accent)"
              strokeWidth="2.6"
            />
            <path
              d="M 44 65 C 70 40, 94 28, 108 38 L 120 46 L 132 38 C 146 28, 170 40, 196 65"
              fill="none"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.8"
            />
          </g>
        )}

        {type === 'hollywood' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Wide Lateral Smile Fullness Vectors */}
            <path
              d="M 24 65 C 54 40, 88 30, 108 40 L 120 46 L 132 40 C 152 30, 186 40, 216 65 C 188 102, 154 109, 120 109 C 86 109, 52 102, 24 65 Z"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.4"
            />
            {/* Outward Width Expansion Arrows */}
            <path d="M 55 66 L 26 66 M 32 61 L 25 66 L 32 71" stroke="var(--theme-on-ink)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M 185 66 L 214 66 M 208 61 L 215 66 L 208 71" stroke="var(--theme-on-ink)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}

        {type === 'inverted' && (
          <g filter={`url(#contourGlow-${type || 'def'})`}>
            {/* Top-Heavy Upper Lip 1:1 Dominance Highlight */}
            <path
              d="M 38 66 C 62 30, 90 16, 108 30 L 120 41 L 132 30 C 150 16, 178 30, 202 66 Z"
              fill="var(--theme-accent)" fillOpacity="0.18"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
            />
            <text x="120" y="55" textAnchor="middle" fill="var(--theme-on-ink)" fontSize="9.5" fontWeight="900">
              UPPER 1 : 1
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function ZonePresetVisualIcon({
  presetId,
  zoneId,
  category,
  active
}: {
  presetId: string;
  zoneId?: string;
  category: TreatmentCategory;
  active: boolean;
}) {
  return (
    <div
      className={`relative w-16 h-11 rounded-lg overflow-hidden bg-brand-ink border shrink-0 transition-all ${
        active ? 'border-brand-ink shadow-sm' : 'border-brand-ink/40'
      }`}
    >
      <svg
        viewBox="0 0 120 82"
        className="w-full h-full block pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`zBg-${presetId}`} cx="50%" cy="50%" r="72%">
            <stop offset="0%" stopColor="var(--theme-ink)" stopOpacity="0.88" />
            <stop offset="100%" stopColor="var(--theme-ink)" />
          </radialGradient>
          <linearGradient id={`zSkin-${presetId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--theme-on-ink)" stopOpacity="0.42" />
            <stop offset="60%" stopColor="var(--theme-on-ink)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--theme-ink)" stopOpacity="0.6" />
          </linearGradient>
          <filter id={`zGlow-${presetId}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Deep Eggplant 3D Studio Backdrop */}
        <rect width="120" height="82" fill={`url(#zBg-${presetId})`} />

        {/* 1. CHEEKS PRESETS */}
        {(presetId === 'top_model_zygoma' || presetId === 'male_lateral_zygoma') && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* 3D Midface Silhouette */}
            <path
              d="M 24 14 C 20 36, 26 58, 46 72 L 74 72 C 94 58, 100 36, 96 14 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* High Lateral Zygomatic Arch CK1-CK2 Contour */}
            <path
              d="M 23 36 Q 36 28 49 41"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M 97 36 Q 84 28 71 41"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="31" cy="33" r="2.3" fill="var(--theme-on-ink)" />
            <circle cx="89" cy="33" r="2.3" fill="var(--theme-on-ink)" />
            {/* Upward Lateral Lift Vectors */}
            <path d="M 34 45 L 25 26 M 23 31 L 25 25 L 30 28" stroke="var(--theme-on-ink)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <path d="M 86 45 L 95 26 M 90 28 L 95 25 L 97 31" stroke="var(--theme-on-ink)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
        )}

        {presetId === 'apple_cheek' && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* 3D Midface Silhouette */}
            <path
              d="M 24 14 C 20 36, 26 58, 46 72 L 74 72 C 94 58, 100 36, 96 14 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* Soft Rounded Apple-Cheek Pillows */}
            <ellipse
              cx="42"
              cy="42"
              rx="12"
              ry="9"
              fill="var(--theme-accent)" fillOpacity="0.28"
              stroke="var(--theme-accent)"
              strokeWidth="2.2"
            />
            <ellipse
              cx="78"
              cy="42"
              rx="12"
              ry="9"
              fill="var(--theme-accent)" fillOpacity="0.28"
              stroke="var(--theme-accent)"
              strokeWidth="2.2"
            />
            <path d="M 38 39 Q 42 35 46 39" stroke="var(--theme-on-ink)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <path d="M 74 39 Q 78 35 82 39" stroke="var(--theme-on-ink)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
        )}

        {(presetId === 'vector_lift_cheek' || presetId === 'male_hollow_sculpt') && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* 3D Midface Silhouette */}
            <path
              d="M 24 14 C 20 36, 26 58, 46 72 L 74 72 C 94 58, 100 36, 96 14 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* Multi-Vector Deep Midface Lifting Arrows */}
            <path d="M 46 56 L 28 30 M 27 36 L 28 30 L 34 32" stroke="var(--theme-accent)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M 50 48 L 35 24 M 34 30 L 35 24 L 41 26" stroke="var(--theme-on-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M 74 56 L 92 30 M 86 32 L 92 30 L 93 36" stroke="var(--theme-accent)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M 70 48 L 85 24 M 79 26 L 85 24 L 86 30" stroke="var(--theme-on-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            {/* Sub-malar contour line */}
            <path d="M 28 48 Q 40 52 48 62 M 92 48 Q 80 52 72 62" stroke="var(--theme-on-ink)" strokeWidth="1.3" strokeDasharray="3 2" fill="none" />
          </g>
        )}

        {/* 2. JAWLINE PRESETS */}
        {(presetId === 'nefertiti_sharp' || presetId === 'male_natural_jaw') && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Lower Face & Neck Silhouette */}
            <path
              d="M 26 16 L 26 42 L 60 66 L 94 42 L 94 16 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.4"
              strokeWidth="1.1"
            />
            {/* Continuous Razor-Sharp Nefertiti Mandibular Border */}
            <path
              d="M 24 41 L 60 67 L 96 41"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 30 47 L 60 71 L 90 47"
              fill="none"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.3"
              strokeDasharray="3 2"
            />
          </g>
        )}

        {(presetId === 'fem_texas' || presetId === 'male_texas_90') && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Angular 90-Degree Texas Jaw Silhouette */}
            <path
              d="M 26 16 L 22 46 L 60 68 L 98 46 L 94 16 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.4"
              strokeWidth="1.1"
            />
            {/* Emphasized 90° Gonial Angles */}
            <path
              d="M 22 26 L 20 47 L 60 68 L 100 47 L 98 26"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Outward Texas Flare Arrows */}
            <path d="M 28 45 L 11 45 M 16 41 L 10 45 L 16 49" stroke="var(--theme-on-ink)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M 92 45 L 109 45 M 104 41 L 110 45 L 104 49" stroke="var(--theme-on-ink)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>
        )}

        {(presetId === 'v_line_slim' || presetId === 'male_spartan_chisel') && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* V-Line Taper / Spartan Chisel Silhouette */}
            <path
              d="M 28 16 L 34 46 L 60 70 L 86 46 L 92 16 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.4"
              strokeWidth="1.1"
            />
            <path
              d="M 31 36 L 60 70 L 89 36"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Inward Slimming / Chisel Vectors */}
            <path d="M 22 46 L 36 52 M 31 54 L 37 52 L 34 47" stroke="var(--theme-on-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M 98 46 L 84 52 M 86 47 L 83 52 L 89 54" stroke="var(--theme-on-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* 3. CHIN PRESETS */}
        {presetId === 'v_shape_chin' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 28 18 C 32 42, 46 66, 60 72 C 74 66, 88 42, 92 18 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* V-Apex Chin Highlight */}
            <path
              d="M 42 48 L 60 72 L 78 48"
              fill="var(--theme-accent)" fillOpacity="0.24"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M 60 52 L 60 76 M 56 71 L 60 77 L 64 71" stroke="var(--theme-on-ink)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
          </g>
        )}

        {(presetId === 'heart_chin' || presetId === 'male_cleft_sculpt') && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 28 18 C 32 44, 45 68, 60 69 C 75 68, 88 44, 92 18 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* Rounded Heart / Bilateral Cushion */}
            <ellipse
              cx="60"
              cy="59"
              rx="14"
              ry="9"
              fill="var(--theme-accent)" fillOpacity="0.28"
              stroke="var(--theme-accent)"
              strokeWidth="2.5"
            />
            <circle cx="55" cy="59" r="2.2" fill="var(--theme-on-ink)" />
            <circle cx="65" cy="59" r="2.2" fill="var(--theme-on-ink)" />
          </g>
        )}

        {(presetId === 'e_line_profile' || presetId === 'male_athletic_projection') && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Side Profile Nose -> Lips -> Chin Silhouette */}
            <path
              d="M 44 12 L 44 22 L 30 34 L 42 38 L 36 45 L 43 49 L 36 53 L 45 58 C 35 64, 36 73, 50 74 L 78 74 L 78 12 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.6"
            />
            {/* Aesthetic Ricketts E-Line */}
            <line
              x1="28"
              y1="30"
              x2="36"
              y2="76"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            {/* Forward Chin Projection Cushion & Arrow */}
            <circle cx="42" cy="66" r="6.5" fill="var(--theme-accent)" fillOpacity="0.35" stroke="var(--theme-accent)" strokeWidth="2.2" />
            <path d="M 52 66 L 22 66 M 27 62 L 21 66 L 27 70" stroke="var(--theme-accent)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}

        {presetId === 'male_square_chin' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 26 18 L 32 54 L 44 70 L 76 70 L 88 54 L 94 18 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            {/* Square Menton Block */}
            <rect
              x="43"
              y="53"
              width="34"
              height="16"
              rx="4"
              fill="var(--theme-accent)" fillOpacity="0.28"
              stroke="var(--theme-accent)"
              strokeWidth="2.6"
            />
            <path d="M 43 61 L 26 61 M 31 57 L 25 61 L 31 65" stroke="var(--theme-on-ink)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <path d="M 77 61 L 94 61 M 89 57 L 95 61 L 89 65" stroke="var(--theme-on-ink)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* 4. TEAR TROUGH (UNDER-EYE) PRESETS */}
        {presetId === 'flat_rested' && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Eye & Brow Silhouette */}
            <path d="M 22 24 Q 60 14 98 24" stroke="var(--theme-on-ink)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path
              d="M 28 36 Q 60 22 92 36 Q 60 48 28 36 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.6"
            />
            <circle cx="60" cy="35" r="5.5" fill="var(--theme-on-ink)" />
            {/* Tear Trough Hollow Fill Arc */}
            <path
              d="M 26 48 Q 60 66 94 48"
              fill="var(--theme-accent)" fillOpacity="0.25"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path d="M 46 64 L 46 53 M 60 67 L 60 55 M 74 64 L 74 53" stroke="var(--theme-on-ink)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}

        {presetId === 'bag_camouflage' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 28 34 Q 60 20 92 34 Q 60 46 28 34 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.6"
            />
            <circle cx="60" cy="33" r="5" fill="var(--theme-on-ink)" />
            {/* Lid-Cheek Smooth Blending Waves */}
            <path
              d="M 24 47 Q 60 60 96 47"
              fill="none"
              stroke="var(--theme-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M 28 57 Q 60 70 92 57"
              fill="none"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.8"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* 5. NOSE (LIQUID RHINOPLASTY) PRESETS */}
        {presetId === 'straight_bridge' && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Nasal Profile Silhouette */}
            <path
              d="M 76 12 L 54 14 L 42 40 L 32 56 C 31 62, 38 66, 48 66 L 76 66 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.5"
            />
            {/* Straight Dorsal Bridge Axis */}
            <line
              x1="53"
              y1="14"
              x2="32"
              y2="56"
              stroke="var(--theme-accent)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="48" cy="24" r="2.4" fill="var(--theme-on-ink)" />
            <circle cx="39" cy="42" r="2.4" fill="var(--theme-on-ink)" />
          </g>
        )}

        {presetId === 'pixie_tip_lift' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 76 12 L 54 14 L 42 40 L 32 54 C 31 60, 38 64, 48 64 L 76 64 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.5"
            />
            <line
              x1="53"
              y1="14"
              x2="32"
              y2="54"
              stroke="var(--theme-on-ink)"
              strokeWidth="1.8"
              strokeDasharray="3 2"
            />
            {/* Tip Rotation Lift Arrow & Highlight */}
            <circle cx="32" cy="54" r="4.5" fill="var(--theme-accent)" />
            <path d="M 24 62 C 18 52, 20 40, 28 34 M 22 34 L 29 33 L 28 40" stroke="var(--theme-accent)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* 6. NASOLABIAL (SMILE LINES) PRESETS */}
        {presetId === 'pyriform_lift' && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Nose Base & Mouth Silhouette */}
            <path d="M 48 28 Q 60 36 72 28" stroke="var(--theme-on-ink)" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M 44 58 Q 60 64 76 58 Q 60 52 44 58 Z" fill={`url(#zSkin-${presetId})`} stroke="var(--theme-on-ink)" strokeWidth="1.4" />
            {/* Pyriform Fossa Triangles at Nostril Base */}
            <polygon points="44,30 32,46 46,44" fill="var(--theme-accent)" fillOpacity="0.35" stroke="var(--theme-accent)" strokeWidth="2.2" />
            <polygon points="76,30 88,46 74,44" fill="var(--theme-accent)" fillOpacity="0.35" stroke="var(--theme-accent)" strokeWidth="2.2" />
          </g>
        )}

        {presetId === 'full_fold_smooth' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path d="M 48 24 Q 60 32 72 24" stroke="var(--theme-on-ink)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M 44 58 Q 60 64 76 58 Q 60 52 44 58 Z" fill={`url(#zSkin-${presetId})`} stroke="var(--theme-on-ink)" strokeWidth="1.4" />
            {/* Full Nasolabial Fold Smoothing Lines & Outward Arrows */}
            <path d="M 43 30 C 33 42, 31 54, 36 66" stroke="var(--theme-accent)" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <path d="M 77 30 C 87 42, 89 54, 84 66" stroke="var(--theme-accent)" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <path d="M 35 48 L 21 48 M 25 44 L 20 48 L 25 52" stroke="var(--theme-on-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M 85 48 L 99 48 M 95 44 L 100 48 L 95 52" stroke="var(--theme-on-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* 7. DOUBLE CHIN / LIPOLYSIS PRESETS */}
        {presetId === 'razor_neck_angle' && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Side Chin & Submental Neck Profile */}
            <path
              d="M 28 24 L 28 42 C 28 48, 36 50, 46 50 L 72 50 L 72 74 L 94 74 L 94 24 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.5"
            />
            {/* Submental Fat Zone + 90° Cervicomental Angle Line */}
            <path d="M 32 48 Q 52 66 72 54" stroke="var(--theme-on-ink)" strokeWidth="1.4" strokeDasharray="3 2" fill="none" />
            <path d="M 30 48 L 72 48 L 72 72" stroke="var(--theme-accent)" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {/* Upward Tightening Arrows */}
            <path d="M 46 64 L 46 51 M 42 55 L 46 50 L 50 55" stroke="var(--theme-accent)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M 58 64 L 58 51 M 54 55 L 58 50 L 62 55" stroke="var(--theme-accent)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>
        )}

        {presetId === 'slim_lower_contour' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 28 20 C 30 48, 44 68, 60 70 C 76 68, 90 48, 92 20 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.4"
            />
            {/* Lipolysis Grid Dots under Chin/Jowls */}
            <circle cx="48" cy="56" r="2.2" fill="var(--theme-accent)" />
            <circle cx="60" cy="58" r="2.2" fill="var(--theme-accent)" />
            <circle cx="72" cy="56" r="2.2" fill="var(--theme-accent)" />
            <circle cx="54" cy="64" r="2.2" fill="var(--theme-accent)" />
            <circle cx="66" cy="64" r="2.2" fill="var(--theme-accent)" />
            {/* Inward Slimming Arrows */}
            <path d="M 22 56 L 38 56 M 33 52 L 39 56 L 33 60" stroke="var(--theme-on-ink)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <path d="M 98 56 L 82 56 M 87 52 L 81 56 L 87 60" stroke="var(--theme-on-ink)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* 8. BOTOX PRESETS */}
        {presetId === 'botox_natural_dynamic' && (
          <g filter={`url(#zGlow-${presetId})`}>
            {/* Forehead & Natural Brows */}
            <path
              d="M 20 56 C 20 24, 38 14, 60 14 C 82 14, 100 24, 100 56 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.4"
            />
            <path d="M 28 50 Q 42 43 53 49 M 67 49 Q 78 43 92 50" stroke="var(--theme-on-ink)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {/* Soft Dynamic Smoothing Waves & Micro-Botox Points */}
            <path d="M 36 30 Q 60 26 84 30" stroke="var(--theme-accent)" strokeWidth="2" strokeDasharray="4 3" fill="none" />
            <circle cx="42" cy="30" r="2.4" fill="var(--theme-accent)" />
            <circle cx="60" cy="28" r="2.4" fill="var(--theme-accent)" />
            <circle cx="78" cy="30" r="2.4" fill="var(--theme-accent)" />
          </g>
        )}

        {presetId === 'botox_flawless_glass' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 20 56 C 20 24, 38 14, 60 14 C 82 14, 100 24, 100 56 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-accent)"
              strokeWidth="2.2"
            />
            {/* Smooth Glass-Forehead Precision 5-Point Pattern + Lift Vectors */}
            <circle cx="36" cy="32" r="2.5" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
            <circle cx="48" cy="28" r="2.5" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
            <circle cx="60" cy="35" r="2.8" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
            <circle cx="72" cy="28" r="2.5" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
            <circle cx="84" cy="32" r="2.5" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
            <path d="M 48 24 L 48 16 M 72 24 L 72 16" stroke="var(--theme-on-ink)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}

        {/* 9. THREADS PRESETS */}
        {presetId === 'threads_v_vector' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 26 14 C 24 42, 38 66, 60 70 C 82 66, 96 42, 94 14 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
            {/* Barbed Suspension Thread Vectors Pulling Upward */}
            <path d="M 48 60 L 26 24 M 25 31 L 26 23 L 33 26" stroke="var(--theme-accent)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M 54 50 L 34 20 M 33 27 L 34 19 L 41 22" stroke="var(--theme-on-ink)" strokeWidth="1.8" strokeDasharray="3 2" fill="none" strokeLinecap="round" />
            <path d="M 72 60 L 94 24 M 87 26 L 94 23 L 95 31" stroke="var(--theme-accent)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M 66 50 L 86 20 M 79 22 L 86 19 L 87 27" stroke="var(--theme-on-ink)" strokeWidth="1.8" strokeDasharray="3 2" fill="none" strokeLinecap="round" />
          </g>
        )}

        {presetId === 'threads_sharp_contour' && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 26 14 C 24 42, 38 66, 60 70 C 82 66, 96 42, 94 14 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
            {/* Crisp Border Thread Anchors */}
            <path d="M 56 66 L 26 42 M 26 48 L 25 41 L 32 42" stroke="var(--theme-accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M 64 66 L 94 42 M 88 42 L 95 41 L 94 48" stroke="var(--theme-accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <circle cx="26" cy="42" r="2.6" fill="var(--theme-on-ink)" />
            <circle cx="94" cy="42" r="2.6" fill="var(--theme-on-ink)" />
          </g>
        )}

        {/* 10. SKINBOOSTER & PIGMENTATION PRESETS */}
        {(presetId === 'skin_glass_radiance' ||
          presetId === 'skin_deep_repair' ||
          (!zoneId && category === 'skinbooster') ||
          (!zoneId && category === 'pigmentation')) && (
          <g filter={`url(#zGlow-${presetId})`}>
            <path
              d="M 26 14 C 24 42, 38 66, 60 70 C 82 66, 96 42, 94 14 Z"
              fill={`url(#zSkin-${presetId})`}
              stroke="var(--theme-on-ink)"
              strokeWidth="1.4"
            />
            {presetId === 'skin_glass_radiance' ? (
              <>
                {/* 5-Point BAP Bio-Remodeling Radiance Grid */}
                <polygon
                  points="60,22 82,38 72,60 48,60 38,38"
                  fill="var(--theme-accent)" fillOpacity="0.2"
                  stroke="var(--theme-accent)"
                  strokeWidth="1.8"
                  strokeDasharray="3 2"
                />
                <circle cx="60" cy="22" r="2.8" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
                <circle cx="82" cy="38" r="2.8" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
                <circle cx="72" cy="60" r="2.8" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
                <circle cx="48" cy="60" r="2.8" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
                <circle cx="38" cy="38" r="2.8" fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1" />
              </>
            ) : (
              <>
                {/* Deep Pore & Pigmentation Mesotherapy Matrix */}
                <circle cx="44" cy="32" r="2.2" fill="var(--theme-accent)" />
                <circle cx="60" cy="32" r="2.2" fill="var(--theme-on-ink)" />
                <circle cx="76" cy="32" r="2.2" fill="var(--theme-accent)" />
                <circle cx="44" cy="46" r="2.2" fill="var(--theme-on-ink)" />
                <circle cx="60" cy="46" r="3" fill="var(--theme-accent)" />
                <circle cx="76" cy="46" r="2.2" fill="var(--theme-on-ink)" />
                <circle cx="52" cy="58" r="2.2" fill="var(--theme-accent)" />
                <circle cx="68" cy="58" r="2.2" fill="var(--theme-accent)" />
              </>
            )}
          </g>
        )}
      </svg>
    </div>
  );
}

export interface CumulativeEditStep {
  stepNumber: number;
  id: string;
  inputImage: string;
  outputImage: string;
  isFromOriginalBase?: boolean;
  category: TreatmentCategory;
  targetZone: string;
  targetZoneIds: string[];
  materialBrand: string;
  shapeId?: string;
  shapeLabelAr?: string;
  stage?: StageLevel;
  dosageAmount: number;
  dosageUnit: ClinicalUnit;
  unitPrice: number;
  stepCost: number;
  isCustomCost?: boolean;
  isSafe: boolean;
  maxSafeDose: number;
  anatomicalLayerAr: string;
  notesAr: string;
  injectionMapSnapshot: {
    points: InjectionPoint[];
    vectors: ThreadVector[];
  };
  timestamp: string;
}

export interface MedicalBrandOption {
  brand: string;
  rheologyPromptEn: string;
  dilationBoost: number;
}

export const MEDICAL_BRAND_OPTIONS: Record<TreatmentCategory, MedicalBrandOption[]> = {
  filler: [
    {
      brand: 'Juvederm Ultra Plus XC',
      rheologyPromptEn: 'Cohesive hydrophilic HA gel (Juvederm Ultra Plus) for plush, smooth submucosal fullness and defined border',
      dilationBoost: 0.04
    },
    {
      brand: 'Juvederm Voluma XC',
      rheologyPromptEn: 'High G-prime structural Vycross HA (Juvederm Voluma) for deep supraperiosteal lifting and firm cheekbone/chin projection',
      dilationBoost: 0.07
    },
    {
      brand: 'Juvederm Volux XC',
      rheologyPromptEn: 'Ultra-high G-prime structural sculpting HA (Juvederm Volux) for razor-sharp mandibular jawline and chin contour',
      dilationBoost: 0.08
    },
    {
      brand: 'Restylane Kysse',
      rheologyPromptEn: 'Flexible XpresHAn technology (Restylane Kysse) for natural, soft-tissue integrated lip volume and crisp vermilion definition',
      dilationBoost: 0.02
    },
    {
      brand: 'Restylane Lyft',
      rheologyPromptEn: 'Firm NASHA structural gel (Restylane Lyft) for defined midface lift and crisp contour definition',
      dilationBoost: 0.06
    },
    {
      brand: 'Teosyal RHA 3 / Ultra Deep',
      rheologyPromptEn: 'Resilient Hyaluronic Acid (Teosyal RHA) adapting to dynamic facial movement with natural volume restoration',
      dilationBoost: 0.04
    },
    {
      brand: 'Belotero Balance / Intense',
      rheologyPromptEn: 'Polydensified cohesive matrix HA (Belotero) for seamless dermal integration without Tyndall effect',
      dilationBoost: 0.01
    }
  ],
  botox: [
    {
      brand: 'Botox (Allergan) — OnabotulinumtoxinA',
      rheologyPromptEn: 'Precision focal neuromuscular relaxation (Allergan Botox) smoothing dynamic rhytids while preserving natural brow/facial expression',
      dilationBoost: 0.0
    },
    {
      brand: 'Dysport (Ipsen) — AbobotulinumtoxinA',
      rheologyPromptEn: 'Wide-halo smooth diffusion neuromodulator (Dysport) for seamless forehead and glabella wrinkle erasing',
      dilationBoost: 0.03
    },
    {
      brand: 'Xeomin (Merz) — IncobotulinumtoxinA',
      rheologyPromptEn: 'Pure neurotoxin relaxation (Xeomin) softening hyperdynamic muscle lines with ultra-natural resting tone',
      dilationBoost: 0.0
    },
    {
      brand: 'Nabota / Meditoxin',
      rheologyPromptEn: 'Crisp myomodulation relaxing expression lines and refining lower-face masseter/platysmal contour',
      dilationBoost: 0.01
    }
  ],
  pigmentation: [
    {
      brand: 'Mesoestetic Mesohyal Melano / Tranexamic',
      rheologyPromptEn: 'Intradermal tranexamic acid & glutathione depigmentation cocktail clearing dark spots, melasma, and vascular/pigmented dark circles',
      dilationBoost: 0.02
    },
    {
      brand: 'Fillmed NCTF 135HA Brightening',
      rheologyPromptEn: 'Polyrevitalizing brightening mesotherapy unifying skin tone and boosting periorbital/facial radiance',
      dilationBoost: 0.02
    },
    {
      brand: 'Glutathione + Vitamin C Clinical Vial',
      rheologyPromptEn: 'High-potency antioxidant melanin-inhibiting infusion for luminous, even-toned porcelain skin clarity',
      dilationBoost: 0.02
    }
  ],
  skinbooster: [
    {
      brand: 'Profhilo H+L (64mg Hybrid HA)',
      rheologyPromptEn: 'BAP-point bio-remodeling hybrid cooperative HA (Profhilo) producing multi-layer tissue tightening and dewy glass-skin luminosity',
      dilationBoost: 0.03
    },
    {
      brand: 'Rejuran Healer (Polynucleotide PDRN)',
      rheologyPromptEn: 'Salmon DNA polynucleotide dermal regeneration (Rejuran) refining pore micro-texture, elasticity, and glass-skin bounce',
      dilationBoost: 0.02
    },
    {
      brand: 'ASCE+ Exosomes Biorevitalizer',
      rheologyPromptEn: 'Stem-cell derived exosome cellular regeneration delivering intense skin barrier glow, smoothness, and fine-line reduction',
      dilationBoost: 0.02
    },
    {
      brand: 'Juvederm Volite / Restylane Vital',
      rheologyPromptEn: 'Micro-crosslinked intradermal skinbooster plumping fine crepey lines and hydrating dermal texture',
      dilationBoost: 0.02
    }
  ],
  threads: [
    {
      brand: 'APTOS Visage Excellence (PLLA/PCL)',
      rheologyPromptEn: 'Multi-directional barbed suspension threads (APTOS) mechanically repositioning SMAS fat pads upward for a crisp V-lift',
      dilationBoost: 0.06
    },
    {
      brand: 'Mint Lift PDO Bidirectional Cog',
      rheologyPromptEn: '360-degree molded helical barb PDO threads (Mint Lift) creating strong vector traction along jawline, jowls, or fox-eye brow',
      dilationBoost: 0.06
    },
    {
      brand: 'Silhouette Soft (PLLA Cone Threads)',
      rheologyPromptEn: 'Bi-directional resorbable cone suture suspension lifting midface and lower jawline contour smoothly',
      dilationBoost: 0.05
    }
  ],
  lipolysis: [
    {
      brand: 'LemonBottle Lipolysis Solution',
      rheologyPromptEn: 'Riboflavin-lecithin-bromelain enzymatic adipocyte lipolysis (LemonBottle) sculpting submental double chin and lower jowl fat',
      dilationBoost: 0.05
    },
    {
      brand: 'Kybella / Belkyra (Deoxycholic Acid)',
      rheologyPromptEn: 'Cytolytic deoxycholic acid fat dissolution (Kybella) permanently reducing submental fullness and sharpening cervicomental angle',
      dilationBoost: 0.06
    },
    {
      brand: 'Aqualyx / Lipo Lab PPC',
      rheologyPromptEn: 'Phosphatidylcholine-deoxycholate lipolysis contouring localized facial/submental fat pockets cleanly',
      dilationBoost: 0.05
    }
  ]
};

interface CategoryMeta {
  id: TreatmentCategory;
  labelAr: string;
  shortAr: string;
  unit: ClinicalUnit;
  unitLabelAr: string;
  step: number;
  minDose: number;
  defaultMaxSafe: number;
  badgeClass: string;
  borderClass: string;
  printBadgeClass: string;
}

export const CATEGORY_META: Record<TreatmentCategory, CategoryMeta> = {
  filler: {
    id: 'filler',
    labelAr: 'الفيلر والكنتور (Dermal Fillers)',
    shortAr: 'فيلر',
    unit: 'cc',
    unitLabelAr: 'مل (cc)',
    step: 0.1,
    minDose: 0.1,
    defaultMaxSafe: 2.0,
    badgeClass: 'bg-brand-accent/35 text-brand-ink border-brand-ink/40',
    borderClass: 'border-brand-ink bg-brand-accent/25',
    printBadgeClass: 'bg-gray-100 text-gray-900 border-gray-300'
  },
  botox: {
    id: 'botox',
    labelAr: 'البوتوكس والتجاعيد (Botulinum Toxin)',
    shortAr: 'بوتوكس',
    unit: 'Units',
    unitLabelAr: 'وحدة (Units)',
    step: 2,
    minDose: 2,
    defaultMaxSafe: 30,
    badgeClass: 'bg-brand-ink text-brand-on-ink border-brand-ink',
    borderClass: 'border-brand-ink bg-brand-ink/15',
    printBadgeClass: 'bg-gray-100 text-gray-900 border-gray-300'
  },
  pigmentation: {
    id: 'pigmentation',
    labelAr: 'إبر التصبغات والتفتيح (Depigmentation)',
    shortAr: 'تصبغات وتفتيح',
    unit: 'Vial',
    unitLabelAr: 'أمبولة (Vial)',
    step: 1,
    minDose: 1,
    defaultMaxSafe: 2,
    badgeClass: 'bg-brand-ink/12 text-brand-ink border-brand-ink/35',
    borderClass: 'border-brand-ink/50 bg-brand-ink/10',
    printBadgeClass: 'bg-gray-100 text-gray-900 border-gray-300'
  },
  skinbooster: {
    id: 'skinbooster',
    labelAr: 'إبر النضارة والبروفايلو (Skin Boosters)',
    shortAr: 'نضارة وبروفايلو',
    unit: 'Syringe',
    unitLabelAr: 'إبرة (Syringe)',
    step: 1,
    minDose: 1,
    defaultMaxSafe: 2,
    badgeClass: 'bg-brand-accent text-brand-on-accent border-brand-ink',
    borderClass: 'border-brand-ink bg-brand-accent/25',
    printBadgeClass: 'bg-gray-100 text-gray-900 border-gray-300'
  },
  threads: {
    id: 'threads',
    labelAr: 'الخيوط التجميلية للشد (Thread Lift)',
    shortAr: 'خيوط شد',
    unit: 'Threads',
    unitLabelAr: 'خيط (Threads)',
    step: 2,
    minDose: 2,
    defaultMaxSafe: 8,
    badgeClass: 'bg-brand-ink text-brand-accent-on-dark border-brand-ink',
    borderClass: 'border-brand-ink bg-brand-ink/15',
    printBadgeClass: 'bg-gray-100 text-gray-900 border-gray-300'
  },
  lipolysis: {
    id: 'lipolysis',
    labelAr: 'إبر إذابة الدهون واللغلوغ (Lipolysis)',
    shortAr: 'إذابة دهون',
    unit: 'Vial',
    unitLabelAr: 'أمبولة (Vial)',
    step: 1,
    minDose: 1,
    defaultMaxSafe: 2,
    badgeClass: 'bg-brand-accent/35 text-brand-ink border-brand-ink/40',
    borderClass: 'border-brand-ink bg-brand-accent/25',
    printBadgeClass: 'bg-gray-100 text-gray-900 border-gray-300'
  }
};

interface DefaultPointTemplate {
  x: number;
  y: number;
  doseFraction: number;
  labelSuffixAr?: string;
}

interface DefaultVectorTemplate {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  threadsCount: number;
}

export interface ZoneOption {
  id: string;
  labelAr: string;
  labelEn: string;
  category: TreatmentCategory;
  defaultDose: number;
  recommendedMin: number;
  recommendedMax: number;
  maxSafeSingleSession: number;
  unit: ClinicalUnit;
  defaultMaterial: string;
  anatomicalLayerAr: string;
  overdoseRiskAr: string;
  defaultNotesAr: string;
  defaultPoints?: DefaultPointTemplate[];
  defaultVectors?: DefaultVectorTemplate[];
}

export interface DosageItem {
  id: string;
  zoneId?: string;
  zoneAr: string;
  category: TreatmentCategory;
  materialAr: string;
  shapeId?: string;
  shapeLabelAr?: string;
  shapePromptEn?: string;
  stage?: StageLevel;
  dose: number;
  unit: ClinicalUnit;
  maxSafeDose: number;
  anatomicalLayerAr: string;
  overdoseRiskAr: string;
  notesAr: string;
}

export const FACIAL_ZONES: ZoneOption[] = [
  // 1. Dermal Fillers (cc)
  {
    id: 'lips',
    labelAr: 'الشفاه والكنتور (Lips)',
    labelEn: 'Lips volume enhancement, vermilion border definition & hydration',
    category: 'filler',
    defaultDose: 0.8,
    recommendedMin: 0.5,
    recommendedMax: 1.0,
    maxSafeSingleSession: 1.2,
    unit: 'cc',
    defaultMaterial: 'فيلر حمض الهيالورونيك ناعم (Soft HA)',
    anatomicalLayerAr: 'تحت الغشاء المخاطي والحدود الوردية (Submucosal / Vermilion)',
    overdoseRiskAr:
      'تجاوز 1.2 مل في جلسة واحدة يرفع خطر هجرة الفيلر خارج حدود الشفاه (Migration / Duck Lips) والضغط الوعائي؛ يُنصح بتقسيم الكمية على جلستين.',
    defaultNotesAr: 'حقن بتقنية الفيلر الروسي / الطبيعي مع تحديد قوس كيوبيد',
    defaultPoints: [
      { x: 46, y: 67.5, doseFraction: 0.25, labelSuffixAr: 'الشفة العليا يمين' },
      { x: 54, y: 67.5, doseFraction: 0.25, labelSuffixAr: 'الشفة العليا يسار' },
      { x: 46.5, y: 72.5, doseFraction: 0.25, labelSuffixAr: 'الشفة السفلى يمين' },
      { x: 53.5, y: 72.5, doseFraction: 0.25, labelSuffixAr: 'الشفة السفلى يسار' }
    ]
  },
  {
    id: 'cheeks',
    labelAr: 'الخدود والوجنتين (Cheeks)',
    labelEn: 'Cheeks & zygomatic arch midface lift and contour',
    category: 'filler',
    defaultDose: 1.6,
    recommendedMin: 1.0,
    recommendedMax: 2.4,
    maxSafeSingleSession: 3.0,
    unit: 'cc',
    defaultMaterial: 'فيلر عالي الكثافة للرفع (Voluma / Lyft)',
    anatomicalLayerAr: 'عميق فوق السمحاق العظمي (Supraperiosteal CK1-CK3)',
    overdoseRiskAr:
      'تجاوز 3.0 مل في الوجنتين بالجلسة الواحدة قد يؤدي إلى مظهر الوجه الممتلئ المفرط (Pillow Face) وصغر فتحة العين عند الابتسام.',
    defaultNotesAr: 'حقن عميق على العظم (نقاط CK1, CK2) لرفع منتصف الوجه',
    defaultPoints: [
      { x: 31, y: 52, doseFraction: 0.25, labelSuffixAr: 'CK1 القوس الوجني يمين' },
      { x: 36, y: 55, doseFraction: 0.25, labelSuffixAr: 'CK2 بروز الوجنة يمين' },
      { x: 69, y: 52, doseFraction: 0.25, labelSuffixAr: 'CK1 القوس الوجني يسار' },
      { x: 64, y: 55, doseFraction: 0.25, labelSuffixAr: 'CK2 بروز الوجنة يسار' }
    ]
  },
  {
    id: 'jawline',
    labelAr: 'خط الفك وتكساس (Jawline)',
    labelEn: 'Crisp jawline definition & mandibular angle contour',
    category: 'filler',
    defaultDose: 2.0,
    recommendedMin: 1.5,
    recommendedMax: 3.0,
    maxSafeSingleSession: 4.0,
    unit: 'cc',
    defaultMaterial: 'فيلر تحديد عالي التماسك (Structural G-Prime HA)',
    anatomicalLayerAr: 'زاوية الفك فوق العظم وخط الفك تحت الجلد بالكانيولا',
    overdoseRiskAr:
      'تجاوز 4.0 مل في خط الفك بجلسة واحدة قد يسبب تعريضاً مفرطاً لأسفل الوجه وثقلاً في الأنسجة.',
    defaultNotesAr: 'تحديد زاوية الفك ورسم خط الفك السفلي بالكانيولا 25G',
    defaultPoints: [
      { x: 27, y: 69, doseFraction: 0.25, labelSuffixAr: 'زاوية الفك يمين' },
      { x: 36, y: 76, doseFraction: 0.25, labelSuffixAr: 'امتداد الفك يمين' },
      { x: 73, y: 69, doseFraction: 0.25, labelSuffixAr: 'زاوية الفك يسار' },
      { x: 64, y: 76, doseFraction: 0.25, labelSuffixAr: 'امتداد الفك يسار' }
    ]
  },
  {
    id: 'chin',
    labelAr: 'الذقن وتناسق البروفايل (Chin)',
    labelEn: 'Chin projection, length balancing & facial profile symmetry',
    category: 'filler',
    defaultDose: 1.0,
    recommendedMin: 0.6,
    recommendedMax: 1.5,
    maxSafeSingleSession: 2.0,
    unit: 'cc',
    defaultMaterial: 'فيلر عالي الكثافة (Deep Structural HA)',
    anatomicalLayerAr: 'عميق على عظم الذقن (Supraperiosteal Pogonion)',
    overdoseRiskAr:
      'تجاوز 2.0 مل في الذقن بجلسة واحدة يسبب بروزاً حاداً غير طبيعي (Witch Chin) وضغطاً على الشريان الذقني.',
    defaultNotesAr: 'إبراز الذقن لموازنة الثلث السفلي وخط التناسق الجانبي E-Line',
    defaultPoints: [
      { x: 48, y: 80.5, doseFraction: 0.5, labelSuffixAr: 'قمة الذقن يمين' },
      { x: 52, y: 80.5, doseFraction: 0.5, labelSuffixAr: 'قمة الذقن يسار' }
    ]
  },
  {
    id: 'tear_trough',
    labelAr: 'تجويف تحت العين (Tear Trough)',
    labelEn: 'Under-eye tear trough hollowness correction',
    category: 'filler',
    defaultDose: 0.6,
    recommendedMin: 0.3,
    recommendedMax: 0.6,
    maxSafeSingleSession: 0.8,
    unit: 'cc',
    defaultMaterial: 'فيلر خفيف لتحت العين (Low-hygroscopic HA)',
    anatomicalLayerAr: 'عميق تحت العضلة الدويرية فوق السمحاق بالكانيولا',
    overdoseRiskAr:
      'خطر تشريحي مرتفع: تجاوز 0.8 مل تحت العين يسبب انتفاخاً مائياً مزمناً (Malar Edema) وتلوناً أزرق تحت الجلد (Tyndall Effect).',
    defaultNotesAr: 'حقن دقيق بالكانيولا لتعبئة التجويف الدمعي دون انتفاخ (الحد الآمن ≤ 0.8 مل)',
    defaultPoints: [
      { x: 40, y: 46.5, doseFraction: 0.5, labelSuffixAr: 'الميزاب الدمعي يمين' },
      { x: 60, y: 46.5, doseFraction: 0.5, labelSuffixAr: 'الميزاب الدمعي يسار' }
    ]
  },
  {
    id: 'nasolabial',
    labelAr: 'خطوط الابتسامة (Nasolabial)',
    labelEn: 'Nasolabial folds & marionette lines softening',
    category: 'filler',
    defaultDose: 1.0,
    recommendedMin: 0.6,
    recommendedMax: 1.5,
    maxSafeSingleSession: 2.0,
    unit: 'cc',
    defaultMaterial: 'فيلر مرن متوسط الكثافة (Dynamic HA)',
    anatomicalLayerAr: 'الحفرة الكمثرية العميقة والأدمة العميقة بالكانيولا',
    overdoseRiskAr:
      'تجاوز 2.0 مل في طيات الابتسامة يسبب ثقل حركة الشفة العليا؛ يُنصح بدعم الوجنتين أولاً لتخفيف الطية.',
    defaultNotesAr: 'تعبئة قاعدة الطية الأنفية الشفوية مع مراعاة الشريان الوجهي',
    defaultPoints: [
      { x: 42.5, y: 61, doseFraction: 0.5, labelSuffixAr: 'الطية الأنفية يمين' },
      { x: 57.5, y: 61, doseFraction: 0.5, labelSuffixAr: 'الطية الأنفية يسار' }
    ]
  },

  // 2. Botulinum Toxin (Units)
  {
    id: 'forehead',
    labelAr: 'خطوط الجبهة (Forehead)',
    labelEn: 'Smooth horizontal forehead lines while preserving natural expression',
    category: 'botox',
    defaultDose: 12,
    recommendedMin: 8,
    recommendedMax: 18,
    maxSafeSingleSession: 24,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'داخل العضلة الجبهية (Intramuscular Frontalis - أعلى الجبهة)',
    overdoseRiskAr:
      'تجاوز 24 وحدة في الجبهة يؤدي إلى ارتخاء مفرط للعضلة الجبهية وهبوط الحاجب وثقل الجفن العلوي (Brow Ptosis).',
    defaultNotesAr: 'توزيع متوازن في النصف العلوي للجبهة مع الحفاظ على ارتفاع الحاجب',
    defaultPoints: [
      { x: 37, y: 24, doseFraction: 0.25 },
      { x: 45, y: 23, doseFraction: 0.25 },
      { x: 55, y: 23, doseFraction: 0.25 },
      { x: 63, y: 24, doseFraction: 0.25 }
    ]
  },
  {
    id: 'glabella',
    labelAr: 'خطوط العبسة (Glabella 11s)',
    labelEn: 'Relax glabellar frown lines (11s) between eyebrows',
    category: 'botox',
    defaultDose: 20,
    recommendedMin: 14,
    recommendedMax: 20,
    maxSafeSingleSession: 26,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'عضلات العبسة (Procerus & Corrugator Supercilii)',
    overdoseRiskAr:
      'تجاوز 26 وحدة في العبسة يرفع خطر انتشار التوكسين للعضلة الرافعة للجفن (Eyelid Ptosis).',
    defaultNotesAr: '5 نقاط حقن قياسية في عضلات العبسة (4 وحدات لكل نقطة)',
    defaultPoints: [
      { x: 50, y: 34.5, doseFraction: 0.2, labelSuffixAr: 'Procerus' },
      { x: 45.5, y: 33.5, doseFraction: 0.2, labelSuffixAr: 'Corrugator انسي يمين' },
      { x: 41.5, y: 32.5, doseFraction: 0.2, labelSuffixAr: 'Corrugator وحشي يمين' },
      { x: 54.5, y: 33.5, doseFraction: 0.2, labelSuffixAr: 'Corrugator انسي يسار' },
      { x: 58.5, y: 32.5, doseFraction: 0.2, labelSuffixAr: 'Corrugator وحشي يسار' }
    ]
  },
  {
    id: 'crows_feet',
    labelAr: 'تجاعيد حول العين (Crow’s Feet)',
    labelEn: 'Smooth lateral periorbital crow’s feet lines',
    category: 'botox',
    defaultDose: 16,
    recommendedMin: 12,
    recommendedMax: 20,
    maxSafeSingleSession: 24,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'سطحي تحت الجلد في الجزء الوحشي للعضلة الدويرية العينية',
    overdoseRiskAr:
      'تجاوز 24 وحدة حول العين قد يضعف ابتسامة الوجنة الطبيعية أو يسبب جفاف العين.',
    defaultNotesAr: '3 نقاط سطحية على كل جانب على بعد 1 سم من الحافة العظمية للعين',
    defaultPoints: [
      { x: 31, y: 40, doseFraction: 0.25 },
      { x: 30, y: 44, doseFraction: 0.25 },
      { x: 69, y: 40, doseFraction: 0.25 },
      { x: 70, y: 44, doseFraction: 0.25 }
    ]
  },
  {
    id: 'brow_lift',
    labelAr: 'رفع الحاجب بالبوتوكس (Brow Lift)',
    labelEn: 'Subtle lateral eyebrow tail lift and eye opening',
    category: 'botox',
    defaultDose: 6,
    recommendedMin: 4,
    recommendedMax: 8,
    maxSafeSingleSession: 10,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'أدمي سطحي أسفل ذيل الحاجب (Orbicularis Depressor)',
    overdoseRiskAr:
      'تجاوز 10 وحدات في ذيل الحاجب قد يسبب ارتفاعاً حاداً غير متناسق (Spock Brow).',
    defaultNotesAr: 'حقن سطحي دقيق تحت ذيل الحاجب لفتح مدى العين',
    defaultPoints: [
      { x: 34, y: 34, doseFraction: 0.5, labelSuffixAr: 'ذيل الحاجب يمين' },
      { x: 66, y: 34, doseFraction: 0.5, labelSuffixAr: 'ذيل الحاجب يسار' }
    ]
  },
  {
    id: 'masseter',
    labelAr: 'تصغير عضلة الفك (Masseter Slimming)',
    labelEn: 'Lower face V-shape slimming by relaxing hypertrophic masseter muscles',
    category: 'botox',
    defaultDose: 30,
    recommendedMin: 24,
    recommendedMax: 40,
    maxSafeSingleSession: 50,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'عميق داخل الجزء السفلي للعضلة الماضغة ضمن منطقة الأمان',
    overdoseRiskAr:
      'تجاوز 50 وحدة أو الحقن الأمامي قد يؤثر على عضلة الضحك (Risorius) ويسبب عدم تماثل الابتسامة.',
    defaultNotesAr: '3 نقاط عميقة في كل عضلة ماضغة لتنحيف الفك وعلاج الجز',
    defaultPoints: [
      { x: 29, y: 65, doseFraction: 0.5, labelSuffixAr: 'العضلة الماضغة يمين' },
      { x: 71, y: 65, doseFraction: 0.5, labelSuffixAr: 'العضلة الماضغة يسار' }
    ]
  },
  {
    id: 'gummy_bunny',
    labelAr: 'خطوط الأنف والابتسامة اللثوية (Bunny / Gummy)',
    labelEn: 'Soften nasal bunny lines and balance upper lip elevation',
    category: 'botox',
    defaultDose: 6,
    recommendedMin: 4,
    recommendedMax: 8,
    maxSafeSingleSession: 10,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'عضلة الأنف (Nasalis) ورافعة الشفة العليا (LLSAN)',
    overdoseRiskAr:
      'تجاوز 10 وحدات في رافعة الشفة قد يسبب إطالة مفرطة للشفة العليا وصعوبة النطق.',
    defaultNotesAr: 'وحدتان في كل جانب بمحاذاة جناح الأنف',
    defaultPoints: [
      { x: 46, y: 51, doseFraction: 0.5 },
      { x: 54, y: 51, doseFraction: 0.5 }
    ]
  },

  // 3. Pigmentation & Brightening (Vial)
  {
    id: 'dark_circles_meso',
    labelAr: 'إبر تفتيح الهالات السوداء (Dark Circles Meso)',
    labelEn: 'Brighten pigmented dark under-eye circles and improve periorbital radiance',
    category: 'pigmentation',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 1,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'ميزوثيرابي تفتيح الهالات (Tranexamic + Vit C + Peptides)',
    anatomicalLayerAr: 'أدمي سطحي جداً (Micro-papular Intradermal)',
    overdoseRiskAr:
      'تجاوز أمبولتين في منطقة حول العين بالجلسة الواحدة يزيد من الكدمات والوذمة حول المحجر.',
    defaultNotesAr: 'حقن ميكرو سطحي لتفتيح التصبغ الوعائي والميلانيني تحت العين',
    defaultPoints: [
      { x: 39, y: 45, doseFraction: 0.5, labelSuffixAr: 'تفتيح تحت العين يمين' },
      { x: 61, y: 45, doseFraction: 0.5, labelSuffixAr: 'تفتيح تحت العين يسار' }
    ]
  },
  {
    id: 'melasma_cheeks',
    labelAr: 'إبر الكلف والتصبغات العميقة (Melasma & Spots)',
    labelEn: 'Clear facial melasma, sun spots, and hyperpigmentation patches on cheeks and forehead',
    category: 'pigmentation',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'إبر الترانيكساميك والجلوتاثيون (Tranexamic Acid + Glutathione)',
    anatomicalLayerAr: 'داخل الأدمة في بؤر الكلف (Intradermal Mesotherapy)',
    overdoseRiskAr:
      'تجاوز أمبولتين بالجلسة قد يسبب تهيجاً واحمراراً مطولاً للبشرة الحساسة للكلف.',
    defaultNotesAr: 'حقن أدمي مباشر في بؤر الكلف والتصبغات على الوجنتين والجبهة',
    defaultPoints: [
      { x: 35, y: 53, doseFraction: 0.5, labelSuffixAr: 'بؤر الكلف يمين' },
      { x: 65, y: 53, doseFraction: 0.5, labelSuffixAr: 'بؤر الكلف يسار' }
    ]
  },
  {
    id: 'tone_unification',
    labelAr: 'توحيد لون البشرة والتصبغ حول الفم (Tone Unification)',
    labelEn: 'Unify overall facial skin tone and brighten perioral hyperpigmentation around mouth',
    category: 'pigmentation',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'كوكتيل التفتيح وتوحيد اللون (Depigmentation Meso Complex)',
    anatomicalLayerAr: 'أدمي سطحي شامل وحول الفم (Nappage / Micro-droplet)',
    overdoseRiskAr: 'يُنصح بعدم تجاوز أمبولتين في الجلسة الواحدة لتفادي التحسس الجلدي.',
    defaultNotesAr: 'تفتيح منطقة حول الفم وتوحيد لون البشرة بالكامل',
    defaultPoints: [
      { x: 43, y: 69, doseFraction: 0.5, labelSuffixAr: 'حول الفم يمين' },
      { x: 57, y: 69, doseFraction: 0.5, labelSuffixAr: 'حول الفم يسار' }
    ]
  },

  // 4. Skin Boosters & Bio-Remodeling (Syringe)
  {
    id: 'profhilo_bap',
    labelAr: 'إبرة البروفايلو لشد وترطيب البشرة (Profhilo 5-Point)',
    labelEn: 'Deep skin bio-remodeling tightening, intensive hydration & luminous skin bounce',
    category: 'skinbooster',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Syringe',
    defaultMaterial: 'بروفايلو (Profhilo H+L Bio-Remodeling 2ml)',
    anatomicalLayerAr: 'الأدمة العميقة بتقنية النقاط الخمس الحيوية (BAP Technique)',
    overdoseRiskAr: 'البروتوكول القياسي للبروفايلو هو إبرة واحدة (2ml) للوجه وإبرة للرقبة كحد أقصى بالجلسة.',
    defaultNotesAr: 'الحقن بتقنية النقاط الحيوية الخمس (0.2ml في كل نقطة BAP)',
    defaultPoints: [
      { x: 33, y: 50, doseFraction: 0.25, labelSuffixAr: 'BAP الوجنة يمين' },
      { x: 31, y: 63, doseFraction: 0.25, labelSuffixAr: 'BAP أمام الأذن يمين' },
      { x: 67, y: 50, doseFraction: 0.25, labelSuffixAr: 'BAP الوجنة يسار' },
      { x: 69, y: 63, doseFraction: 0.25, labelSuffixAr: 'BAP أمام الأذن يسار' }
    ]
  },
  {
    id: 'salmon_exosomes',
    labelAr: 'إبر السلمون والإكسوزوم والمسام (Salmon DNA / Exosomes)',
    labelEn: 'Glass-skin texture refinement, pore tightening & cellular regeneration with PDRN/Exosomes',
    category: 'skinbooster',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Syringe',
    defaultMaterial: 'ريجوران سلمون DNA / إكسوزوم (PDRN Rejuran / Exosomes)',
    anatomicalLayerAr: 'الأدمة السطحية والمتوسطة (Intradermal Micro-droplets)',
    overdoseRiskAr: 'تجاوز إبرتين في الجلسة الواحدة غير ضروري سريرياً؛ يُفضل تكرار الجلسة بعد 3 أسابيع.',
    defaultNotesAr: 'تحفيز الكولاجين وتقليص المسام وعلاج آثار الندبات السطحية',
    defaultPoints: [
      { x: 38, y: 56, doseFraction: 0.5, labelSuffixAr: 'نضارة ومسام يمين' },
      { x: 62, y: 56, doseFraction: 0.5, labelSuffixAr: 'نضارة ومسام يسار' }
    ]
  },
  {
    id: 'amber_jalupro',
    labelAr: 'إبرة العنبر / جالوبرو للنضارة الملكية (Royal Glow Booster)',
    labelEn: 'Instant dewy radiance, fine wrinkle smoothing & amino-acid collagen boost',
    category: 'skinbooster',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Syringe',
    defaultMaterial: 'جالوبرو سوبر هايدرو / إبرة العنبر (Jalupro Super Hydro / Amber)',
    anatomicalLayerAr: 'نقاط الأربطة الداعمة للوجه (6+1 Ligament Bio-Points)',
    overdoseRiskAr: 'الجرعة القياسية الآمنة هي إبرة إلى إبرتين كحد أقصى في الجلسة.',
    defaultNotesAr: 'تغذية الأربطة الداعمة ومنح البشرة لمعة صحية فورية',
    defaultPoints: [
      { x: 36, y: 60, doseFraction: 0.5 },
      { x: 64, y: 60, doseFraction: 0.5 }
    ]
  },

  // 5. Non-Surgical Thread Lift (Threads)
  {
    id: 'midface_threads',
    labelAr: 'خيوط شد الوجه والوجنتين (Midface Thread Lift)',
    labelEn: 'Non-surgical vector thread lift of sagging midface, cheeks and nasolabial folds',
    category: 'threads',
    defaultDose: 4,
    recommendedMin: 4,
    recommendedMax: 6,
    maxSafeSingleSession: 8,
    unit: 'Threads',
    defaultMaterial: 'خيوط شد تجميلية قابلة للذوبان (PDO / PCL Barbed Cog Threads)',
    anatomicalLayerAr: 'طبقة الدهون تحت الجلد فوق اللفافة العضلية (Subdermal SMAS Layer)',
    overdoseRiskAr:
      'تجاوز 8 خيوط شد في منتصف الوجه بالجلسة الواحدة يرفع خطر عدم التماثل أو تغير ملمس الجلد (Dimpling).',
    defaultNotesAr: 'خيطان في كل جانب لرفع الوجنة وتخفيف طية الابتسامة باتجاه القوس الوجني',
    defaultVectors: [
      { startX: 41, startY: 63, endX: 29, endY: 48, threadsCount: 2 },
      { startX: 59, startY: 63, endX: 71, endY: 48, threadsCount: 2 }
    ]
  },
  {
    id: 'jawline_threads',
    labelAr: 'خيوط تحديد الفك وشد الترهل السفلي (Jawline Threads)',
    labelEn: 'Tighten lower face jowls and sharpen jawline contour using lifting threads',
    category: 'threads',
    defaultDose: 4,
    recommendedMin: 4,
    recommendedMax: 6,
    maxSafeSingleSession: 8,
    unit: 'Threads',
    defaultMaterial: 'خيوط نحت وشد الفك (PCL / PLLA Molding Cog Threads)',
    anatomicalLayerAr: 'تحت الجلد على امتداد خط الفك السفلي (Subcutaneous Mandibular Vector)',
    overdoseRiskAr:
      'تجاوز 8 خيوط في الفك السفلي بجلسة واحدة قد يسبب شداً مفرطاً أو تكتلاً عند زاوية الفك.',
    defaultNotesAr: 'شد الترهل أسفل الخد (Jowls) باتجاه زاوية الفك والأذن',
    defaultVectors: [
      { startX: 41, startY: 76, endX: 27, endY: 65, threadsCount: 2 },
      { startX: 59, startY: 76, endX: 73, endY: 65, threadsCount: 2 }
    ]
  },
  {
    id: 'fox_eye_threads',
    labelAr: 'خيوط سحب العين والحاجب (Fox / Cat Eye Lift)',
    labelEn: 'Subtle upward lateral brow and temple lift using PDO threads',
    category: 'threads',
    defaultDose: 2,
    recommendedMin: 2,
    recommendedMax: 4,
    maxSafeSingleSession: 4,
    unit: 'Threads',
    defaultMaterial: 'خيوط رفع الحاجب والصدغ (PDO Cannula Threads)',
    anatomicalLayerAr: 'اللفافة الصدغية السطحية (Superficial Temporal Fascia)',
    overdoseRiskAr:
      'تجاوز 4 خيوط في منطقة الصدغ والحاجب يؤدي إلى مظهر مسحوب غير طبيعي وضغط على الفرع الصدغي.',
    defaultNotesAr: 'خيط إلى خيطين في كل جانب لرفع ذيل الحاجب وسحب منطقة الصدغ',
    defaultVectors: [
      { startX: 35, startY: 34, endX: 25, endY: 23, threadsCount: 1 },
      { startX: 65, startY: 34, endX: 75, endY: 23, threadsCount: 1 }
    ]
  },
  {
    id: 'neck_threads',
    labelAr: 'خيوط شد الرقبة والغلوغ (Neck Tightening Threads)',
    labelEn: 'Tighten loose submental skin and smooth horizontal neck laxity',
    category: 'threads',
    defaultDose: 4,
    recommendedMin: 4,
    recommendedMax: 6,
    maxSafeSingleSession: 8,
    unit: 'Threads',
    defaultMaterial: 'خيوط شد الرقبة (PDO / PCL Neck Lift & Mono Mesh Threads)',
    anatomicalLayerAr: 'تحت الجلد السطحي فوق العضلة الجلدية للعنق (Subdermal Supraplatysmal)',
    overdoseRiskAr:
      'جلد الرقبة رقيق؛ تجاوز 8 خيوط شد قد يجعل مسار الخيط مرئياً تحت الجلد.',
    defaultNotesAr: 'شد الجلد المترهل تحت الذقن باتجاه خلف الأذن (الزاوية الرقبية الذقنية)',
    defaultVectors: [
      { startX: 46, startY: 86, endX: 30, endY: 77, threadsCount: 2 },
      { startX: 54, startY: 86, endX: 70, endY: 77, threadsCount: 2 }
    ]
  },

  // 6. Lipolysis / Fat Dissolving Injections (Vial)
  {
    id: 'double_chin_lipo',
    labelAr: 'إبر إذابة دهون اللغلوغ (Submental Double Chin Lipolysis)',
    labelEn: 'Dissolve submental double-chin fat pad for a clean, sculpted cervicomental angle',
    category: 'lipolysis',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'إبر إذابة الدهون (Deoxycholic Acid / LemonBottle / Aqualyx)',
    anatomicalLayerAr: 'الطبقة الدهنية أمام العضلة الجلدية للعنق (Pre-platysmal Submental Fat)',
    overdoseRiskAr:
      'تجاوز أمبولتين في اللغلوغ بالجلسة الواحدة يسبب تورماً شديداً وخطر تهيج العصب الفكي الهامشي.',
    defaultNotesAr: 'توزيع شبكي كل 1 سم في الدهون تحت الذقن لإبراز زاوية الفك والرقبة',
    defaultPoints: [
      { x: 46, y: 84, doseFraction: 0.34, labelSuffixAr: 'اللغلوغ يمين' },
      { x: 50, y: 85.5, doseFraction: 0.33, labelSuffixAr: 'مركز اللغلوغ' },
      { x: 54, y: 84, doseFraction: 0.33, labelSuffixAr: 'اللغلوغ يسار' }
    ]
  },
  {
    id: 'jowl_lipo',
    labelAr: 'إذابة دهون أسفل الخد وتحديد الفك (Lower Jowl Lipolysis)',
    labelEn: 'Reduce heavy lower-cheek/jowl fat pockets to reveal a slimmer facial contour',
    category: 'lipolysis',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 1,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'محلول إذابة الدهون الموضعية للوجه (Facial Lipolysis Complex)',
    anatomicalLayerAr: 'الجيب الدهني السفلي السطحي للخد (Superficial Jowl Fat Compartment)',
    overdoseRiskAr:
      'تجاوز أمبولتين في أسفل الخدين قد يسبب ترهلاً جلدياً أو عدم انتظام في خط الفك.',
    defaultNotesAr: 'حقن موضعي دقيق لتخفيف ثقل أسفل الخدين وإبراز خط الفك',
    defaultPoints: [
      { x: 38, y: 73, doseFraction: 0.5, labelSuffixAr: 'أسفل الخد يمين' },
      { x: 62, y: 73, doseFraction: 0.5, labelSuffixAr: 'أسفل الخد يسار' }
    ]
  },
  {
    id: 'nose',
    labelAr: 'كنتور وتقويم الأنف اللاجراحي (Liquid Rhinoplasty)',
    labelEn: 'Non-surgical liquid rhinoplasty dorsal bridge straightening & subtle tip refinement',
    category: 'filler',
    defaultDose: 0.5,
    recommendedMin: 0.3,
    recommendedMax: 0.6,
    maxSafeSingleSession: 0.8,
    unit: 'cc',
    defaultMaterial: 'فيلر عالي التماسك للأنف (High G-Prime Structural HA)',
    anatomicalLayerAr: 'فوق السمحاق العظمي والغضروفي على خط الوسط (Midline Supraperiosteal)',
    overdoseRiskAr:
      'منطقة وعائية عالية الحساسية؛ تجاوز 0.8 مل في الأنف يرفع خطر انضغاط الأوعية الأنفية؛ يُحقن بكميات ميكروية على خط الوسط حصراً.',
    defaultNotesAr: 'حقن دقيق على خط الوسط لاستقامة جسر الأنف ورفع بسيط للأرنبة',
    defaultPoints: [
      { x: 50, y: 44, doseFraction: 0.5, labelSuffixAr: 'جسر الأنف العلوي (Radix)' },
      { x: 50, y: 52, doseFraction: 0.5, labelSuffixAr: 'أرنبة الأنف (Nasal Tip)' }
    ]
  }
];

export type PatientGender = 'female' | 'male';

export const MALE_FACIAL_ZONES: ZoneOption[] = [
  // 1. Male Structural Fillers (Masculine Bone Architecture)
  {
    id: 'jawline',
    labelAr: 'تكساس الرجالي ونحت الفك العريض (Masculine Texas Jawline)',
    labelEn:
      'Visible masculine Texas jawline skeletal widening: flare left and right lateral mandibular gonial angles outward by 15-20%, carve a razor-sharp 90-degree jawbone border and chiseled sub-cheek contour shadow from ear to chin',
    category: 'filler',
    defaultDose: 2.5,
    recommendedMin: 2.0,
    recommendedMax: 4.0,
    maxSafeSingleSession: 5.0,
    unit: 'cc',
    defaultMaterial: 'فيلر هيكلي فائق الكثافة للفك الرجالي (Ultra G-Prime Volux / Defyne)',
    anatomicalLayerAr: 'زاوية الفك العظمية (Gonial Angle) وامتداد الفك السفلي بالكانيولا تحت اللحية',
    overdoseRiskAr:
      'تجاوز 5.0 مل في الفك الرجالي بجلسة واحدة قد يسبب ثقلاً مفرطاً في الأنسجة؛ يُفضل التوزيع المتناظر بين زاوية الفك وخط الفك.',
    defaultNotesAr:
      'تعريض زاوية الفك الرجالي بزاوية حادة 90 درجة وإبراز خط الفك العريض مع الحفاظ التام على بصيلات اللحية',
    defaultPoints: [
      { x: 25, y: 69, doseFraction: 0.3, labelSuffixAr: 'زاوية الفك الرجالي يمين (Gonial)' },
      { x: 35, y: 76.5, doseFraction: 0.2, labelSuffixAr: 'جسم الفك السفلي يمين' },
      { x: 75, y: 69, doseFraction: 0.3, labelSuffixAr: 'زاوية الفك الرجالي يسار (Gonial)' },
      { x: 65, y: 76.5, doseFraction: 0.2, labelSuffixAr: 'جسم الفك السفلي يسار' }
    ]
  },
  {
    id: 'chin',
    labelAr: 'نحت الذقن المربع الرجالي (Square Masculine Chin)',
    labelEn:
      'Visible masculine square chin skeletal augmentation: widen the anterior bony chin pad laterally into a broader, stronger square menton with defined bone highlight and firm lower-jaw balance (strictly non-pointed and zero chin hair lengthening)',
    category: 'filler',
    defaultDose: 1.5,
    recommendedMin: 1.0,
    recommendedMax: 2.5,
    maxSafeSingleSession: 3.0,
    unit: 'cc',
    defaultMaterial: 'فيلر عظمي عالي التماسك (Structural Chin HA - Volux)',
    anatomicalLayerAr: 'عميق فوق السمحاق العظمي في نقطتي الذقن الأمامية الجانبية (Bilateral Menton)',
    overdoseRiskAr:
      'تجاوز 3.0 مل في الذقن بجلسة واحدة يرفع خطر الضغط الوعائي على الشريان الذقني.',
    defaultNotesAr:
      'حقن في نقطتين متوازيتين بعرض قاعدة الأنف لمنح الذقن شكلاً مربعاً رجولياً قوياً وتجنب الذقن المدبب الأنثوي',
    defaultPoints: [
      { x: 46, y: 81, doseFraction: 0.5, labelSuffixAr: 'الزاوية الأمامية للذقن المربع يمين' },
      { x: 54, y: 81, doseFraction: 0.5, labelSuffixAr: 'الزاوية الأمامية للذقن المربع يسار' }
    ]
  },
  {
    id: 'tear_trough',
    labelAr: 'علاج الهالات وتجويف تحت العين للرجال (Male Tear Trough)',
    labelEn:
      'Visible male under-eye tear trough correction: fill deep sunken under-eye hollows, smooth lower-eyelid bags, and erase tired dark orbital shadows for a flat, rested lower-lid contour',
    category: 'filler',
    defaultDose: 0.8,
    recommendedMin: 0.5,
    recommendedMax: 1.0,
    maxSafeSingleSession: 1.2,
    unit: 'cc',
    defaultMaterial: 'فيلر منخفض الاسترطاب لتحت العين (Low-Hygroscopic Redensity II)',
    anatomicalLayerAr: 'عميق فوق السمحاق تحت العضلة الدويرية العينية بالكانيولا 25G',
    overdoseRiskAr:
      'تجاوز 1.2 مل تحت العين لدى الرجال يسبب انتفاخاً مائياً (Malar Edema)؛ يُفضل الحقن المحافظ العميق.',
    defaultNotesAr:
      'إزالة مظهر الإرهاق والتجويف الغائر تحت العين مع الحفاظ على المظهر الرجالي الطبيعي للجفن السفلي',
    defaultPoints: [
      { x: 39.5, y: 46.5, doseFraction: 0.5, labelSuffixAr: 'الميزاب الدمعي الرجالي يمين' },
      { x: 60.5, y: 46.5, doseFraction: 0.5, labelSuffixAr: 'الميزاب الدمعي الرجالي يسار' }
    ]
  },
  {
    id: 'cheeks',
    labelAr: 'الدعم الهيكلي الجانبي للوجنة (Male Lateral Zygoma)',
    labelEn:
      'Visible masculine lateral zygomatic arch bone definition: project high outer cheekbone arches laterally and sculpt a chiseled sub-malar contour shadow without rounding the front apple-cheeks',
    category: 'filler',
    defaultDose: 1.4,
    recommendedMin: 1.0,
    recommendedMax: 2.0,
    maxSafeSingleSession: 2.6,
    unit: 'cc',
    defaultMaterial: 'فيلر دعامة عظمية (High G-Prime Structural HA)',
    anatomicalLayerAr: 'عميق على القوس الوجني الجانبي فقط (Lateral Zygomatic Arch CK1)',
    overdoseRiskAr:
      'يُمنع الحقن في تفاحة الخد الأمامية لدى الرجال لتفادي استدارة الوجه؛ يقتصر الحقن على القوس الوجني الجانبي.',
    defaultNotesAr:
      'دعم عظمي جانبي على نقاط CK1 لشد منتصف الوجه المرهق دون أي تكوير أو امتلاء أنثوي في الخد',
    defaultPoints: [
      { x: 29, y: 51, doseFraction: 0.5, labelSuffixAr: 'القوس الوجني الجانبي يمين' },
      { x: 71, y: 51, doseFraction: 0.5, labelSuffixAr: 'القوس الوجني الجانبي يسار' }
    ]
  },
  {
    id: 'nasolabial',
    labelAr: 'تخفيف طيات الابتسامة العميقة للرجال (Male Nasolabial)',
    labelEn:
      'Visible male nasolabial fold reduction: fill and smooth deep nasolabial smile-line grooves and pyriform fossa shadows by 75%',
    category: 'filler',
    defaultDose: 1.2,
    recommendedMin: 0.8,
    recommendedMax: 2.0,
    maxSafeSingleSession: 2.4,
    unit: 'cc',
    defaultMaterial: 'فيلر مرن عالي التحمل للحركة (Dynamic Structural HA)',
    anatomicalLayerAr: 'الحفرة الكمثرية العميقة والأدمة العميقة بالكانيولا',
    overdoseRiskAr:
      'تجاوز 2.4 مل قد يثقل حركة الشفة العليا والشارب؛ يُنصح بتخفيف العمق بنسبة 70% للحفاظ على الهيبة الرجالية.',
    defaultNotesAr: 'دعم قاعدة الطية الأنفية الشفوية مع الحفاظ التام على كثافة الشارب واللحية',
    defaultPoints: [
      { x: 42, y: 61, doseFraction: 0.5, labelSuffixAr: 'قاعدة الطية الأنفية يمين' },
      { x: 58, y: 61, doseFraction: 0.5, labelSuffixAr: 'قاعدة الطية الأنفية يسار' }
    ]
  },
  {
    id: 'nose',
    labelAr: 'استقامة جسر الأنف الرجالي (Male Liquid Rhinoplasty)',
    labelEn:
      'Visible masculine liquid rhinoplasty: straighten the dorsal nasal bridge and smooth any nasal bump into a straight 90-95 degree masculine nasal profile',
    category: 'filler',
    defaultDose: 0.6,
    recommendedMin: 0.4,
    recommendedMax: 0.8,
    maxSafeSingleSession: 1.0,
    unit: 'cc',
    defaultMaterial: 'فيلر عالي التماسك لجسر الأنف (High G-Prime HA)',
    anatomicalLayerAr: 'فوق السمحاق العظمي على خط الوسط لجسر الأنف',
    overdoseRiskAr:
      'منطقة عالية الحساسية وعائياً؛ يُمنع رفع أرنبة الأنف بزاوية منفرجة لدى الرجال للحفاظ على استقامة الأنف الرجالي.',
    defaultNotesAr: 'تمويه تحدب جسر الأنف والحفاظ على زاوية أنفية شفوية رجالية مستقيمة (90°-95°)',
    defaultPoints: [
      { x: 50, y: 43.5, doseFraction: 0.6, labelSuffixAr: 'جسر الأنف العلوي (Radix)' },
      { x: 50, y: 51.5, doseFraction: 0.4, labelSuffixAr: 'استقامة ظهر الأنف (Dorsum)' }
    ]
  },
  {
    id: 'lips',
    labelAr: 'ترطيب وتجديد طبيعي للشفاه الرجالية (Male Lip Hydration)',
    labelEn:
      'Subtle natural male lip hydration: smooth dry vertical lip cracks into healthy matte masculine lips with zero plumping and zero gloss',
    category: 'filler',
    defaultDose: 0.5,
    recommendedMin: 0.3,
    recommendedMax: 0.6,
    maxSafeSingleSession: 0.8,
    unit: 'cc',
    defaultMaterial: 'فيلر ترطيب مائي خفيف غير نافخ (Skinbooster / Ultra-Soft HA)',
    anatomicalLayerAr: 'ترطيب سطحي دقيق داخل الشفة دون تحديد الحواف الوردية أو قوس كيوبيد',
    overdoseRiskAr:
      'تجاوز 0.8 مل أو حقن الحدود الوردية لدى الرجال يعطي مظهراً أنثوياً غير مرغوب؛ يقتصر الإجراء على الترطيب العلاجي فقط.',
    defaultNotesAr:
      'ترطيب علاجي غير مرئي للشفاه الجافة أو المتشققة دون أي زيادة في الحجم أو تقليب للشفة',
    defaultPoints: [
      { x: 47, y: 68, doseFraction: 0.5, labelSuffixAr: 'ترطيب الشفة يمين' },
      { x: 53, y: 68, doseFraction: 0.5, labelSuffixAr: 'ترطيب الشفة يسار' }
    ]
  },

  // 2. Male Botulinum Toxin ("Brotox" — High Muscle Mass & Flat Horizontal Brow Guardrail)
  {
    id: 'forehead',
    labelAr: 'بوتوكس الجبهة للعضلات القوية (Male Frontalis Brotox)',
    labelEn:
      'Visible male forehead Brotox smoothing: completely erase horizontal forehead creases and deep wrinkles while keeping flat horizontal masculine eyebrows (zero brow arch lift)',
    category: 'botox',
    defaultDose: 20,
    recommendedMin: 16,
    recommendedMax: 28,
    maxSafeSingleSession: 36,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A - Brotox Protocol)',
    anatomicalLayerAr: 'داخل العضلة الجبهية القوية بتوزيع أفقي متوازن يمنع تقوس الحاجب',
    overdoseRiskAr:
      'عضلة الجبهة لدى الرجال أقوى وأعرض؛ يجب توزيع الوحدات أفقياً فوق ذيل الحاجب أيضاً لمنع ارتفاع الحاجب الشيطاني أو الأنثوي (Spock / Feminine Arch).',
    defaultNotesAr:
      'جرعة رجالية للعضلات القوية مع تثبيت استقامة الحاجب الأفقي الرجالي ومنع رفعه تماماً',
    defaultPoints: [
      { x: 34, y: 24.5, doseFraction: 0.2, labelSuffixAr: 'تثبيت فوق ذيل الحاجب يمين' },
      { x: 42, y: 23.5, doseFraction: 0.3, labelSuffixAr: 'الجبهة الوسطى يمين' },
      { x: 58, y: 23.5, doseFraction: 0.3, labelSuffixAr: 'الجبهة الوسطى يسار' },
      { x: 66, y: 24.5, doseFraction: 0.2, labelSuffixAr: 'تثبيت فوق ذيل الحاجب يسار' }
    ]
  },
  {
    id: 'glabella',
    labelAr: 'بوتوكس العبسة 11 القوية للرجال (Male Glabella 11s)',
    labelEn:
      'Visible male glabellar 11s frown-line erasing: completely smooth the deep vertical frown lines and creases between the eyebrows while keeping flat masculine brows',
    category: 'botox',
    defaultDose: 24,
    recommendedMin: 20,
    recommendedMax: 30,
    maxSafeSingleSession: 38,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A - High-Mass Corrugator)',
    anatomicalLayerAr: 'عضلات العبسة الكثيفة لدى الرجال (Procerus & Heavy Corrugator Supercilii)',
    overdoseRiskAr:
      'تتطلب عضلة العبسة الرجالية جرعة أعلى من النساء (20-30 وحدة)، مع عدم تجاوز 38 وحدة لتفادي ثقل الجفن.',
    defaultNotesAr: '5 إلى 7 نقاط حقن عميقة في عضلات التقطيب القوية لإزالة مظهر الغضب والتجهم',
    defaultPoints: [
      { x: 50, y: 34.5, doseFraction: 0.24, labelSuffixAr: 'عضلة Procerus المركزية' },
      { x: 45, y: 33.5, doseFraction: 0.19, labelSuffixAr: 'Corrugator انسي يمين' },
      { x: 40.5, y: 33, doseFraction: 0.19, labelSuffixAr: 'Corrugator وحشي يمين' },
      { x: 55, y: 33.5, doseFraction: 0.19, labelSuffixAr: 'Corrugator انسي يسار' },
      { x: 59.5, y: 33, doseFraction: 0.19, labelSuffixAr: 'Corrugator وحشي يسار' }
    ]
  },
  {
    id: 'crows_feet',
    labelAr: 'تجاعيد حول العين الرجالية (Male Crow’s Feet)',
    labelEn:
      'Visible male crow’s feet wrinkle smoothing: erase deep radiating lateral eye creases at the outer corners of both eyes',
    category: 'botox',
    defaultDose: 18,
    recommendedMin: 14,
    recommendedMax: 24,
    maxSafeSingleSession: 30,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'سطحي تحت الجلد في الجزء الوحشي للعضلة الدويرية العينية',
    overdoseRiskAr:
      'يُفضل تخفيف التجاعيد بنسبة 80% لدى الرجال مع إبقاء حركة ابتسامة العين طبيعية وغير متجمدة.',
    defaultNotesAr: '3 نقاط على كل جانب لتخفيف خطوط الابتسامة حول العين دون تجميد مفرط',
    defaultPoints: [
      { x: 30.5, y: 40, doseFraction: 0.25 },
      { x: 29.5, y: 44, doseFraction: 0.25 },
      { x: 69.5, y: 40, doseFraction: 0.25 },
      { x: 70.5, y: 44, doseFraction: 0.25 }
    ]
  },
  {
    id: 'masseter',
    labelAr: 'علاج الجز على الأسنان وعضلة الفك (Male Bruxism Masseter)',
    labelEn:
      'Visible male masseter muscle reduction: reduce bulky lateral lower-jaw muscle hypertrophy while maintaining a strong masculine jawline contour',
    category: 'botox',
    defaultDose: 40,
    recommendedMin: 30,
    recommendedMax: 50,
    maxSafeSingleSession: 60,
    unit: 'Units',
    defaultMaterial: 'بوتوكس (Botulinum Toxin Type A)',
    anatomicalLayerAr: 'عميق داخل العضلة الماضغة السفلية ضمن منطقة الأمان',
    overdoseRiskAr:
      'يُراعى لدى الرجال عدم تنحيف الفك بشكل مفرط (V-Shape) بل الاكتفاء بعلاج التضخم المرضي والجز على الأسنان.',
    defaultNotesAr: 'إرخاء علاجي للعضلة الماضغة لتخفيف ألم المفصل الصدغي مع الحفاظ على عرض الفك الرجالي',
    defaultPoints: [
      { x: 28, y: 65, doseFraction: 0.5, labelSuffixAr: 'العضلة الماضغة يمين' },
      { x: 72, y: 65, doseFraction: 0.5, labelSuffixAr: 'العضلة الماضغة يسار' }
    ]
  },

  // 3. Male Lipolysis / Double Chin Sculpting
  {
    id: 'double_chin_lipo',
    labelAr: 'إذابة دهون اللغلوغ وتحديد الرقبة للرجال (Male Submental Lipolysis)',
    labelEn:
      'Visible male submental double-chin lipolysis: dissolve and tighten submental fullness under the chin and jaw to carve a deep, sharp cervicomental neck shadow',
    category: 'lipolysis',
    defaultDose: 2,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 3,
    unit: 'Vial',
    defaultMaterial: 'إبر إذابة الدهون المركزة للرجال (Deoxycholic Acid / Kybella / LemonBottle)',
    anatomicalLayerAr: 'الطبقة الدهنية تحت الذقن أمام العضلة الجلدية للعنق (Pre-platysmal Fat)',
    overdoseRiskAr:
      'تجاوز 3 أمبولات في الجلسة الواحدة يرفع خطر التورم الموضعي وتهيج العصب الفكي الهامشي.',
    defaultNotesAr:
      'نحت الدهون تحت الذقن وأسفل اللحية لإبراز الزاوية الحادة بين الفك والرقبة (Athletic Neck Angle)',
    defaultPoints: [
      { x: 45, y: 84, doseFraction: 0.33, labelSuffixAr: 'اللغلوغ يمين' },
      { x: 50, y: 85.5, doseFraction: 0.34, labelSuffixAr: 'مركز اللغلوغ' },
      { x: 55, y: 84, doseFraction: 0.33, labelSuffixAr: 'اللغلوغ يسار' }
    ]
  },

  // 4. Male Skinboosters, Pores & Anti-Fatigue Brightening
  {
    id: 'salmon_exosomes',
    labelAr: 'إبر النضارة وتصغير المسام والندبات للرجال (Male Pore & Scar Booster)',
    labelEn:
      'Visible male pore & scar refinement: visibly shrink enlarged facial pores, smooth post-acne roughness, and restore a clean matte masculine skin complexion',
    category: 'skinbooster',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Syringe',
    defaultMaterial: 'ريجوران سلمون DNA / إكسوزوم للرجال (Rejuran Healer / Exosomes)',
    anatomicalLayerAr: 'الأدمة المتوسطة في مناطق المسام الواسعة والوجنتين فوق خط اللحية',
    overdoseRiskAr: 'الجرعة القياسية الآمنة هي إبرة إلى إبرتين في الجلسة الواحدة.',
    defaultNotesAr:
      'تقليص المسام الواسعة لدى الرجال وعلاج آثار حب الشباب مع الحفاظ على ملمس بشرة رجالي غير لامع (Matte Finish)',
    defaultPoints: [
      { x: 38, y: 55, doseFraction: 0.5, labelSuffixAr: 'منطقة المسام يمين' },
      { x: 62, y: 55, doseFraction: 0.5, labelSuffixAr: 'منطقة المسام يسار' }
    ]
  },
  {
    id: 'profhilo_bap',
    labelAr: 'إبرة البروفايلو لشد وإرهاق البشرة الرجالية (Male Profhilo BAP)',
    labelEn:
      'Visible male bio-remodeling skin tightening: firm lax mid-and-lower facial skin and restore rested dermal tightness with a natural matte finish',
    category: 'skinbooster',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Syringe',
    defaultMaterial: 'بروفايلو (Profhilo H+L Bio-Remodeling 2ml)',
    anatomicalLayerAr: 'الأدمة العميقة بتقنية النقاط الخمس الحيوية (BAP Technique)',
    overdoseRiskAr: 'إبرة واحدة (2ml) للوجه وإبرة للرقبة كحد أقصى في الجلسة.',
    defaultNotesAr: 'شد البشرة المجهدة وتحفيز الإيلاستين والكولاجين دون تغيير أبعاد الوجه',
    defaultPoints: [
      { x: 33, y: 50, doseFraction: 0.25, labelSuffixAr: 'BAP الوجنة يمين' },
      { x: 31, y: 63, doseFraction: 0.25, labelSuffixAr: 'BAP أمام الأذن يمين' },
      { x: 67, y: 50, doseFraction: 0.25, labelSuffixAr: 'BAP الوجنة يسار' },
      { x: 69, y: 63, doseFraction: 0.25, labelSuffixAr: 'BAP أمام الأذن يسار' }
    ]
  },
  {
    id: 'dark_circles_meso',
    labelAr: 'إبر تفتيح الهالات السوداء والإرهاق للرجال (Male Dark Circles Meso)',
    labelEn:
      'Visible male under-eye dark circle brightening: clear dark vascular and pigmented under-eye rings and tired eye shadows',
    category: 'pigmentation',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'ميزوثيرابي الهالات ومضادات الأكسدة (Caffeine + Peptides + Tranexamic)',
    anatomicalLayerAr: 'أدمي سطحي دقيق حول المحجر السفلي للعين',
    overdoseRiskAr: 'يُنصح بعدم تجاوز أمبولتين في الجلسة لتفادي الكدمات حول العين.',
    defaultNotesAr: 'علاج الهالات الداكنة الناتجة عن السهر والإجهاد وتحسين الدورة الدموية تحت العين',
    defaultPoints: [
      { x: 39, y: 45, doseFraction: 0.5, labelSuffixAr: 'تفتيح تحت العين يمين' },
      { x: 61, y: 45, doseFraction: 0.5, labelSuffixAr: 'تفتيح تحت العين يسار' }
    ]
  },
  {
    id: 'tone_unification',
    labelAr: 'توحيد لون البشرة وآثار الشمس للرجال (Male Sun-Spot & Tone Meso)',
    labelEn:
      'Visible male skin tone unification: clear sun-induced hyperpigmentation and uneven blotchiness on forehead and upper cheeks',
    category: 'pigmentation',
    defaultDose: 1,
    recommendedMin: 1,
    recommendedMax: 2,
    maxSafeSingleSession: 2,
    unit: 'Vial',
    defaultMaterial: 'كوكتيل الترانيكساميك والجلوتاثيون للرجال',
    anatomicalLayerAr: 'أدمي سطحي في مناطق التصبغ الشمسي',
    overdoseRiskAr: 'أمبولتان كحد أقصى في الجلسة الواحدة.',
    defaultNotesAr: 'إزالة التصبغات الشمسية وتوحيد لون الجبهة وأعلى الوجنتين',
    defaultPoints: [
      { x: 36, y: 52, doseFraction: 0.5, labelSuffixAr: 'أعلى الوجنة يمين' },
      { x: 64, y: 52, doseFraction: 0.5, labelSuffixAr: 'أعلى الوجنة يسار' }
    ]
  },

  // 5. Male Thread Lifting (Heavy Mandibular & Neck Vectors)
  {
    id: 'jawline_threads',
    labelAr: 'خيوط نحت وشد خط الفك الرجالي (Male Jawline Cog Threads)',
    labelEn:
      'Visible male jawline thread lift: mechanically lift lower-face jowl laxity upward and backward to carve a sharp masculine mandibular jawline border',
    category: 'threads',
    defaultDose: 4,
    recommendedMin: 4,
    recommendedMax: 6,
    maxSafeSingleSession: 8,
    unit: 'Threads',
    defaultMaterial: 'خيوط شد الفك الثقيلة للرجال (Heavy PCL / PDO Molding Cogs)',
    anatomicalLayerAr: 'تحت الجلد فوق طبقة SMAS على امتداد خط الفك السفلي',
    overdoseRiskAr: 'تجاوز 8 خيوط في الفك السفلي بجلسة واحدة قد يسبب شداً غير متناظر.',
    defaultNotesAr: 'سحب الترهل السفلي باتجاه زاوية الفك لإبراز حدة الفك الرجالي',
    defaultVectors: [
      { startX: 41, startY: 76, endX: 26, endY: 65, threadsCount: 2 },
      { startX: 59, startY: 76, endX: 74, endY: 65, threadsCount: 2 }
    ]
  },
  {
    id: 'neck_threads',
    labelAr: 'خيوط شد الرقبة والغلوغ للرجال (Male Neck Tightening Threads)',
    labelEn:
      'Visible male neck thread tightening: tighten loose submental neck skin for a crisp masculine cervicomental angle',
    category: 'threads',
    defaultDose: 4,
    recommendedMin: 4,
    recommendedMax: 6,
    maxSafeSingleSession: 8,
    unit: 'Threads',
    defaultMaterial: 'خيوط شد الرقبة (PDO / PCL Submental Mesh & Cog Threads)',
    anatomicalLayerAr: 'تحت الجلد فوق العضلة الجلدية للعنق (Subdermal Supraplatysmal)',
    overdoseRiskAr: 'الحد الآمن 8 خيوط في الجلسة الواحدة.',
    defaultNotesAr: 'شد الجلد المترهل تحت الذقن باتجاه خلف الأذن',
    defaultVectors: [
      { startX: 46, startY: 86, endX: 30, endY: 77, threadsCount: 2 },
      { startX: 54, startY: 86, endX: 70, endY: 77, threadsCount: 2 }
    ]
  }
];

interface ClinicalPreset {
  id: string;
  labelAr: string;
  descAr: string;
  zones: string[];
}

const CLINICAL_PRESETS: ClinicalPreset[] = [
  {
    id: 'glass_glow',
    labelAr: 'بروتوكول التفتيح والنضارة الزجاجية',
    descAr: 'تفتيح الهالات والكلف + بروفايلو + إبر السلمون',
    zones: ['dark_circles_meso', 'melasma_cheeks', 'profhilo_bap', 'salmon_exosomes']
  },
  {
    id: 'sculpt_lift',
    labelAr: 'بروتوكول الشد وتحديد اللغلوغ والفك',
    descAr: 'إذابة اللغلوغ + خيوط شد الوجه والفك + فيلر الذقن والفك',
    zones: ['double_chin_lipo', 'midface_threads', 'jawline_threads', 'jawline', 'chin']
  },
  {
    id: 'classic_injectables',
    labelAr: 'بروتوكول الفيلر والبوتوكس الكلاسيكي',
    descAr: 'الشفاه والخدود + بوتوكس الجبهة والعبسة وحول العين',
    zones: ['lips', 'cheeks', 'forehead', 'glabella', 'crows_feet']
  },
  {
    id: 'full_rejuvenation',
    labelAr: 'بروتوكول التجديد الشامل (360° Clinic)',
    descAr: 'فيلر + بوتوكس + تفتيح التصبغات + بروفايلو + إذابة اللغلوغ',
    zones: [
      'lips',
      'cheeks',
      'jawline',
      'glabella',
      'forehead',
      'dark_circles_meso',
      'tone_unification',
      'profhilo_bap',
      'double_chin_lipo'
    ]
  }
];

const MALE_CLINICAL_PRESETS: ClinicalPreset[] = [
  {
    id: 'male_texas_jaw',
    labelAr: 'بروتوكول تكساس الرجالي والذقن المربع',
    descAr: 'نحت الفك العريض 90° + الذقن المربع + إذابة اللغلوغ مع حماية اللحية',
    zones: ['jawline', 'chin', 'double_chin_lipo']
  },
  {
    id: 'male_brotox_upper',
    labelAr: 'بروتوكول البوتوكس الرجالي (Brotox)',
    descAr: 'بوتوكس العضلات القوية للجبهة والعبسة 11 وحول العين مع تثبيت الحاجب الأفقي',
    zones: ['forehead', 'glabella', 'crows_feet']
  },
  {
    id: 'male_ceo_refresh',
    labelAr: 'بروتوكول إزالة الإرهاق والمسام للرجال',
    descAr: 'علاج تجويف وهالات تحت العين + إبر السلمون للمسام + بروفايلو للشد',
    zones: ['tear_trough', 'dark_circles_meso', 'salmon_exosomes', 'profhilo_bap']
  },
  {
    id: 'male_360_executive',
    labelAr: 'التجديد الهيكلي الرجالي الشامل (Executive 360°)',
    descAr: 'تكساس والذقن المربع + اللغلوغ + بوتوكس الجبهة والعبسة + تحت العين والمسام',
    zones: [
      'jawline',
      'chin',
      'double_chin_lipo',
      'forehead',
      'glabella',
      'tear_trough',
      'salmon_exosomes'
    ]
  }
];

type IntensityLevel = 'subtle' | 'balanced' | 'defined';

const INTENSITY_CONFIG: Record<
  IntensityLevel,
  { labelAr: string; subAr: string; promptDesc: string; multiplier: number }
> = {
  subtle: {
    labelAr: 'طبيعي واضح',
    subAr: 'تحسين ملحوظ وناعم',
    promptDesc:
      'Clear, visibly refreshing clinical enhancement (100% noticeable volume restoration, cleanly relaxed expression lines, brighter under-eyes, and crisp contour refreshment without being timid or invisible).',
    multiplier: 1.0
  },
  balanced: {
    labelAr: 'بارز متناسق (125%)',
    subAr: 'امتلاء ونحت واضح ومبهر',
    promptDesc:
      'Bold, unmistakable 125% luxury clinic harmonization (clearly fuller sculpted lips & cheekbones, razor-sharp chiseled jawline/Texas contour, 90% smoothed wrinkles & smile folds, vividly brightened rested under-eyes, and taut submental definition—distinctly stronger than conservative retouching while remaining 100% photorealistic).',
    multiplier: 1.25
  },
  defined: {
    labelAr: 'قوي ومحدد (125%+)',
    subAr: 'أعلى وضوح للفلر والبوتوكس والتكساس',
    promptDesc:
      'HIGH-IMPACT 125%+ SCULPTED LUXURY CLINIC TRANSFORMATION (bold unmistakable volumetric filler fullness, razor-sharp chiseled Texas jawline & high-fashion cheekbone contour, dramatic 95% Botox wrinkle erasure, vivid under-eye hollow fill & dark-circle brightening, and tight sculpted double-chin reduction—unmistakably transformative at first glance while preserving authentic identity and real skin pores).',
    multiplier: 1.45
  }
};

const MALE_INTENSITY_CONFIG: Record<
  IntensityLevel,
  { labelAr: string; subAr: string; promptDesc: string; multiplier: number }
> = {
  subtle: {
    labelAr: 'طبيعي رجالي واضح',
    subAr: 'تحديد واضح ومتزن',
    promptDesc:
      'Clearly visible masculine clinical refinement (decisively smoothing deep frown/forehead creases with flat horizontal eyebrows, visibly filling under-eye hollows, and clearly sharpening the bony mandibular jawline angle without growing or lengthening facial hair).',
    multiplier: 1.0
  },
  balanced: {
    labelAr: 'نحت بارز (125%)',
    subAr: 'تكساس وتحديد رجالي قوي',
    promptDesc:
      'Bold, unmistakable 125% masculine structural harmonization (prominently wider angular gonial Texas jawline, broader square bony chin contour, 90% smoothed forehead/glabella creases with flat masculine brows, vividly rested under-eyes, and crisp sub-jaw shadow—strictly without growing or lengthening any beard/goatee hair).',
    multiplier: 1.25
  },
  defined: {
    labelAr: 'نحت حاد قوي (125%+)',
    subAr: 'تكساس حاد جداً وفك عريض بارز',
    promptDesc:
      'ULTRA-SHARP 125%+ CHISELED MASCULINE STRUCTURAL TRANSFORMATION (aggressive 22–30% outward 90-degree Texas jawline flare, bold broad square anterior chin bone projection, deep dark sub-cheek & submandibular shadow carving, 95% smoothed upper-face wrinkles with flat horizontal masculine brows, and completely rested under-eyes—strictly zero beard lengthening).',
    multiplier: 1.45
  }
};

export default function FillerBotoxSimulation() {
  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [editHistory, setEditHistory] = useState<CumulativeEditStep[]>([]);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(-1);
  const [comparisonMode, setComparisonMode] = useState<
    'original_vs_cumulative' | 'prev_step_vs_current'
  >('original_vs_cumulative');
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [resultText, setResultText] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [specialNotes, setSpecialNotes] = useState('');
  const {
    isConsentOpen,
    requireConsent,
    handleConfirmConsent,
    handleCancelConsent
  } = useSimulationConsent();
  const [zoomedPreset, setZoomedPreset] = useState<{
    itemId: string;
    preset: ZoneShapePreset;
    zoneId?: string;
    category: TreatmentCategory;
    isLip: boolean;
    stage: StageLevel;
    isSelected: boolean;
  } | null>(null);

  // Visual Canvas Tab: 'comparison' vs 'injection_map'
  const [canvasTab, setCanvasTab] = useState<'comparison' | 'injection_map'>('comparison');
  const [activeMapToolCategory, setActiveMapToolCategory] = useState<TreatmentCategory>('filler');
  const [injectionPoints, setInjectionPoints] = useState<InjectionPoint[]>([]);
  const [threadVectors, setThreadVectors] = useState<ThreadVector[]>([]);

  // White-Label Clinic & Consultation State (persisted in localStorage)
  const [showClinicSetupPanel, setShowClinicSetupPanel] = useState<boolean>(false);
  const [clinicName, setClinicName] = useState<string>('مركز النخبة للطب التجميلي والجلدية');
  const [doctorName, setDoctorName] = useState<string>('د. استشاري التجميل اللاجراحي');
  const [doctorTitle, setDoctorTitle] = useState<string>(
    'البورد في الأمراض الجلدية والتجميل الطبي والليزر'
  );
  const [clinicLogo, setClinicLogo] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [patientFileId, setPatientFileId] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [postCareNotes, setPostCareNotes] = useState<string>(
    'تجنب لمس أو ضغط منطقة الحقن لمدة 24 ساعة، وتجنب التعرض للحرارة العالية أو الساونا والتمارين المجهدة لمدة 48 ساعة، مع الالتزام بشرب الماء واستخدام الكمادات الباردة اللطيفة عند الحاجة.'
  );
  const [retouchDate, setRetouchDate] = useState<string>(
    'بعد 14 يوماً من الجلسة لتقييم الاستقرار النهائي والرتوش'
  );
  const [quoteValidityText, setQuoteValidityText] = useState<string>(
    'صالح لمدة 7 أيام من تاريخ الاستشارة'
  );
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [showPricesInPrint, setShowPricesInPrint] = useState<boolean>(true);
  const [reportReferenceId] = useState<string>(
    () => `RX-${Math.floor(100000 + Math.random() * 900000)}`
  );

  const [patientGender, setPatientGender] = useState<PatientGender>('female');
  const [targetingMode, setTargetingMode] = useState<'auto' | 'custom'>('custom');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<TreatmentCategory | 'all'>('all');
  const [selectedZones, setSelectedZones] = useState<string[]>(['lips']);
  const [intensity, setIntensity] = useState<IntensityLevel>('defined');

  const activeFacialZones = useMemo(
    () => (patientGender === 'male' ? MALE_FACIAL_ZONES : FACIAL_ZONES),
    [patientGender]
  );
  const activeClinicalPresets = useMemo(
    () => (patientGender === 'male' ? MALE_CLINICAL_PRESETS : CLINICAL_PRESETS),
    [patientGender]
  );
  const activeIntensityConfig = useMemo(
    () => (patientGender === 'male' ? MALE_INTENSITY_CONFIG : INTENSITY_CONFIG),
    [patientGender]
  );

  // Global Dual-Theme System, Interactive Face Map, Presentation Mode & Live Blend Opacity
  const { themeMeta, toggleTheme } = useTheme();
  const [hoveredFaceZone, setHoveredFaceZone] = useState<string | null>(null);
  const [isPresentationMode, setIsPresentationMode] = useState<boolean>(false);
  const [simScanStage, setSimScanStage] = useState<number>(0);
  const [postResultEditNotes, setPostResultEditNotes] = useState<string>('');
  const [autoDiagnosisReport, setAutoDiagnosisReport] = useState<{
    beautyStandardSummaryAr: string;
    zones: {
      zoneId: string;
      priority: 'critical' | 'high' | 'moderate';
      diagnosisAr: string;
      actionPromptEn: string;
    }[];
  } | null>(null);
  const [originalUncroppedBase, setOriginalUncroppedBase] = useState<string | null>(null);
  const [smartCropNoticeAr, setSmartCropNoticeAr] = useState<string | null>(null);
  const [manualCropSource, setManualCropSource] = useState<string | null>(null);

  // AI Model & Anatomical Region-Lock State (synced with global ImageModelContext)
  const {
    selectedModel: selectedAiModel,
    modelMeta: selectedAiModelMeta,
    imageSize: selectedImageSize,
    getRequestConfig: getImageRequestConfig,
  } = useImageModel();
  const [regionLockEnabled] = useState<boolean>(true);
  const [showMaskPreview, setShowMaskPreview] = useState<boolean>(false);
  const [showMeshOverlay] = useState<boolean>(false);
  const [meshStyle] = useState<'full_mesh' | 'zones_and_points'>('full_mesh');
  const [maskPreviewUrl, setMaskPreviewUrl] = useState<string | null>(null);
  const [, setMeshOverlayUrl] = useState<string | null>(null);
  const [maskFeatherLevel] = useState<number>(1.0);
  const [maskExpandScale] = useState<number>(1.0);
  const [strictOrganCutout] = useState<boolean>(true);
  const [colorHarmonization] = useState<boolean>(true);
  const [landmarkTelemetry, setLandmarkTelemetry] = useState<{
    detected: boolean;
    total: number;
    unlocked: number;
    locked: number;
    lockedPixelsPct: number;
  }>({
    detected: false,
    total: 478,
    unlocked: 0,
    locked: 478,
    lockedPixelsPct: 100
  });
  const [manualMaskStrokes, setManualMaskStrokes] = useState<ManualMaskStroke[]>([]);
  const [maskBrushMode, setMaskBrushMode] = useState<'add' | 'erase'>('add');
  const [maskBrushSize, setMaskBrushSize] = useState<number>(6);

  // Dosage Table State
  const [dosageItems, setDosageItems] = useState<DosageItem[]>([]);

  // Independent Dual-Session Snapshot Storage (Women vs Men)
  interface GenderSessionSnapshot {
    initialized: boolean;
    baseImage: string | null;
    resultImage: string | null;
    editHistory: CumulativeEditStep[];
    activeStepIndex: number;
    referenceImage: string | null;
    resultText: string | null;
    targetingMode: 'auto' | 'custom';
    activeCategoryFilter: TreatmentCategory | 'all';
    selectedZones: string[];
    intensity: IntensityLevel;
    dosageItems: DosageItem[];
    injectionPoints: InjectionPoint[];
    threadVectors: ThreadVector[];
    manualMaskStrokes: ManualMaskStroke[];
    patientName: string;
    patientFileId: string;
    doctorNotes: string;
  }

  const genderSessionsRef = useRef<Record<PatientGender, GenderSessionSnapshot>>({
    female: {
      initialized: true,
      baseImage: null,
      resultImage: null,
      editHistory: [],
      activeStepIndex: -1,
      referenceImage: null,
      resultText: null,
      targetingMode: 'custom',
      activeCategoryFilter: 'all',
      selectedZones: ['lips'],
      intensity: 'balanced',
      dosageItems: [],
      injectionPoints: [],
      threadVectors: [],
      manualMaskStrokes: [],
      patientName: '',
      patientFileId: '',
      doctorNotes: ''
    },
    male: {
      initialized: false,
      baseImage: null,
      resultImage: null,
      editHistory: [],
      activeStepIndex: -1,
      referenceImage: null,
      resultText: null,
      targetingMode: 'custom',
      activeCategoryFilter: 'all',
      selectedZones: ['jawline'],
      intensity: 'balanced',
      dosageItems: [],
      injectionPoints: [],
      threadVectors: [],
      manualMaskStrokes: [],
      patientName: '',
      patientFileId: '',
      doctorNotes: ''
    }
  });

  // Clinic Pricing Estimator State (6 Categories)
  const [fillerPricePerSyringe, setFillerPricePerSyringe] = useState<number>(250);
  const [botoxPricePerUnit, setBotoxPricePerUnit] = useState<number>(6);
  const [pigmentationPricePerVial, setPigmentationPricePerVial] = useState<number>(150);
  const [skinboosterPricePerSyringe, setSkinboosterPricePerSyringe] = useState<number>(280);
  const [threadPricePerPiece, setThreadPricePerPiece] = useState<number>(45);
  const [lipolysisPricePerVial, setLipolysisPricePerVial] = useState<number>(160);
  const [currencyLabel, setCurrencyLabel] = useState<string>('USD ($)');

  // Load saved White-Label & Pricing config from localStorage on mount
  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem('lumi_clinic_whitelabel_v1');
      if (!savedRaw) return;
      const parsed = JSON.parse(savedRaw);
      if (typeof parsed.clinicName === 'string') setClinicName(parsed.clinicName);
      if (typeof parsed.doctorName === 'string') setDoctorName(parsed.doctorName);
      if (typeof parsed.doctorTitle === 'string') setDoctorTitle(parsed.doctorTitle);
      if (parsed.clinicLogo !== undefined) setClinicLogo(parsed.clinicLogo);
      if (typeof parsed.currencyLabel === 'string') setCurrencyLabel(parsed.currencyLabel);
      if (typeof parsed.fillerPricePerSyringe === 'number')
        setFillerPricePerSyringe(parsed.fillerPricePerSyringe);
      if (typeof parsed.botoxPricePerUnit === 'number')
        setBotoxPricePerUnit(parsed.botoxPricePerUnit);
      if (typeof parsed.pigmentationPricePerVial === 'number')
        setPigmentationPricePerVial(parsed.pigmentationPricePerVial);
      if (typeof parsed.skinboosterPricePerSyringe === 'number')
        setSkinboosterPricePerSyringe(parsed.skinboosterPricePerSyringe);
      if (typeof parsed.threadPricePerPiece === 'number')
        setThreadPricePerPiece(parsed.threadPricePerPiece);
      if (typeof parsed.lipolysisPricePerVial === 'number')
        setLipolysisPricePerVial(parsed.lipolysisPricePerVial);
      if (typeof parsed.quoteValidityText === 'string')
        setQuoteValidityText(parsed.quoteValidityText);
      if (typeof parsed.postCareNotes === 'string') setPostCareNotes(parsed.postCareNotes);
      if (typeof parsed.retouchDate === 'string') setRetouchDate(parsed.retouchDate);
      if (typeof parsed.showPricesInPrint === 'boolean')
        setShowPricesInPrint(parsed.showPricesInPrint);
    } catch (e) {
      console.warn('Failed to load clinic white-label settings from localStorage', e);
    }
  }, []);

  // Persist White-Label & Pricing config to localStorage automatically
  useEffect(() => {
    try {
      const payload = {
        clinicName,
        doctorName,
        doctorTitle,
        clinicLogo,
        currencyLabel,
        fillerPricePerSyringe,
        botoxPricePerUnit,
        pigmentationPricePerVial,
        skinboosterPricePerSyringe,
        threadPricePerPiece,
        lipolysisPricePerVial,
        quoteValidityText,
        postCareNotes,
        retouchDate,
        showPricesInPrint
      };
      localStorage.setItem('lumi_clinic_whitelabel_v1', JSON.stringify(payload));
    } catch (e) {
      console.warn('Failed to save clinic white-label settings to localStorage', e);
    }
  }, [
    clinicName,
    doctorName,
    doctorTitle,
    clinicLogo,
    currencyLabel,
    fillerPricePerSyringe,
    botoxPricePerUnit,
    pigmentationPricePerVial,
    skinboosterPricePerSyringe,
    threadPricePerPiece,
    lipolysisPricePerVial,
    quoteValidityText,
    postCareNotes,
    retouchDate,
    showPricesInPrint
  ]);

  const getUnitPriceByCategory = (cat: TreatmentCategory): number => {
    switch (cat) {
      case 'filler':
        return Number(fillerPricePerSyringe) || 0;
      case 'botox':
        return Number(botoxPricePerUnit) || 0;
      case 'pigmentation':
        return Number(pigmentationPricePerVial) || 0;
      case 'skinbooster':
        return Number(skinboosterPricePerSyringe) || 0;
      case 'threads':
        return Number(threadPricePerPiece) || 0;
      case 'lipolysis':
        return Number(lipolysisPricePerVial) || 0;
    }
  };

  const calculateItemStepCost = (cat: TreatmentCategory, dose: number): number => {
    const unitPrice = getUnitPriceByCategory(cat);
    if (cat === 'filler') {
      // Clinical billing: proportional or syringe-based, let's compute exact dose * unitPrice (rounded)
      return Math.round(dose * unitPrice);
    }
    return Math.round(dose * unitPrice);
  };

  // Ensure initial default zone has its Shape Preset & 4-Stage item ready on first render
  useEffect(() => {
    if (dosageItems.length === 0) {
      const initItems = buildFallbackDosages();
      setDosageItems(initItems);
      generateMapFromDosageItems(initItems);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stage & Shape-to-Visual Calibration: links the selected Stage (1..4) and Shape Preset to Mask Dilation & Visual Strength
  const computeDosageVisualCalibration = (items: DosageItem[], baseExpandScale: number) => {
    if (items.length === 0) {
      return {
        calibratedExpandScale: baseExpandScale,
        dilationDeltaPct: Math.round(baseExpandScale * 100),
        visualStrengthLabelAr: 'المرحلة 2 — طبيعي متناسق (50%)'
      };
    }

    let maxDilationOffset = 0;
    let highestStage: StageLevel = 2;
    items.forEach((item) => {
      const stageLvl: StageLevel = item.stage || 2;
      if (stageLvl > highestStage) highestStage = stageLvl;
      const stageOffset = STAGE_CONFIG[stageLvl].dilationOffset;
      if (Math.abs(stageOffset) > Math.abs(maxDilationOffset)) {
        maxDilationOffset = stageOffset;
      }
    });

    const calibratedExpandScale = Math.max(
      0.85,
      Math.min(1.45, Math.round((baseExpandScale + maxDilationOffset) * 100) / 100)
    );
    const dilationDeltaPct = Math.round(calibratedExpandScale * 100);
    const visualStrengthLabelAr = STAGE_CONFIG[highestStage].labelAr;

    return {
      calibratedExpandScale,
      dilationDeltaPct,
      visualStrengthLabelAr
    };
  };

  const formatDoseByCategory = (category: TreatmentCategory, rawDose: number): number => {
    if (category === 'filler') {
      return Math.max(0.1, Math.round(rawDose * 10) / 10);
    }
    if (category === 'botox') {
      return Math.max(1, Math.round(rawDose));
    }
    if (category === 'threads') {
      return Math.max(1, Math.round(rawDose));
    }
    return Math.max(1, Math.round(rawDose * 10) / 10);
  };

  // Helper to match a DosageItem back to a known ZoneOption for anatomical safety metadata
  const findZoneMetadata = (
    zoneIdOrName: string,
    category: TreatmentCategory,
    genderOverride?: PatientGender
  ): ZoneOption | undefined => {
    const zonesList = (genderOverride || patientGender) === 'male' ? MALE_FACIAL_ZONES : FACIAL_ZONES;
    const byId = zonesList.find((z) => z.id === zoneIdOrName);
    if (byId) return byId;
    const normalized = zoneIdOrName.trim();
    return zonesList.find(
      (z) =>
        z.category === category &&
        (z.labelAr.includes(normalized) || normalized.includes(z.labelAr.split('(')[0].trim()))
    );
  };

  // Build spatial markers & vectors from a list of DosageItems
  const generateMapFromDosageItems = (items: DosageItem[], genderOverride?: PatientGender) => {
    const newPoints: InjectionPoint[] = [];
    const newVectors: ThreadVector[] = [];

    items.forEach((item, idx) => {
      const zone = findZoneMetadata(item.zoneId || item.zoneAr, item.category, genderOverride);
      if (item.category === 'threads') {
        if (zone?.defaultVectors && zone.defaultVectors.length > 0) {
          const perVec = Math.max(1, Math.round(item.dose / zone.defaultVectors.length));
          zone.defaultVectors.forEach((tmpl, vIdx) => {
            newVectors.push({
              id: `vec-${item.id}-${vIdx}`,
              zoneId: zone.id,
              labelAr: item.zoneAr,
              startX: tmpl.startX,
              startY: tmpl.startY,
              endX: tmpl.endX,
              endY: tmpl.endY,
              threadsCount: perVec,
              layerAr: item.anatomicalLayerAr
            });
          });
        } else {
          const half = Math.max(1, Math.round(item.dose / 2));
          newVectors.push(
            {
              id: `vec-${item.id}-r`,
              zoneId: item.zoneId || item.id,
              labelAr: item.zoneAr,
              startX: 40,
              startY: 66 + (idx % 3) * 4,
              endX: 28,
              endY: 52 + (idx % 3) * 4,
              threadsCount: half,
              layerAr: item.anatomicalLayerAr
            },
            {
              id: `vec-${item.id}-l`,
              zoneId: item.zoneId || item.id,
              labelAr: item.zoneAr,
              startX: 60,
              startY: 66 + (idx % 3) * 4,
              endX: 72,
              endY: 52 + (idx % 3) * 4,
              threadsCount: Math.max(1, item.dose - half),
              layerAr: item.anatomicalLayerAr
            }
          );
        }
      } else {
        if (zone?.defaultPoints && zone.defaultPoints.length > 0) {
          zone.defaultPoints.forEach((ptTmpl, pIdx) => {
            const rawPtDose = item.dose * ptTmpl.doseFraction;
            const formattedPtDose =
              item.category === 'filler'
                ? Math.max(0.1, Math.round(rawPtDose * 10) / 10)
                : item.category === 'botox'
                ? Math.max(1, Math.round(rawPtDose))
                : Math.round(rawPtDose * 100) / 100;
            newPoints.push({
              id: `pt-${item.id}-${pIdx}`,
              zoneId: zone.id,
              labelAr: ptTmpl.labelSuffixAr
                ? `${zone.labelAr.split('(')[0].trim()} — ${ptTmpl.labelSuffixAr}`
                : item.zoneAr,
              category: item.category,
              x: ptTmpl.x,
              y: ptTmpl.y,
              dose: formattedPtDose,
              unit: item.unit,
              depthAr: item.anatomicalLayerAr
            });
          });
        } else {
          newPoints.push({
            id: `pt-${item.id}-0`,
            zoneId: item.zoneId || item.id,
            labelAr: item.zoneAr,
            category: item.category,
            x: 45 + (idx % 3) * 5,
            y: 48 + (idx % 4) * 7,
            dose: item.dose,
            unit: item.unit,
            depthAr: item.anatomicalLayerAr
          });
        }
      }
    });

    setInjectionPoints(newPoints);
    setThreadVectors(newVectors);
  };

  const buildFallbackDosages = (
    overrideZoneIds?: string[],
    genderOverride?: PatientGender,
    intensityOverride?: IntensityLevel
  ): DosageItem[] => {
    const targetGender = genderOverride || patientGender;
    const targetIntensity = intensityOverride || intensity;
    const zonesList = targetGender === 'male' ? MALE_FACIAL_ZONES : FACIAL_ZONES;
    const intensityCfg = targetGender === 'male' ? MALE_INTENSITY_CONFIG : INTENSITY_CONFIG;
    const mult = intensityCfg[targetIntensity].multiplier;
    const defaultStage: StageLevel =
      targetIntensity === 'subtle' ? 1 : targetIntensity === 'defined' ? 3 : 2;

    const defaultAutoIds =
      targetGender === 'male'
        ? [
            'tear_trough',
            'jawline',
            'chin',
            'forehead',
            'glabella',
            'double_chin_lipo'
          ]
        : [
            'tear_trough',
            'lips',
            'cheeks',
            'nasolabial',
            'jawline',
            'forehead'
          ];

    const targetIds =
      overrideZoneIds ||
      (targetingMode === 'custom' && selectedZones.length > 0 ? selectedZones : defaultAutoIds);
    const activeZones = zonesList.filter((z) => targetIds.includes(z.id));

    return activeZones.map((z, idx) => {
      const rawScaled =
        z.category === 'filler' || z.category === 'botox' ? z.defaultDose * mult : z.defaultDose;
      const safeInitialDose = Math.min(
        z.maxSafeSingleSession,
        formatDoseByCategory(z.category, rawScaled)
      );
      const shapeList = getShapePresetsForZone(z.id, targetGender, z.category);
      const defaultShape = shapeList[0];
      return {
        id: `item-${Date.now()}-${idx}`,
        zoneId: z.id,
        zoneAr: z.labelAr,
        category: z.category,
        materialAr: defaultShape ? defaultShape.labelAr : z.defaultMaterial,
        shapeId: defaultShape?.id,
        shapeLabelAr: defaultShape?.labelAr,
        shapePromptEn: defaultShape?.promptDescEn,
        stage: defaultStage,
        dose: safeInitialDose,
        unit: z.unit,
        maxSafeDose: z.maxSafeSingleSession,
        anatomicalLayerAr: z.anatomicalLayerAr,
        overdoseRiskAr: z.overdoseRiskAr,
        notesAr: defaultShape ? defaultShape.subLabelAr : z.defaultNotesAr
      };
    });
  };

  // Switch between Women and Men Sections while saving & restoring each section's independent state
  const handleSwitchGender = (nextGender: PatientGender) => {
    if (nextGender === patientGender) return;

    // 1. Save current gender's session snapshot
    genderSessionsRef.current[patientGender] = {
      initialized: true,
      baseImage,
      resultImage,
      editHistory,
      activeStepIndex,
      referenceImage,
      resultText,
      targetingMode,
      activeCategoryFilter,
      selectedZones,
      intensity,
      dosageItems,
      injectionPoints,
      threadVectors,
      manualMaskStrokes,
      patientName,
      patientFileId,
      doctorNotes
    };

    // 2. Restore or initialize target gender's session snapshot
    const targetSnap = genderSessionsRef.current[nextGender];
    setPatientGender(nextGender);
    setErrorMsg(null);
    setHoveredFaceZone(null);

    if (targetSnap.initialized) {
      setBaseImage(targetSnap.baseImage);
      setResultImage(targetSnap.resultImage);
      setEditHistory(targetSnap.editHistory);
      setActiveStepIndex(targetSnap.activeStepIndex);
      setReferenceImage(targetSnap.referenceImage);
      setResultText(targetSnap.resultText);
      setTargetingMode(targetSnap.targetingMode);
      setActiveCategoryFilter(targetSnap.activeCategoryFilter);
      setSelectedZones(targetSnap.selectedZones);
      setIntensity(targetSnap.intensity);
      setDosageItems(targetSnap.dosageItems);
      setInjectionPoints(targetSnap.injectionPoints);
      setThreadVectors(targetSnap.threadVectors);
      setManualMaskStrokes(targetSnap.manualMaskStrokes);
      setPatientName(targetSnap.patientName);
      setPatientFileId(targetSnap.patientFileId);
      setDoctorNotes(targetSnap.doctorNotes);
    } else {
      const initialZones = nextGender === 'male' ? ['jawline'] : ['lips'];
      const initialItems = buildFallbackDosages(initialZones, nextGender, 'balanced');
      genderSessionsRef.current[nextGender].initialized = true;
      setBaseImage(null);
      setResultImage(null);
      setEditHistory([]);
      setActiveStepIndex(-1);
      setReferenceImage(null);
      setResultText(null);
      setTargetingMode('custom');
      setActiveCategoryFilter('all');
      setSelectedZones(initialZones);
      setIntensity('balanced');
      setDosageItems(initialItems);
      generateMapFromDosageItems(initialItems, nextGender);
      setManualMaskStrokes([]);
      setPatientName('');
      setPatientFileId('');
      setDoctorNotes('');
    }
  };

  const handleAutoPopulateMap = () => {
    const itemsToMap = dosageItems.length > 0 ? dosageItems : buildFallbackDosages();
    if (dosageItems.length === 0) {
      setDosageItems(itemsToMap);
    }
    generateMapFromDosageItems(itemsToMap);
  };

  const syncDosageItemsWithZones = (nextZoneIds: string[]) => {
    const mult = activeIntensityConfig[intensity].multiplier;
    const defaultStage: StageLevel =
      intensity === 'subtle' ? 1 : intensity === 'defined' ? 3 : 2;
    setDosageItems((prev) => {
      const customRows = prev.filter(
        (item) => !item.zoneId || !activeFacialZones.some((z) => z.id === item.zoneId)
      );
      const zoneRows: DosageItem[] = nextZoneIds
        .map((zId, idx) => {
          const existing = prev.find((p) => p.zoneId === zId);
          if (existing) return existing;
          const z = activeFacialZones.find((fz) => fz.id === zId);
          if (!z) return null;
          const rawScaled =
            z.category === 'filler' || z.category === 'botox'
              ? z.defaultDose * mult
              : z.defaultDose;
          const safeInitialDose = Math.min(
            z.maxSafeSingleSession,
            formatDoseByCategory(z.category, rawScaled)
          );
          const shapeList = getShapePresetsForZone(z.id, patientGender, z.category);
          const defaultShape = shapeList[0];
          return {
            id: `item-${Date.now()}-${idx}`,
            zoneId: z.id,
            zoneAr: z.labelAr,
            category: z.category,
            materialAr: defaultShape ? defaultShape.labelAr : z.defaultMaterial,
            shapeId: defaultShape?.id,
            shapeLabelAr: defaultShape?.labelAr,
            shapePromptEn: defaultShape?.promptDescEn,
            stage: defaultStage,
            dose: safeInitialDose,
            unit: z.unit,
            maxSafeDose: z.maxSafeSingleSession,
            anatomicalLayerAr: z.anatomicalLayerAr,
            overdoseRiskAr: z.overdoseRiskAr,
            notesAr: defaultShape ? defaultShape.subLabelAr : z.defaultNotesAr
          };
        })
        .filter(Boolean) as DosageItem[];

      const combined = [...zoneRows, ...customRows];
      generateMapFromDosageItems(combined);
      return combined;
    });
  };

  const updateZoneShapePreset = (itemId: string, preset: ZoneShapePreset) => {
    setDosageItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              shapeId: preset.id,
              shapeLabelAr: preset.labelAr,
              shapePromptEn: preset.promptDescEn,
              materialAr: preset.labelAr,
              notesAr: preset.subLabelAr
            }
          : item
      )
    );
  };

  const updateZoneStage = (itemId: string, stageLvl: StageLevel) => {
    setDosageItems((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== itemId) return item;
        const zone = findZoneMetadata(item.zoneId || item.zoneAr, item.category);
        const baseDose = zone ? zone.defaultDose : 1;
        const stageScale = stageLvl === 1 ? 0.6 : stageLvl === 2 ? 1.0 : stageLvl === 3 ? 1.35 : 1.7;
        const scaledDose = formatDoseByCategory(item.category, baseDose * stageScale);
        return {
          ...item,
          stage: stageLvl,
          dose: scaledDose
        };
      });
      generateMapFromDosageItems(updated);
      return updated;
    });
  };

  const toggleZone = (zoneId: string) => {
    setSelectedZones((prev) => {
      const next = prev.includes(zoneId)
        ? prev.filter((id) => id !== zoneId)
        : [...prev, zoneId];
      syncDosageItemsWithZones(next);
      return next;
    });
  };

  const selectOnlySingleZone = (zoneId: string) => {
    setTargetingMode('custom');
    setSelectedZones([zoneId]);
    setManualMaskStrokes([]);
    const singleItems = buildFallbackDosages([zoneId]);
    setDosageItems(singleItems);
    generateMapFromDosageItems(singleItems);
  };

  const applyPreset = (preset: ClinicalPreset) => {
    setTargetingMode('custom');
    setSelectedZones(preset.zones);
    setManualMaskStrokes([]);
    const presetItems = buildFallbackDosages(preset.zones);
    setDosageItems(presetItems);
    generateMapFromDosageItems(presetItems);
  };

  // Live Dosage-to-Visual Calibration state for current active items
  const liveCalibration = useMemo(() => {
    const activeItems =
      targetingMode === 'custom'
        ? dosageItems.filter((i) => !i.zoneId || selectedZones.includes(i.zoneId))
        : dosageItems;
    return computeDosageVisualCalibration(activeItems, maskExpandScale);
  }, [dosageItems, selectedZones, targetingMode, maskExpandScale]);

  // Background mask generation only when mask preview is explicitly needed
  useEffect(() => {
    const srcImg = targetingMode === 'auto' ? baseImage : resultImage || baseImage;
    if (!srcImg || !showMaskPreview) {
      return;
    }
    let cancelled = false;
    const activeIds =
      targetingMode === 'custom'
        ? selectedZones
        : (dosageItems.map((d) => d.zoneId).filter(Boolean) as string[]);

    generateAnatomicalZoneMask({
      imageBase64: srcImg,
      activeZoneIds: activeIds,
      injectionPoints,
      threadVectors,
      manualStrokes: manualMaskStrokes,
      featherMultiplier: maskFeatherLevel,
      expandScaleMultiplier: liveCalibration.calibratedExpandScale,
      strictOrganCutout,
      meshStyle
    }).then((res) => {
      if (!cancelled && res) {
        setMaskPreviewUrl(res.maskPreviewDataUrl);
        setMeshOverlayUrl(res.meshOverlayDataUrl);
        setLandmarkTelemetry({
          detected: res.landmarksDetected,
          total: res.totalLandmarksCount || 478,
          unlocked: res.unlockedLandmarksCount,
          locked: res.lockedLandmarksCount,
          lockedPixelsPct: res.lockedPixelsPct
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    baseImage,
    resultImage,
    showMaskPreview,
    showMeshOverlay,
    meshStyle,
    maskFeatherLevel,
    liveCalibration.calibratedExpandScale,
    strictOrganCutout,
    targetingMode,
    selectedZones,
    dosageItems,
    injectionPoints,
    threadVectors,
    manualMaskStrokes
  ]);

  // Default frontal portrait & pre-calibrated anatomical laser coordinates (auto-updated by MediaPipe 478-landmark detector)
  const DEFAULT_SCANNER_PORTRAIT =
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85';
  const MALE_DEFAULT_SCANNER_PORTRAIT =
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=85';

  const activeDefaultScannerPortrait =
    patientGender === 'male' ? MALE_DEFAULT_SCANNER_PORTRAIT : DEFAULT_SCANNER_PORTRAIT;

  const FALLBACK_LASER_NODES: SmartLaserNodeMap = useMemo(
    () => ({
      forehead: { x: 173, y: 128 },
      glabella: { x: 174, y: 158 },
      tear_trough: { x: 146, y: 179, twinX: 201, twinY: 179 },
      nose: { x: 174, y: 194 },
      cheeks: { x: 134, y: 199, twinX: 212, twinY: 199 },
      nasolabial: { x: 191, y: 215, twinX: 156, twinY: 215 },
      lips: { x: 174, y: 229 },
      jawline: { x: 212, y: 239, twinX: 136, twinY: 239 },
      chin: { x: 174, y: 254 },
      double_chin_lipo: { x: 174, y: 274 }
    }),
    []
  );

  const [laserNodeMap, setLaserNodeMap] = useState<SmartLaserNodeMap>(FALLBACK_LASER_NODES);
  const [isLaserAutoLocked, setIsLaserAutoLocked] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const targetPortrait =
      (targetingMode === 'auto' ? baseImage : resultImage || baseImage) ||
      activeDefaultScannerPortrait;
    setIsLaserAutoLocked(false);

    detectAnatomicalLaserNodes(targetPortrait, {
      x: 66,
      y: 14,
      width: 208,
      height: 372
    }).then((detectedMap) => {
      if (!cancelled && detectedMap) {
        setLaserNodeMap(detectedMap);
        setIsLaserAutoLocked(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [baseImage, resultImage, targetingMode, activeDefaultScannerPortrait]);

  const applyPreparedBaseImage = (preparedBase64: string) => {
    setBaseImage(preparedBase64);
    setResultImage(null);
    setEditHistory([]);
    setActiveStepIndex(-1);
    setResultText(null);
    setAutoDiagnosisReport(null);
    const initialItems = buildFallbackDosages();
    setDosageItems(initialItems);
    generateMapFromDosageItems(initialItems);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setErrorMsg(null);
      setSmartCropNoticeAr(null);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawDataUrl = reader.result as string;
        if (!rawDataUrl) return;
        const smartRes = await smartAutoCropPortrait(rawDataUrl, {
          maxDim: 1200,
          quality: 0.9
        });
        setOriginalUncroppedBase(smartRes.originalBase64);
        setSmartCropNoticeAr(smartRes.wasAutoCropped ? smartRes.reasonAr : null);
        applyPreparedBaseImage(smartRes.imageBase64);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // Interactive Map Handlers synced with Dosage Table
  const handleAddMapPoint = (x: number, y: number, category: TreatmentCategory) => {
    const meta = CATEGORY_META[category];
    const defaultPointDose =
      category === 'filler' ? 0.2 : category === 'botox' ? 4 : 0.5;
    const newPtId = `custom-pt-${Date.now()}`;
    const labelAr = `نقطة حقن ${meta.shortAr} (${Math.round(x)}%, ${Math.round(y)}%)`;

    const newPoint: InjectionPoint = {
      id: newPtId,
      zoneId: `custom-map-${category}`,
      labelAr,
      category,
      x,
      y,
      dose: defaultPointDose,
      unit: meta.unit,
      depthAr:
        category === 'filler'
          ? 'حقن موضعي دقيق (Bolus / Micro-droplet)'
          : category === 'botox'
          ? 'داخل العضلة التعبيرية (Intramuscular)'
          : 'داخل الأدمة (Intradermal)'
    };

    setInjectionPoints((prev) => [...prev, newPoint]);

    setDosageItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.category === category);
      if (existingIdx > -1) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                dose: formatDoseByCategory(category, item.dose + defaultPointDose)
              }
            : item
        );
      }
      return [
        ...prev,
        {
          id: `map-item-${Date.now()}`,
          zoneId: `custom-map-${category}`,
          zoneAr: `نقاط ${meta.shortAr} مخصصة على الخريطة`,
          category,
          materialAr: MEDICAL_BRAND_OPTIONS[category]?.[0]?.brand || meta.labelAr,
          dose: formatDoseByCategory(category, defaultPointDose),
          unit: meta.unit,
          maxSafeDose: meta.defaultMaxSafe,
          anatomicalLayerAr: newPoint.depthAr,
          overdoseRiskAr: 'تجاوز الجرعة القصوى للجلسة قد يسبب تكتلاً أو عدم تناظر موضعي.',
          notesAr: 'تم تحديد نقاط الحقن يدوياً على صورة المريض'
        }
      ];
    });
  };

  const handleUpdatePointPosition = (id: string, x: number, y: number) => {
    setInjectionPoints((prev) =>
      prev.map((pt) => (pt.id === id ? { ...pt, x, y } : pt))
    );
  };

  const handleAdjustPointDose = (id: string, delta: 1 | -1) => {
    const targetPt = injectionPoints.find((p) => p.id === id);
    if (!targetPt) return;

    const step =
      targetPt.category === 'filler' ? 0.1 : targetPt.category === 'botox' ? 2 : 0.25;
    const minVal =
      targetPt.category === 'filler' ? 0.1 : targetPt.category === 'botox' ? 1 : 0.25;
    const nextDose = Math.max(minVal, Math.round((targetPt.dose + delta * step) * 100) / 100);
    const diff = nextDose - targetPt.dose;
    if (diff === 0) return;

    setInjectionPoints((prev) =>
      prev.map((p) => (p.id === id ? { ...p, dose: nextDose } : p))
    );

    setDosageItems((prev) =>
      prev.map((item) => {
        if (item.zoneId === targetPt.zoneId || item.category === targetPt.category) {
          return {
            ...item,
            dose: formatDoseByCategory(item.category, Math.max(0.1, item.dose + diff))
          };
        }
        return item;
      })
    );
  };

  const handleDeletePoint = (id: string) => {
    const targetPt = injectionPoints.find((p) => p.id === id);
    setInjectionPoints((prev) => prev.filter((p) => p.id !== id));
    if (targetPt) {
      setDosageItems((prev) =>
        prev.map((item) => {
          if (item.zoneId === targetPt.zoneId) {
            return {
              ...item,
              dose: formatDoseByCategory(item.category, Math.max(0.1, item.dose - targetPt.dose))
            };
          }
          return item;
        })
      );
    }
  };

  const handleAddMapVector = (startX: number, startY: number, endX: number, endY: number) => {
    const newVec: ThreadVector = {
      id: `custom-vec-${Date.now()}`,
      zoneId: 'midface_threads',
      labelAr: 'مسار شد بالخيوط التجميلية (PDO/PCL Vector)',
      startX,
      startY,
      endX,
      endY,
      threadsCount: 2,
      layerAr: 'طبقة SMAS تحت الجلد باتجاه الرفع التشريحي'
    };

    setThreadVectors((prev) => [...prev, newVec]);

    setDosageItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.category === 'threads');
      if (existingIdx > -1) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, dose: item.dose + 2 } : item
        );
      }
      return [
        ...prev,
        {
          id: `vec-item-${Date.now()}`,
          zoneId: 'midface_threads',
          zoneAr: 'مسارات خيوط شد مخصصة',
          category: 'threads',
          materialAr: MEDICAL_BRAND_OPTIONS.threads[0].brand,
          dose: 2,
          unit: 'Threads',
          maxSafeDose: 8,
          anatomicalLayerAr: newVec.layerAr,
          overdoseRiskAr: 'تجاوز 8 خيوط في المنطقة الواحدة قد يسبب شداً غير متناظر.',
          notesAr: 'مسار شد مرسوم مباشرة على صورة المريض'
        }
      ];
    });
  };

  const handleAdjustVectorCount = (id: string, delta: 1 | -1) => {
    const targetVec = threadVectors.find((v) => v.id === id);
    if (!targetVec) return;
    const nextCount = Math.max(1, targetVec.threadsCount + delta);
    const diff = nextCount - targetVec.threadsCount;
    if (diff === 0) return;

    setThreadVectors((prev) =>
      prev.map((v) => (v.id === id ? { ...v, threadsCount: nextCount } : v))
    );

    setDosageItems((prev) =>
      prev.map((item) =>
        item.category === 'threads'
          ? { ...item, dose: Math.max(1, item.dose + diff) }
          : item
      )
    );
  };

  const handleDeleteVector = (id: string) => {
    const targetVec = threadVectors.find((v) => v.id === id);
    setThreadVectors((prev) => prev.filter((v) => v.id !== id));
    if (targetVec) {
      setDosageItems((prev) =>
        prev.map((item) =>
          item.category === 'threads'
            ? { ...item, dose: Math.max(1, item.dose - targetVec.threadsCount) }
            : item
        )
      );
    }
  };

  const handleClearMap = () => {
    setInjectionPoints([]);
    setThreadVectors([]);
  };

  // Cumulative History Step Control Handlers (Preview / Revert / Update Step Cost)
  const handlePreviewStep = (index: number) => {
    if (index === -1) {
      setActiveStepIndex(-1);
      return;
    }
    const targetStep = editHistory[index];
    if (!targetStep) return;
    setActiveStepIndex(index);
    setResultImage(targetStep.outputImage);
  };

  const handleRevertToStep = (index: number) => {
    if (index === -1) {
      // Revert all the way back to Original Before Image
      setEditHistory([]);
      setActiveStepIndex(-1);
      setResultImage(null);
      return;
    }
    const targetStep = editHistory[index];
    if (!targetStep) return;
    const truncated = editHistory.slice(0, index + 1);
    setEditHistory(truncated);
    setActiveStepIndex(index);
    setResultImage(targetStep.outputImage);
  };

  const handleUpdateStepCost = (stepId: string, newCost: number) => {
    setEditHistory((prev) =>
      prev.map((s) =>
        s.id === stepId
          ? { ...s, stepCost: Math.max(0, newCost), isCustomCost: true }
          : s
      )
    );
  };

  // Anatomical Safety Evaluation across all active dosage items
  const safetyEvaluation = useMemo(() => {
    const itemWarnings = dosageItems.filter((item) => item.dose > item.maxSafeDose);
    const totalFillerCc = dosageItems
      .filter((i) => i.category === 'filler')
      .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);
    const totalBotoxUnits = dosageItems
      .filter((i) => i.category === 'botox')
      .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const sessionAlerts: string[] = [];
    const maxSafeSessionFiller = patientGender === 'male' ? 8.0 : 6.5;
    const maxSafeSessionBotox = patientGender === 'male' ? 110 : 90;
    if (totalFillerCc > maxSafeSessionFiller) {
      sessionAlerts.push(
        `إجمالي كمية الفيلر للجلسة الواحدة (${Math.round(totalFillerCc * 10) / 10} cc) مرتفع سريرياً؛ يُوصى طبياً بعدم تجاوز ${maxSafeSessionFiller} مل في الجلسة الواحدة وتقسيم الخطة على جلستين لتفادي الوذمة اللمفاوية.`
      );
    }
    if (totalBotoxUnits > maxSafeSessionBotox) {
      sessionAlerts.push(
        `إجمالي وحدات البوتوكس للوجه (${totalBotoxUnits} Units) يتجاوز المعدل القياسي للجلسة الواحدة؛ يرجى مراجعة توزيع الوحدات لضمان الحفاظ على التعابير الحيوية.`
      );
    }

    return {
      itemWarnings,
      sessionAlerts,
      hasAnyWarning: itemWarnings.length > 0 || sessionAlerts.length > 0
    };
  }, [dosageItems, patientGender]);

  const normalizeAllToSafeLimits = () => {
    setDosageItems((prev) => {
      const normalized = prev.map((item) =>
        item.dose > item.maxSafeDose ? { ...item, dose: item.maxSafeDose } : item
      );
      generateMapFromDosageItems(normalized);
      return normalized;
    });
  };

  const handleSimulate = async () => {
    if (!baseImage) return;
    setIsSimulating(true);
    setErrorMsg(null);
    setResultText(null);

    try {
      // CUMULATIVE MULTI-STEP CHAINING vs AUTO COMPREHENSIVE DIAGNOSIS:
      // - In 'auto' mode (تشخيص شامل تلقائي AI), ALWAYS take the ORIGINAL uploaded image (baseImage) directly, ignoring any cumulative edits.
      // - In 'custom' mode, Step N uses the outputImage from Step N-1 (or active selected step if reverted/previewing).
      const isAutoComprehensiveMode = targetingMode === 'auto';
      const effectiveBaseChain =
        editHistory.length > 0
          ? activeStepIndex >= 0 && editHistory[activeStepIndex]
            ? editHistory.slice(0, activeStepIndex + 1)
            : editHistory
          : [];
      const sourceImageForSimulation = isAutoComprehensiveMode
        ? baseImage
        : effectiveBaseChain.length > 0
        ? effectiveBaseChain[effectiveBaseChain.length - 1].outputImage
        : baseImage;

      const mimeType = sourceImageForSimulation.split(';')[0].split(':')[1];
      const base64Data = sourceImageForSimulation.split(',')[1];

      // STEP 1 (Auto Comprehensive Mode ONLY): Real Vision Facial Diagnosis against International Aesthetic Beauty Standards
      let aiDiagnosisSummaryAr = '';
      let aiOverallGoalEn = '';
      const aiDiagnosedByZone = new Map<
        string,
        {
          zoneId: string;
          priority: 'critical' | 'high' | 'moderate';
          diagnosisAr: string;
          actionPromptEn: string;
          rank: number;
        }
      >();
      let diagnosedOrderedItems: DosageItem[] | null = null;

      if (isAutoComprehensiveMode) {
        try {
          const diagRes = await fetch('/api/ai/diagnoseFace', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              base64Data,
              mimeType,
              gender: patientGender,
              allowedZoneIds: activeFacialZones.map((z) => z.id)
            })
          });
          if (diagRes.ok) {
            const diagData = await diagRes.json();
            const rawZones = Array.isArray(diagData?.diagnosedZones)
              ? diagData.diagnosedZones
              : [];
            if (rawZones.length >= 3) {
              // Ensure non-lip clinical priorities appear BEFORE lips so lips never hijack model attention
              const nonLipDiagnosed = rawZones.filter((z: any) => z.zoneId !== 'lips');
              const lipDiagnosed = rawZones.filter((z: any) => z.zoneId === 'lips');
              const orderedDiagnosed = [...nonLipDiagnosed, ...lipDiagnosed];

              orderedDiagnosed.forEach((z: any, idx: number) => {
                aiDiagnosedByZone.set(z.zoneId, {
                  zoneId: z.zoneId,
                  priority:
                    z.priority === 'critical' || z.priority === 'high' ? z.priority : 'moderate',
                  diagnosisAr: String(z.diagnosisAr || '').trim(),
                  actionPromptEn: String(z.actionPromptEn || '').trim(),
                  rank: idx + 1
                });
              });

              const orderedIds = orderedDiagnosed.map((z: any) => String(z.zoneId));
              const builtItems = buildFallbackDosages(orderedIds, patientGender, 'defined');
              // Preserve the exact diagnosed priority ordering
              diagnosedOrderedItems = orderedIds
                .map((zId) => builtItems.find((b) => b.zoneId === zId))
                .filter(Boolean) as DosageItem[];

              aiDiagnosisSummaryAr = String(diagData?.beautyStandardSummaryAr || '').trim();
              aiOverallGoalEn = String(diagData?.overallTransformationGoalEn || '').trim();

              setAutoDiagnosisReport({
                beautyStandardSummaryAr: aiDiagnosisSummaryAr,
                zones: orderedDiagnosed.map((z: any) => ({
                  zoneId: String(z.zoneId),
                  priority:
                    z.priority === 'critical' || z.priority === 'high' ? z.priority : 'moderate',
                  diagnosisAr: String(z.diagnosisAr || '').trim(),
                  actionPromptEn: String(z.actionPromptEn || '').trim()
                }))
              });
            }
          }
        } catch (diagErr) {
          console.warn('Auto visual diagnosis fallback to default comprehensive set:', diagErr);
        }
      } else {
        setAutoDiagnosisReport(null);
      }

      const rawActiveItems =
        diagnosedOrderedItems && diagnosedOrderedItems.length > 0
          ? diagnosedOrderedItems
          : dosageItems.length > 0
          ? dosageItems
          : buildFallbackDosages();

      const activeItems =
        targetingMode === 'custom'
          ? rawActiveItems.filter(
              (item) =>
                !item.zoneId ||
                selectedZones.includes(item.zoneId) ||
                !activeFacialZones.some((z) => z.id === item.zoneId)
            )
          : rawActiveItems;

      const finalActiveItems =
        activeItems.length > 0 ? activeItems : buildFallbackDosages(selectedZones);

      if (dosageItems.length === 0 || (diagnosedOrderedItems && diagnosedOrderedItems.length > 0)) {
        setDosageItems(finalActiveItems);
        generateMapFromDosageItems(finalActiveItems);
      }

      const activeZoneIds = Array.from(
        new Set(
          finalActiveItems
            .map((item) => item.zoneId)
            .filter(Boolean) as string[]
        )
      );

      const stepCalibration = computeDosageVisualCalibration(
        finalActiveItems,
        maskExpandScale
      );

      // Direct, vivid photographic visual edits (plain visual English — zero medical jargon bloat, zero timid hedging)
      const getZoneVisualActionEn = (zoneId?: string): string => {
        if (patientGender === 'male') {
          switch (zoneId) {
            case 'jawline':
              return 'DRAMATICALLY WIDEN AND CHISEL THE JAWLINE (TEXAS 90°): Push both left and right outer lower jaw corners below the ears visibly outward by 25–35% into bold, sharp, wide 90-degree square masculine jaw angles; sculpt a razor-straight bony jawline ridge from ear to chin with a bright highlight along the bone, hollow out the lower cheeks slightly above the jaw, and carve a deep dark shadow underneath the jaw separating it cleanly from the neck. Keep exact beard/stubble length untouched.';
            case 'chin':
              return 'DRAMATICALLY WIDEN & SQUARE THE CHIN: Make the bony chin visibly broader (+25%) and strongly squared horizontally into a chiseled masculine chin with clear 3D bone definition. Keep facial hair length exact.';
            case 'double_chin_lipo':
              return 'COMPLETELY REMOVE DOUBLE CHIN: Eliminate all fullness under the chin, pull the upper neck tight against the jawbone, and carve a sharp deep shadow under the jaw.';
            case 'tear_trough':
            case 'dark_circles_meso':
              return 'DRAMATIC UNDER-EYE REFRESH: Completely fill sunken under-eye hollows, completely flatten lower-eye bags, and visibly brighten dark under-eye shadows so the under-eyes look strikingly rested and smooth.';
            case 'cheeks':
              return 'SCULPTED MASCULINE CHEEKBONES: Project the outer upper cheekbones clearly outward and carve a defined chiseled hollow shadow directly below the cheekbones (no rounded feminine cheeks).';
            case 'nasolabial':
              return 'ERASE SMILE LINES: Fill and flatten 95% of the nasolabial folds beside the nose and mouth into dramatically smoother skin.';
            case 'nose':
              return 'STRAIGHTEN NOSE BRIDGE: Completely smooth any bump and straighten the nose bridge into a crisp, straight masculine nose.';
            case 'lips':
              return 'HYDRATE MALE LIPS: Smooth dry lines into healthy matte hydrated lips with zero plumping or gloss.';
            case 'forehead':
              return 'FOREHEAD BOTOX: Erase 100% of horizontal forehead wrinkles into smooth, taut refreshed skin while keeping eyebrows flat and horizontal.';
            case 'glabella':
              return 'FROWN LINES BOTOX: Erase 100% of vertical 11 frown lines between the eyebrows completely.';
            case 'crows_feet':
              return 'CROW’S FEET BOTOX: Erase 100% of wrinkles around the outer eye corners.';
            case 'masseter':
              return 'SLIM LOWER JAW MUSCLE: Visibly slim bulky outer lower-jaw width into a cleaner, sharper contour.';
            case 'salmon_exosomes':
            case 'profhilo_bap':
            case 'tone_unification':
              return 'GLASS-CLEAN MATTE SKIN: Dramatically shrink pores, smooth rough texture/scars, clear uneven blotches, and tighten skin with a clean matte finish.';
            case 'jawline_threads':
            case 'neck_threads':
              return 'SHARP JAWLINE & NECK LIFT: Pull lower-face sag and neck skin sharply upward toward the ears, creating a razor-sharp chiseled jawline border and crisp neck shadow.';
            default:
              return 'Apply a bold, immediately obvious photorealistic masculine sculpting upgrade to this area.';
          }
        }
        // High-glamour luxury clinic visual transformations for Female patients (dramatic, unmistakable even on young faces!)
        switch (zoneId) {
          case 'lips':
            return 'DRAMATIC PLUMP SCULPTED LIPS (+55–65% VOLUME): Make both the upper and lower lips unmistakably thicker, taller, fuller, plush, and pillowy—visibly larger than the original lips—with a sharply defined, lifted Cupid’s bow and crisp vermilion border matching the selected lip style (luxury celebrity filler look, clearly obvious at a glance).';
          case 'cheeks':
            return 'DRAMATIC HIGH SUPERMODEL CHEEKBONES: Visibly lift and build noticeably fuller, higher, prominent sculpted cheekbones with a bright 3D specular highlight across the upper cheekbones and a clearly sculpted, hollowed cheek contour shadow directly beneath the cheekbones (unmistakably more contoured and lifted than the original face).';
          case 'jawline':
          case 'jawline_threads':
            return 'DRAMATIC RAZOR-SHARP TEXAS JAWLINE (HIGH-FASHION SCULPTED JAW): Dramatically reshape the soft/oval lower face into a bold, sharp, high-fashion angular sculpted Texas jawline: visibly widen and sharpen the left and right lower jaw corners below the ears into crisp defined bony angles, pull the jawline into a razor-straight diagonal sculpted bone edge all the way to the chin, slim away all lower-cheek softness, add a bright sculpted highlight along the jawbone edge, and carve a strong, deep dark shadow directly beneath the jawbone separating the face sharply from the neck.';
          case 'chin':
            return 'SCULPTED SHARP V-CHIN: Visibly reshape, project forward, and slightly elongate the chin into a sleek, defined, sculpted sharp V-shape / heart apex that balances dramatically with the cheekbones and jawline.';
          case 'tear_trough':
          case 'dark_circles_meso':
            return 'COMPLETE UNDER-EYE REJUVENATION: Completely erase all under-eye hollows, grooves, puffiness, and dark circles—making the under-eye area dramatically plumper, smoother, brighter, and completely luminous.';
          case 'double_chin_lipo':
          case 'neck_threads':
            return 'COMPLETELY REMOVE DOUBLE CHIN: Eliminate 100% of submental fullness under the chin, pull upper-neck skin taut against the jawbone, and carve a deep razor-clean shadow under the jaw.';
          case 'jowl_lipo':
            return 'SLIM LOWER CHEEKS / JOWLS: Completely eliminate lower-cheek fullness beside the mouth, pulling the lower face noticeably slimmer and tighter into a sharp jawline.';
          case 'nasolabial':
            return 'COMPLETELY ERASE SMILE LINES: Fill, lift, and flatten 95% of the nasolabial smile folds from the sides of the nose to the mouth corners into smooth, lifted midface skin.';
          case 'nose':
            return 'SCULPTED NOSE REFINEMENT: Smooth any dorsal bump, straighten the nose bridge cleanly, and subtly lift and refine the nose tip into a sleek sculpted profile.';
          case 'forehead':
            return 'FOREHEAD BOTOX: Completely erase 100% of forehead wrinkles and fine lines into glassy-smooth, taut refreshed forehead skin.';
          case 'glabella':
            return 'FROWN LINES BOTOX: Completely erase 100% of vertical frown lines and creases between the eyebrows.';
          case 'crows_feet':
            return 'CROW’S FEET BOTOX: Completely erase 100% of outer-eye wrinkles into smooth taut skin.';
          case 'brow_lift':
          case 'fox_eye_threads':
            return 'DRAMATIC FOX-EYE BROW LIFT: Visibly lift and pull the outer tails of both eyebrows noticeably higher (+5–7mm) into a striking, sculpted lifted fox-eye brow arch.';
          case 'masseter':
            return 'DRAMATIC V-LINE JAW SLIMMING: Visibly slim the lower outer jaw width inward into a noticeably sleeker, sharper V-shaped lower face.';
          case 'midface_threads':
            return 'DRAMATIC MIDFACE CHEEK LIFT: Pull midface cheek tissue visibly upward and outward, lifting the cheeks high and flattening smile lines dramatically.';
          case 'melasma_cheeks':
          case 'tone_unification':
            return 'FLAWLESS PORCELAIN SKIN TONE: Completely clear pigmentation patches, melasma, and uneven dark spots into bright, uniform luminous skin.';
          case 'profhilo_bap':
          case 'salmon_exosomes':
          case 'amber_jalupro':
            return 'LUMINOUS GLASS SKIN: Visibly tighten skin texture, dramatically shrink pores, and give a radiant hydrated dewy glass-skin glow.';
          case 'gummy_bunny':
            return 'SMOOTH BUNNY LINES: Completely erase nose-bridge bunny lines and relax upper-lip tension.';
          default:
            return 'Apply a bold, immediately obvious luxury aesthetic clinic sculpting upgrade to this area.';
        }
      };

      // Build clean, pure-English visual edit list (no Arabic noise, no medical jargon bloat)
      const quantitativeProtocolEn = finalActiveItems
        .map((item, idx) => {
          const zone = findZoneMetadata(item.zoneId || item.zoneAr, item.category);
          const shapeList = getShapePresetsForZone(item.zoneId, patientGender, item.category);
          const matchedShape =
            shapeList.find((s) => s.id === item.shapeId) || shapeList[0];
          const shapePrompt =
            item.shapePromptEn || matchedShape?.promptDescEn || '';
          const diagnosedEntry = item.zoneId ? aiDiagnosedByZone.get(item.zoneId) : undefined;
          const visualDirective = diagnosedEntry?.actionPromptEn
            ? `${diagnosedEntry.actionPromptEn} ${getZoneVisualActionEn(item.zoneId)}`
            : getZoneVisualActionEn(item.zoneId);

          return `${idx + 1}. ${(zone?.labelEn || item.zoneId || 'TARGET ZONE').toUpperCase()}: ${
            shapePrompt ? `${shapePrompt} ` : ''
          }${visualDirective}`;
        })
        .join('\n');

      const filteredPoints = injectionPoints.filter(
        (p) => !p.zoneId || activeZoneIds.includes(p.zoneId) || p.zoneId.startsWith('custom')
      );
      const filteredVectors = threadVectors.filter(
        (v) => !v.zoneId || activeZoneIds.includes(v.zoneId)
      );

      const effectiveIntensity: IntensityLevel = isAutoComprehensiveMode ? 'defined' : intensity;
      const intensityStrengthBannerEn =
        effectiveIntensity === 'subtle'
          ? 'TRANSFORMATION STRENGTH: CLEAR & NOTICEABLE (visibly enhanced, never timid or invisible).'
          : effectiveIntensity === 'balanced'
          ? 'TRANSFORMATION STRENGTH: STRONG LUXURY CLINIC MAKEOVER (135% clear sculpted volume, contour, and smoothness—immediately unmistakable).'
          : 'TRANSFORMATION STRENGTH: BOLD HIGH-GLAMOUR LUXURY CLINIC MAKEOVER (150% DRAMATIC SCULPTING—unmistakably fuller plush lips, dramatically higher sculpted cheekbones, razor-sharp angular Texas jawline, sculpted chin, and glassy Botox smoothness! Even if the person already looks young or attractive, DO NOT leave target areas unchanged—make the cosmetic sculpting upgrade dramatic and obvious at first glance while keeping photorealistic lighting and real skin texture).';

      const maleAnatomicalGuardrailsEn =
        patientGender === 'male'
          ? `\nMALE RULES: Keep existing beard/stubble/goatee exact same length (never grow beard hair). Keep eyebrows flat and horizontal, matte skin, zero lip gloss or feminine rounding.`
          : '';

      // Anti-Distortion Prompt Harmonizer for Optional «ملاحظات خاصة» (skips API call if empty)
      const trimmedSpecialNotes = specialNotes.trim();
      const harmonizedNote = trimmedSpecialNotes
        ? await harmonizeSpecialNote({
            rawNote: trimmedSpecialNotes,
            serviceContext: isAutoComprehensiveMode
              ? 'Comprehensive full-face non-surgical aesthetic clinical simulation (filler, botox, skin, contour)'
              : `Localized non-surgical clinical aesthetic simulation (${finalActiveItems
                  .map((i) => CATEGORY_META[i.category].id)
                  .join(', ')})`,
            allowedZones: finalActiveItems.map(
              (i) => findZoneMetadata(i.zoneId || i.zoneAr, i.category)?.labelEn || i.zoneAr
            ),
            gender: patientGender,
            mode: effectiveBaseChain.length > 0 && !isAutoComprehensiveMode ? 'refine' : 'generate',
          })
        : null;

      const guardedSpecialNotesBlock = buildGuardedSpecialNotesPromptBlock(harmonizedNote);

      // Clean positive preservation sentence — NEVER list selected zones inside a "Do NOT alter" sentence!
      const preservedParts: string[] = ['eyes and iris color', 'hair', 'clothing', 'pose', 'lighting', 'background'];
      if (!activeZoneIds.includes('nose')) preservedParts.splice(1, 0, 'nose shape');
      if (!activeZoneIds.some((z) => ['brow_lift', 'fox_eye_threads', 'forehead', 'glabella'].includes(z))) {
        preservedParts.splice(1, 0, 'eyebrows');
      }
      if (!activeZoneIds.includes('lips')) preservedParts.splice(1, 0, 'lips');

      const hasJawlineOrTexasSelected = activeZoneIds.some(
        (z) => z === 'jawline' || z === 'jawline_threads'
      );
      const sharpTexasDirectiveEn = hasJawlineOrTexasSelected
        ? `\nCRITICAL TEXAS JAWLINE REQUIREMENT: Transform the jaw contour DRAMATICALLY—visibly flare and sharpen the outer lower jaw corners below the ears (${
            patientGender === 'male' ? 'wide chiseled 90-degree square masculine jaw' : 'sharp high-fashion angular sculpted feminine Texas jaw'
          }), make the jawline edge razor-straight from ear to chin with a bright highlight ridge on the bone and a strong dark sculpted shadow underneath separating the jaw cleanly from the neck.`
        : '';

      const imagePrompt = `SINGLE-PORTRAIT PHOTO EDIT ONLY: Return ONE single portrait of this exact same ${
        patientGender === 'male' ? 'man' : 'woman'
      } in the EXACT same head position, scale, and camera frame as the input photo (NEVER output a split-screen, collage, white divider line, or two faces!).
Apply a DRAMATIC, UNMISTAKABLE photorealistic luxury cosmetic filler, Botox & facial sculpting transformation directly onto this single portrait.
${aiOverallGoalEn && isAutoComprehensiveMode ? `OVERALL BEAUTY GOAL: ${aiOverallGoalEn}\n` : ''}${intensityStrengthBannerEn}

APPLY ALL OF THESE DRAMATIC VISUAL TRANSFORMATIONS BOLDLY AND CLEARLY:
${quantitativeProtocolEn}${sharpTexasDirectiveEn}${maleAnatomicalGuardrailsEn}${guardedSpecialNotesBlock}

STRICT OUTPUT RULES:
- Output ONE SINGLE full-frame portrait aligned 1:1 to the input photo (no split panels, no duplicate faces, no borders, no text).
- Keep the exact same ${
        patientGender === 'male' ? 'man' : 'woman'
      } with the same ${preservedParts.join(', ')} and photorealistic photography quality.
- Do NOT be timid or subtle on the numbered target areas above—every single numbered zone MUST show a bold, dramatic, immediately obvious sculpted transformation.`;

      const fallbackConciseImagePrompt = `Single-portrait photorealistic cosmetic sculpting edit (output ONE single portrait aligned 1:1 to the input photo—never a collage or split screen) for this ${
        patientGender === 'male'
          ? 'man — dramatic masculine jawline/chin/skin sculpting, flat brows, exact beard length'
          : 'woman — bold glamorous sculpted filler & Botox makeover'
      }. Dramatically and visibly transform ALL of these areas (NOT subtle): ${finalActiveItems
        .map((i) => getZoneVisualActionEn(i.zoneId))
        .join(' | ')}.${guardedSpecialNotesBlock} Keep the same person, ${preservedParts.join(', ')}, and exact single-photo framing.`;

      const clinicalPlanPrompt = `أنت استشاري طب تجميل وجلدية ولاجراحي خبير. قم بفحص **الصورة الأصلية الخام** لـ${
        patientGender === 'male'
          ? 'المريض (قسم تجميل الرجال — مع مراعاة سماكة الجلد الرجالي، قوة العضلات التعبيرية، الحفاظ التام على اللحية والشارب، استقامة الحاجب الأفقي دون رفع أنثوي، ونحت الفك العريض والذقن المربع)'
          : 'المريضة (قسم تجميل النساء)'
      } ومراجعة الرسمات/الستايلات ومراحل الامتلاء والبروز الـ 4 المحددة أدناه (${
        isAutoComprehensiveMode
          ? 'وضع التشخيص الشامل التلقائي AI على الصورة الأصلية مباشرة دون الاعتماد على أي تعديلات تراكمية سابقة'
          : `الخطوة التراكمية رقم ${effectiveBaseChain.length + 1}`
      }) لإصدار التقييم الطبي والتشريحي الدقيق:

القسم السريري: ${patientGender === 'male' ? 'قسم الرجال (Men’s Aesthetics & Brotox)' : 'قسم النساء (Women’s Aesthetics)'}
الرسمات ومراحل الامتلاء/النحت المحددة حالياً (نظام 4 مراحل بدلاً من السيسيات):
${finalActiveItems
  .map(
    (i) =>
      `- ${i.zoneAr} (${CATEGORY_META[i.category].shortAr}): الرسمة/الستايل = "${
        i.shapeLabelAr || i.materialAr
      }" • المستوى = ${STAGE_CONFIG[i.stage || 2].labelAr}`
  )
  .join('\n')}${
        trimmedSpecialNotes
          ? `\nملاحظات خاصة من المريض/الطبيب: "${trimmedSpecialNotes}" (يرجى الإشارة باختصار لكيفية مراعاتها بأمان وتوازن).`
          : ''
      }

المطلوب إرجاع النتيجة بصيغة JSON حصراً وفق الهيكل التالي:
{
  "clinicalSummaryAr": "تقرير طبي وتجميلي مفصل باللغة العربية يشرح التقييم التشريحي للوجه والرقبة، ومدى تناسق الرسمة المختارة ومرحلة الامتلاء/النحت (من المرحلة 1 إلى المرحلة 4) مع ملامح المريض، مع ذكر الطبقة التشريحية وتوصيات العناية دون استخدام أرقام السيسيات."
}`;

      const requestSimulatedImage = async (
        promptText: string,
        modelName: string,
        reqConfig?: Record<string, any>
      ) => {
        const r = await fetch('/api/ai/generateContent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelName,
            contents: {
              parts: [
                { inlineData: { data: base64Data, mimeType } },
                { text: promptText }
              ]
            },
            ...(reqConfig ? { config: reqConfig } : {})
          })
        });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || `Image API error: ${r.status}`);
        }
        return r.json();
      };

      const imagePromise = requestSimulatedImage(
        imagePrompt,
        selectedAiModel,
        getImageRequestConfig()
      ).catch(async (firstErr) => {
        console.warn(
          `Primary image simulation attempt (${selectedAiModel}) failed, retrying with concise prompt:`,
          firstErr
        );
        return requestSimulatedImage(fallbackConciseImagePrompt, 'gemini-3.1-flash-lite-image');
      });

      const textPromise = fetch('/api/ai/generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { inlineData: { data: base64Data, mimeType } },
              { text: clinicalPlanPrompt }
            ]
          },
          config: {
            responseMimeType: 'application/json'
          }
        })
      }).then(async (r) => {
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || `Text API error: ${r.status}`);
        }
        return r.json();
      });

      const [imageSettled, textSettled] = await Promise.allSettled([imagePromise, textPromise]);

      // Extract Generated Image & Apply Anatomical Region-Lock Pixel Compositing on top of sourceImageForSimulation
      let foundImage = false;
      if (imageSettled.status === 'fulfilled' && imageSettled.value) {
        for (const candidate of imageSettled.value.candidates || []) {
          for (const part of candidate.content?.parts || []) {
            if (part.inlineData) {
              const rawResultUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
              let finalCompositedUrl = rawResultUrl;

              // Silently apply mathematical 478-Point Anatomical Pixel-Lock with Stage-Calibrated Mask Dilation in background
              if (regionLockEnabled && (activeZoneIds.length > 0 || manualMaskStrokes.length > 0)) {
                const maskRes = await generateAnatomicalZoneMask({
                  imageBase64: sourceImageForSimulation,
                  activeZoneIds,
                  injectionPoints: filteredPoints,
                  threadVectors: filteredVectors,
                  manualStrokes: manualMaskStrokes,
                  featherMultiplier: maskFeatherLevel,
                  expandScaleMultiplier: Math.max(
                    stepCalibration.calibratedExpandScale,
                    hasJawlineOrTexasSelected ? 1.28 : 1.22
                  ),
                  strictOrganCutout,
                  meshStyle
                });
                if (maskRes) {
                  setMaskPreviewUrl(maskRes.maskPreviewDataUrl);
                  setMeshOverlayUrl(maskRes.meshOverlayDataUrl);
                  setLandmarkTelemetry({
                    detected: maskRes.landmarksDetected,
                    total: maskRes.totalLandmarksCount || 478,
                    unlocked: maskRes.unlockedLandmarksCount,
                    locked: maskRes.lockedLandmarksCount,
                    lockedPixelsPct: maskRes.lockedPixelsPct
                  });
                  const preserveSculptAndBrightening = activeZoneIds.some((z) =>
                    [
                      'tear_trough',
                      'dark_circles_meso',
                      'melasma_cheeks',
                      'tone_unification',
                      'profhilo_bap',
                      'salmon_exosomes',
                      'jawline',
                      'jawline_threads',
                      'cheeks',
                      'chin',
                      'lips'
                    ].includes(z)
                  );
                  finalCompositedUrl = await compositeRegionLockedImage(
                    sourceImageForSimulation,
                    rawResultUrl,
                    maskRes.maskAlphaDataUrl,
                    colorHarmonization,
                    preserveSculptAndBrightening
                  );
                }
              }

              // Record structured CumulativeEditStep in editHistory
              const primaryItem = finalActiveItems[0];
              const primaryCategory = primaryItem?.category || 'filler';
              const combinedZoneLabel = isAutoComprehensiveMode
                ? patientGender === 'male'
                  ? 'تشخيص رجالي شامل تلقائي (من الصورة الأصلية)'
                  : 'تشخيص شامل تلقائي (من الصورة الأصلية)'
                : finalActiveItems
                    .map((i) => i.zoneAr.split('(')[0].trim())
                    .join(' + ');
              const combinedShapeLabel = Array.from(
                new Set(finalActiveItems.map((i) => i.shapeLabelAr || i.materialAr))
              ).join(' + ');
              const primaryStage: StageLevel = primaryItem?.stage || 2;
              const totalStepDose =
                Math.round(
                  finalActiveItems.reduce((acc, i) => acc + (Number(i.dose) || 0), 0) * 10
                ) / 10;
              const stepUnitPrice = getUnitPriceByCategory(primaryCategory);
              const computedStepCost = finalActiveItems.reduce(
                (acc, i) => acc + calculateItemStepCost(i.category, Number(i.dose) || 0),
                0
              );

              const newStep: CumulativeEditStep = {
                stepNumber: effectiveBaseChain.length + 1,
                id: `step-${Date.now()}`,
                inputImage: sourceImageForSimulation,
                outputImage: finalCompositedUrl,
                isFromOriginalBase: isAutoComprehensiveMode,
                category: primaryCategory,
                targetZone: combinedZoneLabel || 'منطقة علاجية',
                targetZoneIds: activeZoneIds,
                materialBrand: combinedShapeLabel || CATEGORY_META[primaryCategory].shortAr,
                shapeId: primaryItem?.shapeId,
                shapeLabelAr: combinedShapeLabel,
                stage: primaryStage,
                dosageAmount: totalStepDose,
                dosageUnit: primaryItem?.unit || CATEGORY_META[primaryCategory].unit,
                unitPrice: stepUnitPrice,
                stepCost: computedStepCost,
                isSafe: true,
                maxSafeDose: 4,
                anatomicalLayerAr: finalActiveItems
                  .map((i) => i.anatomicalLayerAr)
                  .filter(Boolean)
                  .join(' • '),
                notesAr: finalActiveItems
                  .map((i) => `${STAGE_CONFIG[i.stage || 2].labelAr} — ${i.notesAr}`)
                  .filter(Boolean)
                  .join(' • '),
                injectionMapSnapshot: {
                  points: [...filteredPoints],
                  vectors: [...filteredVectors]
                },
                timestamp: new Date().toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              };

              const updatedHistory = [...effectiveBaseChain, newStep];
              setResultImage(finalCompositedUrl);
              setEditHistory(updatedHistory);
              setActiveStepIndex(updatedHistory.length - 1);
              foundImage = true;
              setShowMaskPreview(false);
              setCanvasTab('comparison');
              break;
            }
          }
          if (foundImage) break;
        }
      }

      if (!foundImage) {
        setErrorMsg(
          'تعذر توليد المعاينة البصرية لهذه الصورة بسبب قيود الحماية على الصور، ولكن تم إصدار التقييم الطبي وخطة الرسمات والمراحل أدناه.'
        );
      }

      // Extract Clinical JSON Plan
      let rawText = '';
      if (textSettled.status === 'fulfilled' && textSettled.value) {
        for (const candidate of textSettled.value.candidates || []) {
          for (const part of candidate.content?.parts || []) {
            if (part.text) {
              rawText += part.text;
            }
          }
        }
      }

      if (rawText) {
        try {
          const cleanedJson = rawText
            .replace(/^```json\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          const parsed = JSON.parse(cleanedJson);
          if (parsed.clinicalSummaryAr) {
            setResultText(parsed.clinicalSummaryAr);
          }
        } catch {
          setResultText(rawText);
        }
      }
    } catch (error: any) {
      console.error('Simulation failed:', error);
      setErrorMsg(
        error?.message || 'حدث خطأ أثناء تشغيل المحاكاة السريرية. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSimulating(false);
    }
  };

  // Post-Generation Direct Refinement Handler (edits directly on top of the current generated result)
  const handlePostResultRefine = async () => {
    const trimmedEdit = postResultEditNotes.trim();
    const currentImageSource =
      activeStepIndex >= 0 && editHistory[activeStepIndex]
        ? editHistory[activeStepIndex].outputImage
        : resultImage || baseImage;

    if (!currentImageSource || !trimmedEdit || isSimulating) return;

    setIsSimulating(true);
    setErrorMsg(null);

    try {
      const effectiveBaseChain =
        activeStepIndex === -1
          ? []
          : activeStepIndex >= 0
          ? editHistory.slice(0, activeStepIndex + 1)
          : editHistory;

      const harmonized = await harmonizeSpecialNote({
        rawNote: trimmedEdit,
        serviceContext: 'Post-generation micro-refinement on an existing non-surgical facial aesthetic simulation',
        allowedZones: activeFacialZones
          .filter((z) => selectedZones.includes(z.id))
          .map((z) => z.labelEn),
        gender: patientGender,
        mode: 'refine',
      });

      const refinedDirectiveBlock = buildGuardedSpecialNotesPromptBlock(harmonized);

      const mimeMatch = currentImageSource.match(/^data:(image\/[a-zA-Z+]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const base64Data = currentImageSource.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

      const maleGuardrail =
        patientGender === 'male'
          ? '\nMANDATORY MALE GUARDRAIL: Do NOT grow, lengthen, or thicken any beard, goatee, or facial hair, and avoid any feminization.'
          : '';

      const refinePrompt = `Photorealistic post-generation portrait micro-refinement edit on the provided clinical simulation image.
Apply ONLY the client's requested refinement below with realistic soft-tissue anatomy, natural skin pores, and seamless blending.
Keep the exact same person, facial identity, camera angle, pose, lighting, hair, clothing, and background 100% unchanged.${maleGuardrail}
${
  refinedDirectiveBlock ||
  `CLIENT REFINEMENT REQUEST: Apply the following adjustment gently and photorealistically: "${trimmedEdit}"`
}
Return ONLY the single refined photorealistic portrait image.`;

      const fallbackPrompt = `Portrait photo micro-refinement: Apply this subtle realistic adjustment to the provided portrait while keeping identity, pose, lighting, and background unchanged: ${
        harmonized.safeRefinementEn || trimmedEdit
      }`;

      const callRefineImage = async (promptText: string, modelName: string, reqConfig?: Record<string, any>) => {
        const r = await fetch('/api/ai/generateContent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelName,
            contents: {
              parts: [
                { inlineData: { data: base64Data, mimeType } },
                { text: promptText },
              ],
            },
            ...(reqConfig ? { config: reqConfig } : {}),
          }),
        });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || `Image API error: ${r.status}`);
        }
        return r.json();
      };

      const refineResponse = await callRefineImage(
        refinePrompt,
        selectedAiModel,
        getImageRequestConfig()
      ).catch(async (err) => {
        console.warn('Primary post-generation refine failed, retrying with lite model:', err);
        return callRefineImage(fallbackPrompt, 'gemini-3.1-flash-lite-image');
      });

      let refinedUrl: string | null = null;
      for (const candidate of refineResponse?.candidates || []) {
        for (const part of candidate.content?.parts || []) {
          if (part.inlineData?.data) {
            refinedUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
            break;
          }
        }
        if (refinedUrl) break;
      }

      if (!refinedUrl) {
        throw new Error('تعذر توليد التعديل المطلوب، يرجى إعادة صياغة الملاحظة والمحاولة مرة أخرى.');
      }

      const lastStep = effectiveBaseChain[effectiveBaseChain.length - 1];
      const newStep: CumulativeEditStep = {
        stepNumber: effectiveBaseChain.length + 1,
        id: `step-refine-${Date.now()}`,
        inputImage: currentImageSource,
        outputImage: refinedUrl,
        isFromOriginalBase: false,
        category: lastStep?.category || 'filler',
        targetZone: 'تعديل إضافي بعد التوليد',
        targetZoneIds: lastStep?.targetZoneIds || selectedZones,
        materialBrand: trimmedEdit.slice(0, 48),
        shapeId: lastStep?.shapeId,
        shapeLabelAr: trimmedEdit.slice(0, 48),
        stage: lastStep?.stage || 2,
        dosageAmount: 0,
        dosageUnit: lastStep?.dosageUnit || 'cc',
        unitPrice: 0,
        stepCost: 0,
        isSafe: true,
        maxSafeDose: 4,
        anatomicalLayerAr: lastStep?.anatomicalLayerAr || 'تحسين مخصص بعد المحاكاة',
        notesAr: trimmedEdit,
        injectionMapSnapshot: {
          points: [...injectionPoints],
          vectors: [...threadVectors],
        },
        timestamp: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      const updatedHistory = [...effectiveBaseChain, newStep];
      setResultImage(refinedUrl);
      setEditHistory(updatedHistory);
      setActiveStepIndex(updatedHistory.length - 1);
      setPostResultEditNotes('');
      setCanvasTab('comparison');
    } catch (error: any) {
      console.error('Post-result refinement failed:', error);
      setErrorMsg(
        error?.message || 'حدث خطأ أثناء تطبيق التعديل الإضافي على النتيجة. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSimulating(false);
    }
  };

  // Dosage Table Handlers
  const updateDosageItem = (id: string, field: keyof DosageItem, value: any) => {
    setDosageItems((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== id) return item;
        if (field === 'category') {
          const newCat = value as TreatmentCategory;
          const meta = CATEGORY_META[newCat];
          return {
            ...item,
            category: newCat,
            unit: meta.unit,
            maxSafeDose: meta.defaultMaxSafe,
            dose: formatDoseByCategory(newCat, item.dose)
          };
        }
        return { ...item, [field]: value };
      });
      return updated;
    });
  };

  const adjustDose = (id: string, direction: 1 | -1) => {
    setDosageItems((prev) => {
      const updated = prev.map((item) => {
        if (item.id !== id) return item;
        const meta = CATEGORY_META[item.category];
        const nextVal =
          item.category === 'filler'
            ? Math.max(meta.minDose, Math.round((item.dose + direction * meta.step) * 10) / 10)
            : Math.max(meta.minDose, Math.round(item.dose + direction * meta.step));
        return { ...item, dose: nextVal };
      });
      generateMapFromDosageItems(updated);
      return updated;
    });
  };

  const normalizeSingleItemDose = (id: string) => {
    setDosageItems((prev) => {
      const updated = prev.map((item) =>
        item.id === id ? { ...item, dose: item.maxSafeDose } : item
      );
      generateMapFromDosageItems(updated);
      return updated;
    });
  };

  const removeDosageItem = (id: string) => {
    setDosageItems((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      generateMapFromDosageItems(updated);
      return updated;
    });
  };

  const addDosageItem = (category: TreatmentCategory) => {
    const meta = CATEGORY_META[category];
    const defaults: Record<
      TreatmentCategory,
      {
        zoneAr: string;
        materialAr: string;
        dose: number;
        maxSafe: number;
        layerAr: string;
        riskAr: string;
        notesAr: string;
      }
    > = {
      filler: {
        zoneAr: 'منطقة فيلر إضافية',
        materialAr: 'فيلر حمض الهيالورونيك (HA Filler)',
        dose: 1.0,
        maxSafe: 2.0,
        layerAr: 'فوق السمحاق العظمي أو الأدمة العميقة',
        riskAr: 'تجاوز 2.0 مل في منطقة واحدة قد يسبب امتلاءً مفرطاً أو ضغطاً وعائياً.',
        notesAr: 'تعديل وموازنة الحجم'
      },
      botox: {
        zoneAr: 'منطقة بوتوكس إضافية',
        materialAr: 'بوتوكس (Botulinum Toxin Type A)',
        dose: 10,
        maxSafe: 24,
        layerAr: 'حقن عضلي دقيق (Intramuscular)',
        riskAr: 'تجاوز الجرعة القصوى للعضلة قد يسبب ارتخاءً في العضلات المجاورة.',
        notesAr: 'إرخاء العضلة التعبيرية'
      },
      pigmentation: {
        zoneAr: 'جلسة تفتيح وتصبغات',
        materialAr: 'إبر الترانيكساميك والجلوتاثيون للتفتيح',
        dose: 1,
        maxSafe: 2,
        layerAr: 'أدمي سطحي (Intradermal Mesotherapy)',
        riskAr: 'يُنصح بعدم تجاوز أمبولتين في الجلسة لتفادي التهيج الجلدي.',
        notesAr: 'حقن ميزوثيرابي سطحي لتوحيد اللون'
      },
      skinbooster: {
        zoneAr: 'إبرة نضارة وشد مائي',
        materialAr: 'بروفايلو / سلمون DNA / إكسوزوم',
        dose: 1,
        maxSafe: 2,
        layerAr: 'نقاط BAP الحيوية في الأدمة العميقة',
        riskAr: 'إبرتان كحد أقصى في الجلسة الواحدة للوجه والرقبة.',
        notesAr: 'توزيع نقاط النضارة والشد الحيوي'
      },
      threads: {
        zoneAr: 'منطقة شد بالخيوط',
        materialAr: 'خيوط شد تجميلية قابلة للذوبان (PDO/PCL)',
        dose: 4,
        maxSafe: 8,
        layerAr: 'تحت الجلد فوق طبقة SMAS',
        riskAr: 'تجاوز 8 خيوط في المنطقة الواحدة قد يسبب شداً غير متناظر.',
        notesAr: 'شد الأنسجة باتجاه الرفع التشريحي'
      },
      lipolysis: {
        zoneAr: 'منطقة إذابة دهون موضعية',
        materialAr: 'إبر إذابة الدهون (Deoxycholic / LemonBottle)',
        dose: 1,
        maxSafe: 2,
        layerAr: 'الطبقة الدهنية السطحية (Pre-platysmal Fat)',
        riskAr: 'تجاوز أمبولتين في الجلسة يرفع خطر التورم الشديد.',
        notesAr: 'توزيع شبكي في الطبقة الدهنية السطحية'
      }
    };

    const def = defaults[category];
    setDosageItems((prev) => {
      const updated: DosageItem[] = [
        ...prev,
        {
          id: `custom-${Date.now()}`,
          zoneAr: def.zoneAr,
          category,
          materialAr: def.materialAr,
          dose: def.dose,
          unit: meta.unit,
          maxSafeDose: def.maxSafe,
          anatomicalLayerAr: def.layerAr,
          overdoseRiskAr: def.riskAr,
          notesAr: def.notesAr
        }
      ];
      generateMapFromDosageItems(updated);
      return updated;
    });
  };

  // Clinic Summary & Cost Calculations (syncs with Cumulative editHistory when steps exist, or planned dosageItems before simulation)
  const summaryStats = useMemo(() => {
    const useHistory = editHistory.length > 0;

    const totalFillerCc = useHistory
      ? editHistory
          .filter((s) => s.category === 'filler')
          .reduce((acc, cur) => acc + (Number(cur.dosageAmount) || 0), 0)
      : dosageItems
          .filter((i) => i.category === 'filler')
          .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const totalBotoxUnits = useHistory
      ? editHistory
          .filter((s) => s.category === 'botox')
          .reduce((acc, cur) => acc + (Number(cur.dosageAmount) || 0), 0)
      : dosageItems
          .filter((i) => i.category === 'botox')
          .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const totalPigmentationVials = useHistory
      ? editHistory
          .filter((s) => s.category === 'pigmentation')
          .reduce((acc, cur) => acc + (Number(cur.dosageAmount) || 0), 0)
      : dosageItems
          .filter((i) => i.category === 'pigmentation')
          .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const totalSkinboosterSyringes = useHistory
      ? editHistory
          .filter((s) => s.category === 'skinbooster')
          .reduce((acc, cur) => acc + (Number(cur.dosageAmount) || 0), 0)
      : dosageItems
          .filter((i) => i.category === 'skinbooster')
          .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const totalThreadsCount = useHistory
      ? editHistory
          .filter((s) => s.category === 'threads')
          .reduce((acc, cur) => acc + (Number(cur.dosageAmount) || 0), 0)
      : dosageItems
          .filter((i) => i.category === 'threads')
          .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const totalLipolysisVials = useHistory
      ? editHistory
          .filter((s) => s.category === 'lipolysis')
          .reduce((acc, cur) => acc + (Number(cur.dosageAmount) || 0), 0)
      : dosageItems
          .filter((i) => i.category === 'lipolysis')
          .reduce((acc, cur) => acc + (Number(cur.dose) || 0), 0);

    const estimatedFillerSyringes = Math.ceil(totalFillerCc);

    const fillerCost = Math.round(totalFillerCc * (Number(fillerPricePerSyringe) || 0));
    const botoxCost = Math.round(totalBotoxUnits * (Number(botoxPricePerUnit) || 0));
    const pigmentationCost = Math.round(
      totalPigmentationVials * (Number(pigmentationPricePerVial) || 0)
    );
    const skinboosterCost = Math.round(
      totalSkinboosterSyringes * (Number(skinboosterPricePerSyringe) || 0)
    );
    const threadsCost = Math.round(totalThreadsCount * (Number(threadPricePerPiece) || 0));
    const lipolysisCost = Math.round(
      totalLipolysisVials * (Number(lipolysisPricePerVial) || 0)
    );

    const subtotalCost = useHistory
      ? editHistory.reduce(
          (acc, step) =>
            acc +
            (step.isCustomCost
              ? step.stepCost
              : calculateItemStepCost(step.category, step.dosageAmount)),
          0
        )
      : fillerCost +
        botoxCost +
        pigmentationCost +
        skinboosterCost +
        threadsCost +
        lipolysisCost;

    const rawDiscount =
      discountType === 'percent'
        ? Math.round((subtotalCost * Math.min(100, Math.max(0, Number(discountValue) || 0))) / 100)
        : Math.min(subtotalCost, Math.max(0, Number(discountValue) || 0));

    const totalEstimatedCost = Math.max(0, subtotalCost - rawDiscount);

    return {
      totalFillerCc: Math.round(totalFillerCc * 10) / 10,
      estimatedFillerSyringes,
      totalBotoxUnits: Math.round(totalBotoxUnits),
      totalPigmentationVials: Math.round(totalPigmentationVials),
      totalSkinboosterSyringes: Math.round(totalSkinboosterSyringes),
      totalThreadsCount: Math.round(totalThreadsCount),
      totalLipolysisVials: Math.round(totalLipolysisVials),
      fillerCost,
      botoxCost,
      pigmentationCost,
      skinboosterCost,
      threadsCost,
      lipolysisCost,
      subtotalCost,
      discountAmount: rawDiscount,
      totalEstimatedCost
    };
  }, [
    editHistory,
    dosageItems,
    fillerPricePerSyringe,
    botoxPricePerUnit,
    pigmentationPricePerVial,
    skinboosterPricePerSyringe,
    threadPricePerPiece,
    lipolysisPricePerVial,
    discountType,
    discountValue
  ]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setClinicLogo(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const filteredZones = useMemo(() => {
    if (activeCategoryFilter === 'all') return activeFacialZones;
    return activeFacialZones.filter((z) => z.category === activeCategoryFilter);
  }, [activeCategoryFilter, activeFacialZones]);

  const handlePrintReport = () => {
    window.print();
  };

  const todayFormatted = new Date().toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Resolve active step for Comparison Slider
  const currentDisplayedStep =
    activeStepIndex >= 0 && editHistory[activeStepIndex]
      ? editHistory[activeStepIndex]
      : editHistory.length > 0 && activeStepIndex !== -1
      ? editHistory[editHistory.length - 1]
      : null;

  const sliderBeforeImg =
    comparisonMode === 'prev_step_vs_current' && currentDisplayedStep
      ? currentDisplayedStep.inputImage
      : baseImage;

  const rawSliderAfterImg =
    activeStepIndex === -1
      ? null
      : currentDisplayedStep
      ? currentDisplayedStep.outputImage
      : resultImage;

  // Persist Studio Theme
  // Cycle simulation progress stage text while simulating
  useEffect(() => {
    if (!isSimulating) {
      setSimScanStage(0);
      return;
    }
    const timer = setInterval(() => {
      setSimScanStage((prev) => (prev + 1) % 3);
    }, 2200);
    return () => clearInterval(timer);
  }, [isSimulating]);

  const sliderAfterImg = rawSliderAfterImg;

  // Build per-zone Live Mixer controls for all simulated regions (e.g., lips + under-eye + double chin)
  const activeLiveBlendZones = useMemo<LiveBlendZone[]>(() => {
    const cleanArabicZoneName = (raw: string) =>
      raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

    const zoneIds: string[] = [];
    const seen = new Set<string>();
    const addId = (id: string) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      zoneIds.push(id);
    };

    if (comparisonMode === 'prev_step_vs_current' && currentDisplayedStep) {
      for (const id of currentDisplayedStep.targetZoneIds || []) {
        addId(id);
      }
    } else if (editHistory.length > 0) {
      const endIdx =
        activeStepIndex !== null && activeStepIndex >= 0
          ? Math.min(activeStepIndex, editHistory.length - 1)
          : editHistory.length - 1;
      for (let i = 0; i <= endIdx; i++) {
        for (const id of editHistory[i].targetZoneIds || []) {
          addId(id);
        }
      }
    }

    if (zoneIds.length === 0) {
      for (const id of selectedZones) {
        addId(id);
      }
    }

    return zoneIds.map((id) => {
      const meta =
        activeFacialZones.find((z) => z.id === id) ||
        FACIAL_ZONES.find((z) => z.id === id) ||
        MALE_FACIAL_ZONES.find((z) => z.id === id);
      return {
        id,
        labelAr: meta ? cleanArabicZoneName(meta.labelAr) : id,
        maskZoneId: id
      };
    });
  }, [comparisonMode, currentDisplayedStep, editHistory, activeStepIndex, selectedZones, activeFacialZones]);

  const sliderBeforeLabelText =
    comparisonMode === 'prev_step_vs_current' && currentDisplayedStep
      ? currentDisplayedStep.isFromOriginalBase || currentDisplayedStep.stepNumber === 1
        ? 'الصورة الأصلية (Before — بدون تراكمي)'
        : `نتيجة خطوة ${currentDisplayedStep.stepNumber - 1} (السابقة)`
      : 'الصورة الأصلية (Before)';

  const sliderAfterLabelText = currentDisplayedStep
    ? `خطوة ${currentDisplayedStep.stepNumber}: ${currentDisplayedStep.targetZone}`
    : 'النتيجة التراكمية';

  return (
    <div
      className="relative min-h-screen bg-brand-canvas text-brand-ink py-6 px-4 sm:px-6 lg:px-8 transition-colors duration-300 overflow-x-hidden"
      dir="rtl"
    >
      {/* Interactive Clinic Workstation (Hidden when printing) */}
      <div className="relative z-10 max-w-7xl mx-auto print:hidden">
        {/* Top Floating Presentation & Palette Identity Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 px-4 py-2.5 rounded-2xl bg-brand-surface/90 backdrop-blur-xl border border-brand-ink/20 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-extrabold text-brand-ink">
              الثيم النشط: {themeMeta.nameAr}
            </span>
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-canvas text-brand-ink border border-brand-ink/30">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-canvas border border-brand-ink" />
                <span>60% {themeMeta.swatches.canvas}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-ink text-brand-on-ink">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-on-ink" />
                <span>30% {themeMeta.swatches.ink}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-accent text-brand-on-accent border border-brand-ink">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-on-accent" />
                <span>10% {themeMeta.swatches.accent}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-brand-ink/30 bg-brand-elevated text-brand-ink hover:bg-brand-ink hover:text-brand-on-ink transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              title="التبديل الفوري بين ثيم المريمي والعنابي وثيم الأوركيد والبنفسجي"
            >
              <span className="flex items-center -space-x-1 rtl:space-x-reverse">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-canvas border border-brand-ink/40" />
                <span className="w-2.5 h-2.5 rounded-full bg-brand-ink border border-brand-on-ink/30" />
                <span className="w-2.5 h-2.5 rounded-full bg-brand-accent border border-brand-ink/40" />
              </span>
              <span>تبديل الثيم</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPresentationMode((prev) => !prev)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isPresentationMode
                  ? 'bg-brand-accent text-brand-on-accent border-brand-ink shadow-md'
                  : 'bg-brand-canvas text-brand-ink border-brand-ink/25 hover:border-brand-ink'
              }`}
              title="تكبير شاشة المقارنة وإخفاء الجداول الجانبية لعرض النتيجة أمام المريض"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                {isPresentationMode
                  ? 'إنهاء وضع العرض والعودة لأدوات الطبيب'
                  : 'وضع العرض السينمائي للمريض'}
              </span>
            </button>
          </div>
        </div>
        {/* Header Banner */}
        <div className="rounded-2xl bg-brand-surface/80 backdrop-blur-xl border border-brand-ink/20 p-5 sm:p-6 mb-6 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="flex items-start gap-4 flex-1 min-w-0">
            {clinicLogo && (
              <img
                src={clinicLogo}
                alt="شعار العيادة"
                className="w-14 h-14 rounded-xl object-contain bg-brand-elevated border border-brand-ink/20 p-1.5 shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-brand-ink text-brand-on-ink text-xs font-bold mb-2.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-brand-accent-on-dark" />
                <span className="truncate">{clinicName || 'محطة الاستشارات التجميلية اللاجراحية الشاملة'}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{doctorName}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-serif font-black tracking-tight leading-snug text-brand-ink">
                عيادة التجميل اللاجراحي الشاملة للوجه والرقبة
              </h1>
              <p className="text-xs sm:text-sm text-brand-ink/75 font-medium mt-1.5 leading-relaxed max-w-3xl">
                محرك البناء التراكمي المتسلسل للجرعات مع الحفاظ التلقائي على الملامح الطبيعية وإصدار الوصفة الطبية الفورية.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-3 xl:pt-0 border-t xl:border-t-0 border-brand-ink/20 shrink-0">
            <button
              type="button"
              onClick={() => setShowClinicSetupPanel((prev) => !prev)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                showClinicSetupPanel
                  ? 'bg-brand-ink text-brand-on-ink border-brand-ink shadow-md'
                  : 'bg-brand-canvas text-brand-ink border-brand-ink/25 hover:border-brand-ink'
              }`}
            >
              <Building2 className={`w-4 h-4 shrink-0 ${showClinicSetupPanel ? 'text-brand-accent-on-dark' : 'text-brand-accent-text'}`} />
              <span>إعدادات العيادة</span>
              {showClinicSetupPanel ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {(resultImage || dosageItems.length > 0 || editHistory.length > 0) && (
              <>
                {resultImage && (
                  <button
                    type="button"
                    onClick={() => downloadResultImage(resultImage, 'clinic-simulation-result')}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-ink hover:bg-brand-accent text-brand-on-ink hover:text-brand-ink border border-brand-ink font-bold text-xs transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>تحميل صورة النتيجة</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrintReport}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-accent text-brand-ink border border-brand-ink font-bold text-xs hover:bg-brand-ink hover:text-brand-on-ink transition-all shadow-md cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>إصدار الوصفة الطبية</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Collapsible White-Label Clinic & Pricing Setup Panel */}
        <AnimatePresence initial={false}>
          {showClinicSetupPanel && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-6"
            >
              <div className="bg-[color:var(--theme-surface)] border-2 border-brand-ink/35 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[color:var(--theme-border)]">
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-5 h-5 text-brand-accent-text" />
                    <div>
                      <h2 className="text-base font-bold">
                        إعدادات العيادة (Clinic White-Label Setup)
                      </h2>
                      <p className="text-xs text-[color:var(--theme-text-muted)]">
                        تُحفظ بيانات العيادة والشعار تلقائياً في المتصفح وتظهر في ترويسة الوصفة الطبية المطبوعة A4
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-brand-ink text-brand-on-ink text-[11px] font-bold">
                      ✓ حفظ تلقائي مفعل (LocalStorage)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowClinicSetupPanel(false)}
                      className="px-3 py-1 rounded-lg bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] text-xs font-bold hover:border-brand-ink cursor-pointer"
                    >
                      إغلاق اللوحة
                    </button>
                  </div>
                </div>

                {/* Row 1: Clinic Identity & Logo Upload */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs text-[color:var(--theme-text-muted)] mb-1">
                      اسم العيادة / المركز الطبي (Clinic Name)
                    </label>
                    <input
                      type="text"
                      value={clinicName}
                      onChange={(e) => setClinicName(e.target.value)}
                      placeholder="مثال: عيادات ديرما لاين التخصصية..."
                      className="w-full px-3 py-2 rounded-lg bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] text-xs font-bold focus:outline-none focus:border-[color:var(--theme-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[color:var(--theme-text-muted)] mb-1">
                      اسم الطبيب المختص (Doctor Name)
                    </label>
                    <input
                      type="text"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="مثال: د. أحمد المنصور"
                      className="w-full px-3 py-2 rounded-lg bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] text-xs font-bold focus:outline-none focus:border-[color:var(--theme-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[color:var(--theme-text-muted)] mb-1">
                      المسمى الوظيفي والاختصاص (Doctor Title)
                    </label>
                    <input
                      type="text"
                      value={doctorTitle}
                      onChange={(e) => setDoctorTitle(e.target.value)}
                      placeholder="مثال: استشاري الجلدية والتجميل اللاجراحي"
                      className="w-full px-3 py-2 rounded-lg bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] text-xs focus:outline-none focus:border-[color:var(--theme-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[color:var(--theme-text-muted)] mb-1">
                      شعار العيادة (Clinic Logo - Base64)
                    </label>
                    <div className="flex items-center gap-2">
                      {clinicLogo && (
                        <img
                          src={clinicLogo}
                          alt="Logo Preview"
                          className="w-9 h-9 rounded-lg object-contain bg-brand-elevated p-0.5 border border-[color:var(--theme-border)] shrink-0"
                        />
                      )}
                      <label
                        htmlFor="clinic-logo-upload"
                        className="flex-1 px-3 py-2 rounded-lg bg-brand-accent border border-brand-ink text-brand-ink text-xs font-bold text-center cursor-pointer hover:bg-brand-ink hover:text-brand-on-ink transition-colors"
                      >
                        {clinicLogo ? 'تغيير الشعار' : '+ رفع شعار العيادة'}
                      </label>
                      {clinicLogo && (
                        <button
                          type="button"
                          onClick={() => setClinicLogo(null)}
                          className="px-2 py-2 rounded-lg bg-brand-ink text-brand-on-ink text-xs font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                      )}
                      <input
                        id="clinic-logo-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* Row 2: Post-Care & Retouch Notes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[color:var(--theme-border)]">
                  <div>
                    <label className="block text-xs text-[color:var(--theme-text-muted)] mb-1">
                      موعد المراجعة وجلسة الرتوش المقترح
                    </label>
                    <input
                      type="text"
                      value={retouchDate}
                      onChange={(e) => setRetouchDate(e.target.value)}
                      placeholder="مثال: بعد 14 يوماً لتقييم النتيجة"
                      className="w-full px-3 py-2 rounded-lg bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] text-xs focus:outline-none focus:border-[color:var(--theme-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[color:var(--theme-text-muted)] mb-1">
                      توصيات ما بعد الحقن (Post-Care Instructions)
                    </label>
                    <input
                      type="text"
                      value={postCareNotes}
                      onChange={(e) => setPostCareNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] text-xs focus:outline-none focus:border-[color:var(--theme-accent)]"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dedicated Women & Men Section Switcher (قسم النساء / قسم الرجال مع حفظ مستقل لكل قسم) */}
        <div className="bg-[color:var(--theme-surface)] border-2 border-brand-ink/30 rounded-2xl p-4 sm:p-5 mb-5 shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-brand-ink text-brand-on-ink text-[11px] font-bold">
                  بروتوكولات تشريحية مستقلة
                </span>
                <h2 className="text-base sm:text-lg font-black text-[color:var(--theme-text)]">
                  اختيار القسم السريري: قسم النساء / قسم الرجال
                </h2>
              </div>
              <p className="text-xs text-[color:var(--theme-text-muted)] font-medium leading-relaxed">
                {patientGender === 'female'
                  ? 'قسم النساء النشط: يحتفظ بكامل إعدادات وجرعات وبروتوكولات وصور النساء الأصلية 100% دون أي تغيير.'
                  : 'قسم الرجال النشط: مخصص لتشريح الوجه الرجالي (نحت الفك العريض وتكساس الرجالي والذقن المربع، بوتوكس العضلات القوية مع منع رفع الحاجب الأنثوي، علاج الهالات واللغلوغ والمسام، والحفاظ التام على اللحية والشارب).'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] shrink-0 sm:min-w-[390px]">
              <button
                type="button"
                onClick={() => handleSwitchGender('female')}
                className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 border ${
                  patientGender === 'female'
                    ? 'bg-brand-accent text-brand-ink border-brand-ink shadow-md scale-[1.01]'
                    : 'bg-transparent text-[color:var(--theme-text-muted)] border-transparent hover:text-[color:var(--theme-text)] hover:border-[color:var(--theme-border)]'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <div className="text-right">
                  <div>قسم النساء (Women)</div>
                  <div className="text-[10px] font-normal opacity-85">
                    إعدادات وجرعات النساء الكاملة
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchGender('male')}
                className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 border ${
                  patientGender === 'male'
                    ? 'bg-brand-ink text-brand-on-ink border-brand-ink shadow-md scale-[1.01]'
                    : 'bg-transparent text-[color:var(--theme-text-muted)] border-transparent hover:text-[color:var(--theme-text)] hover:border-[color:var(--theme-border)]'
                }`}
              >
                <ShieldCheck className={`w-4 h-4 shrink-0 ${patientGender === 'male' ? 'text-brand-accent-on-dark' : 'text-brand-accent-text'}`} />
                <div className="text-right">
                  <div>قسم الرجال (Men Aesthetics)</div>
                  <div className="text-[10px] font-normal opacity-85">
                    تكساس رجالي • بروتوكس • حفظ اللحية
                  </div>
                </div>
              </button>
            </div>
          </div>

          {patientGender === 'male' && (
            <div className="mt-3.5 pt-3 border-t border-[color:var(--theme-border)] flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-brand-ink">الضوابط التشريحية المفعلة لقسم الرجال:</span>
              <span className="px-2.5 py-1 rounded-lg bg-brand-ink text-brand-on-ink font-semibold">
                ✓ زاوية فك 90° وذقن مربع رجالي (Masculine Jaw & Square Chin)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-brand-accent/25 border border-brand-ink/35 text-brand-ink font-semibold">
                ✓ منع تقوس أو رفع الحاجب الأنثوي (Flat Masculine Brow)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-brand-ink/15 border border-brand-ink/35 text-brand-ink font-semibold">
                ✓ حماية 100% لكثافة اللحية والشارب ومسام البشرة الطبيعية
              </span>
            </div>
          )}
        </div>

        {/* Main Workstation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Right Column in RTL (Controls & Targeting): 5 Cols (Hidden in Patient Presentation Mode) */}
          {!isPresentationMode && (
            <div className="lg:col-span-5 space-y-6">
              {/* Step 1: Patient Photo Upload */}
              <div className="bg-[color:var(--theme-surface)] border border-[color:var(--theme-border)] rounded-2xl p-5 shadow-sm transition-all">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-brand-accent text-brand-ink border border-brand-ink text-xs font-bold flex items-center justify-center">
                    1
                  </span>
                  <span>
                    {patientGender === 'male'
                      ? 'صورة المراجع — قسم الرجال (قبل الإجراء)'
                      : 'صورة المريض (قبل الإجراء)'}
                  </span>
                </h2>
                {baseImage && (
                  <label
                    htmlFor="clinic-image-upload"
                    className="text-xs text-brand-accent-text hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" />
                    <span>تغيير الصورة</span>
                  </label>
                )}
              </div>

              <input
                type="file"
                accept="image/*"
                onChange={handleUpload}
                className="hidden"
                id="clinic-image-upload"
              />

              {!baseImage ? (
                <label
                  htmlFor="clinic-image-upload"
                  className="cursor-pointer flex flex-col items-center justify-center py-10 px-4 border-2 border-dashed border-[color:var(--theme-border)] rounded-xl hover:border-brand-ink transition-colors bg-[color:var(--theme-bg)]/50 text-center"
                >
                  <UploadCloud className="w-10 h-10 text-brand-accent-text mb-3" />
                  <p className="text-sm font-medium mb-1">
                    {patientGender === 'male'
                      ? 'اضغط لرفع صورة أمامية واضحة لوجه المراجع (مع الحفاظ التلقائي على اللحية والملامح الرجالية)'
                      : 'اضغط لرفع صورة أمامية واضحة للوجه والرقبة'}
                  </p>
                  <p className="text-xs text-[color:var(--theme-text-muted)]">
                    سيتم توزيع نقاط الحقن التشريحية القياسية تلقائياً فور رفع الصورة
                  </p>
                </label>
              ) : (
                <div className="flex items-center gap-4 p-3 rounded-xl bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)]">
                  <img
                    src={baseImage}
                    alt="Patient Before"
                    className="w-16 h-16 rounded-lg object-cover border border-[color:var(--theme-border)] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-brand-ink text-xs font-bold mb-1">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-brand-accent-text" />
                      <span>الصورة جاهزة للتخطيط التشريحي والمحاكاة</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <button
                        type="button"
                        onClick={() => setCanvasTab('injection_map')}
                        className="px-2.5 py-1 rounded-lg bg-brand-accent border border-brand-ink text-brand-ink text-[11px] font-bold hover:bg-brand-ink hover:text-brand-on-ink transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>فتح خريطة نقاط الحقن والخيوط</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualCropSource(originalUncroppedBase || baseImage)}
                        className="px-2.5 py-1 rounded-lg bg-[color:var(--theme-surface)] border border-[color:var(--theme-border)] text-brand-ink text-[11px] font-bold hover:border-brand-ink transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Crop className="w-3 h-3" />
                        <span>قصّ يدوي</span>
                      </button>
                      <label
                        htmlFor="clinic-ref-upload"
                        className="px-2.5 py-1 rounded-lg bg-brand-ink border border-brand-ink text-brand-on-ink text-[11px] font-bold hover:bg-brand-accent hover:text-brand-ink transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{referenceImage ? 'تغيير صورة المرجع' : '+ إرفاق صورة مرجع للمقارنة'}</span>
                      </label>
                      {smartCropNoticeAr && (
                        <div className="w-full mt-1.5 px-2.5 py-1.5 rounded-lg bg-brand-accent/25 border border-brand-ink/25 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-brand-ink">{smartCropNoticeAr}</span>
                          {originalUncroppedBase && originalUncroppedBase !== baseImage && (
                            <button
                              type="button"
                              onClick={() => {
                                applyPreparedBaseImage(originalUncroppedBase);
                                setSmartCropNoticeAr(null);
                              }}
                              className="text-[10px] font-black underline text-brand-ink hover:opacity-75 cursor-pointer shrink-0"
                            >
                              استرجاع الصورة كاملة
                            </button>
                          )}
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        id="clinic-ref-upload"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onloadend = () => setReferenceImage(reader.result as string);
                          reader.readAsDataURL(file);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
              {referenceImage && (
                <div className="mt-3 flex items-center justify-between gap-3 p-2.5 rounded-xl bg-brand-ink/10 border border-brand-ink/35">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={referenceImage}
                      alt="Reference"
                      className="w-11 h-11 rounded-lg object-cover border border-brand-ink"
                    />
                    <div>
                      <div className="text-xs font-bold text-brand-ink">
                        صورة المرجع محفوظة للمقارنة الدائمة
                      </div>
                      <div className="text-[10px] text-[color:var(--theme-text-muted)]">
                        ستبقى ظاهرة للمقارنة حتى بعد التعديل الخامس أو السادس وما بعده
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReferenceImage(null)}
                    className="text-[11px] font-bold text-brand-accent-text hover:underline px-2 py-1 cursor-pointer"
                  >
                    إزالة
                  </button>
                </div>
              )}
            </div>

            {/* Step 2: Clinical Targeting & Multi-Modality Selection */}
            <div className="bg-[color:var(--theme-surface)] border border-[color:var(--theme-border)] rounded-xl p-5 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-brand-accent text-brand-ink border border-brand-ink text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <span>
                    {patientGender === 'male'
                      ? 'تحديد إجراءات ومناطق علاج الرجال'
                      : 'تحديد الإجراءات ومناطق العلاج'}
                  </span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchGender('female')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      patientGender === 'female'
                        ? 'bg-brand-accent text-brand-ink border-brand-ink'
                        : 'bg-[color:var(--theme-bg)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)]'
                    }`}
                  >
                    قسم النساء
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchGender('male')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      patientGender === 'male'
                        ? 'bg-brand-ink text-brand-on-ink border-brand-ink'
                        : 'bg-[color:var(--theme-bg)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)]'
                    }`}
                  >
                    قسم الرجال
                  </button>
                </div>
              </div>

              {/* Mode Selector: Auto vs Custom */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)]">
                <button
                  type="button"
                  onClick={() => {
                    setTargetingMode('auto');
                    const autoItems = buildFallbackDosages(
                      patientGender === 'male'
                        ? [
                            'tear_trough',
                            'jawline',
                            'chin',
                            'forehead',
                            'glabella',
                            'double_chin_lipo'
                          ]
                        : [
                            'tear_trough',
                            'lips',
                            'cheeks',
                            'nasolabial',
                            'jawline',
                            'forehead'
                          ]
                    );
                    setDosageItems(autoItems);
                    generateMapFromDosageItems(autoItems);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    targetingMode === 'auto'
                      ? 'bg-brand-ink text-brand-on-ink shadow-sm'
                      : 'text-[color:var(--theme-text-muted)] hover:text-[color:var(--theme-text)]'
                  }`}
                >
                  {patientGender === 'male'
                    ? 'تشخيص رجالي شامل تلقائي (AI)'
                    : 'تشخيص شامل تلقائي (AI)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetingMode('custom');
                    syncDosageItemsWithZones(selectedZones);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    targetingMode === 'custom'
                      ? 'bg-brand-accent text-brand-ink border border-brand-ink shadow-sm'
                      : 'text-[color:var(--theme-text-muted)] hover:text-[color:var(--theme-text)]'
                  }`}
                >
                  تحديد إجراءات مخصصة ({selectedZones.length})
                </button>
              </div>

              {targetingMode === 'auto' && (
                <div className="p-3.5 rounded-xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent flex items-start gap-2.5 shadow-sm">
                  <Sparkles className="w-4 h-4 text-brand-accent-on-dark shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed space-y-1">
                    <span className="font-black text-brand-accent-on-dark block">
                      التشخيص البصري الشامل وفق معايير الجمال العالمية (AI):
                    </span>
                    <span className="block">
                      يفحص الذكاء الاصطناعي <strong className="text-brand-accent-on-dark">صورة المريض الأصلية مباشرةً</strong> وفق معايير التناغم العالمية (النسبة الذهبية، أثلاث الوجه، منحنى الوجنة Ogee، ونضارة تحت العين والفك) ليحدد أهم الأولويات ويولّد أجمل نتيجة متوازنة — مع <strong className="text-brand-accent-on-dark">قفل وحماية الهوية والعيون والحجاب والخلفية 100%</strong>.
                    </span>
                  </div>
                </div>
              )}

              {/* Quick Single-Zone Isolation Bar & Clinical Presets (shown ONLY in Custom Mode so Auto Mode stays clear and uncluttered) */}
              {targetingMode === 'custom' && (
                <>
                  <div className="p-3 rounded-xl bg-brand-ink/10 border border-brand-ink/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-brand-ink flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-brand-accent-text" />
                        <span>عزل منطقة واحدة فقط (يمنع تغير باقي ملامح الوجه 100%):</span>
                      </span>
                      {selectedZones.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            selectOnlySingleZone(patientGender === 'male' ? 'jawline' : 'lips')
                          }
                          className="text-[10px] text-brand-accent-text hover:underline cursor-pointer font-bold"
                        >
                          إلغاء التحديد المتعدد
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(patientGender === 'male'
                        ? [
                            { id: 'jawline', label: 'تكساس والفك الرجالي فقط' },
                            { id: 'chin', label: 'الذقن المربع فقط' },
                            { id: 'forehead', label: 'بوتوكس الجبهة الرجالي فقط' },
                            { id: 'glabella', label: 'بوتوكس العبسة 11 فقط' },
                            { id: 'tear_trough', label: 'علاج الهالات وتحت العين فقط' },
                            { id: 'double_chin_lipo', label: 'إذابة اللغلوغ فقط' },
                            { id: 'salmon_exosomes', label: 'إبر المسام والنضارة فقط' },
                            { id: 'nose', label: 'تقويم الأنف فقط' },
                            { id: 'cheeks', label: 'دعم عظمة الوجنة فقط' }
                          ]
                        : [
                            { id: 'lips', label: 'فلر الشفاه فقط' },
                            { id: 'cheeks', label: 'فلر الخدود فقط' },
                            { id: 'jawline', label: 'تكساس والفك فقط' },
                            { id: 'chin', label: 'فلر الذقن فقط' },
                            { id: 'tear_trough', label: 'تحت العين فقط' },
                            { id: 'nasolabial', label: 'خطوط الابتسامة فقط' },
                            { id: 'glabella', label: 'بوتوكس العبسة فقط' },
                            { id: 'forehead', label: 'بوتوكس الجبهة فقط' },
                            { id: 'double_chin_lipo', label: 'إذابة اللغلوغ فقط' }
                          ]
                      ).map((q) => {
                        const isIsolated =
                          targetingMode === 'custom' &&
                          selectedZones.length === 1 &&
                          selectedZones[0] === q.id;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => selectOnlySingleZone(q.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              isIsolated
                                ? 'bg-brand-accent text-brand-ink border-brand-ink shadow-sm'
                                : 'bg-[color:var(--theme-bg)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)] hover:border-brand-ink hover:text-brand-ink'
                            }`}
                          >
                            {q.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ready Clinical Presets */}
                  <div>
                    <p className="text-[11px] font-bold text-[color:var(--theme-text-muted)] mb-2">
                      {patientGender === 'male'
                        ? 'بروتوكولات الرجال المركبة (تكساس رجالي، بروتوكس، وعلاج الإرهاق):'
                        : 'بروتوكولات العيادة المركبة (لأكثر من منطقة معاً):'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeClinicalPresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="text-right p-2.5 rounded-lg border border-[color:var(--theme-border)] bg-[color:var(--theme-bg)]/60 hover:border-brand-ink transition-all cursor-pointer group"
                        >
                          <div className="text-xs font-bold group-hover:text-brand-accent-text transition-colors">
                            {preset.labelAr}
                          </div>
                          <div className="text-[10px] text-[color:var(--theme-text-muted)] mt-0.5 line-clamp-1">
                            {preset.descAr}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Custom Multi-Category Zone Picker */}
              <AnimatePresence initial={false}>
                {targetingMode === 'custom' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden pt-1"
                  >
                    {/* Category Filter Tabs */}
                    <div className="flex flex-wrap gap-1.5 pb-1">
                      <button
                        type="button"
                        onClick={() => setActiveCategoryFilter('all')}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                          activeCategoryFilter === 'all'
                            ? 'bg-brand-ink text-brand-on-ink border-brand-ink'
                            : 'bg-[color:var(--theme-bg)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)]'
                        }`}
                      >
                        الكل ({activeFacialZones.length})
                      </button>
                      {(Object.keys(CATEGORY_META) as TreatmentCategory[]).map((catKey) => {
                        const meta = CATEGORY_META[catKey];
                        const countInCat = activeFacialZones.filter(
                          (z) => z.category === catKey && selectedZones.includes(z.id)
                        ).length;
                        return (
                          <button
                            key={catKey}
                            type="button"
                            onClick={() => setActiveCategoryFilter(catKey)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                              activeCategoryFilter === catKey
                                ? 'bg-brand-accent text-brand-ink border-brand-ink'
                                : 'bg-[color:var(--theme-bg)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)] hover:border-brand-ink/40'
                            }`}
                          >
                            <span>{meta.shortAr}</span>
                            {countInCat > 0 && (
                              <span
                                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                  activeCategoryFilter === catKey
                                    ? 'bg-brand-ink text-brand-on-ink'
                                    : 'bg-brand-accent/25 text-brand-ink'
                                }`}
                              >
                                {countInCat}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Anatomical SVG Face Map + Zones Checkboxes Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
                      {/* Zero-Polygon Smart Auto-Tracking Laser Nodes Scanner (6 Cols) */}
                      <div className="sm:col-span-6 rounded-2xl border-2 border-brand-ink bg-brand-ink text-brand-on-ink p-3.5 flex flex-col justify-between relative overflow-hidden shadow-lg">
                        {/* Header & Auto-Tracking Status Badge */}
                        <div className="relative z-10 flex items-center justify-between gap-2 pb-2.5 border-b border-brand-on-ink/20">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-brand-on-ink tracking-wide truncate">
                                {patientGender === 'male'
                                  ? 'النقاط الليزرية الذكية (تشريح الرجال)'
                                  : 'النقاط الليزرية الذكية للوجه'}
                              </span>
                            </div>
                            <div className="text-[9px] text-brand-on-ink/70 font-mono tracking-wider mt-0.5">
                              {isLaserAutoLocked
                                ? 'AUTO-LOCKED TO REAL FACIAL FEATURES'
                                : 'SMART LASER BIOMETRIC TRACKER'}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-brand-accent text-brand-ink text-[10px] font-mono tabular-nums font-bold shrink-0">
                            {selectedZones.length} نقطة نشطة
                          </span>
                        </div>

                        {/* Zero-Polygon Smart Laser Node Portrait HUD */}
                        <div className="relative z-10 my-1.5 flex items-center justify-center">
                          <svg
                            viewBox="0 0 340 400"
                            className="w-full max-w-[292px] h-auto select-none"
                            aria-label="محرك النقاط الليزرية الذكية المتتبعة لملامح الوجه"
                          >
                            <defs>
                              <clipPath id="portraitFrameClip">
                                <rect x="66" y="14" width="208" height="372" rx="102" />
                              </clipPath>
                              <linearGradient id="portraitVignette" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="var(--theme-ink)" stopOpacity="0.42" />
                                <stop offset="30%" stopColor="var(--theme-ink)" stopOpacity="0.06" />
                                <stop offset="72%" stopColor="var(--theme-ink)" stopOpacity="0.14" />
                                <stop offset="100%" stopColor="var(--theme-ink)" stopOpacity="0.78" />
                              </linearGradient>
                              <filter id="laserBloom" x="-100%" y="-100%" width="300%" height="300%">
                                <feGaussianBlur stdDeviation="5.5" result="blur" />
                                <feMerge>
                                  <feMergeNode in="blur" />
                                  <feMergeNode in="SourceGraphic" />
                                </feMerge>
                              </filter>
                              <filter id="softPinHalo" x="-120%" y="-120%" width="340%" height="340%">
                                <feGaussianBlur stdDeviation="7" />
                              </filter>
                            </defs>

                            {/* Precision Outer Capsule Frame & Corner Laser Brackets */}
                            <g fill="none">
                              <rect
                                x="65"
                                y="13"
                                width="210"
                                height="374"
                                rx="103"
                                stroke="var(--theme-on-ink)"
                                strokeOpacity="0.45"
                                strokeWidth="1.2"
                              />
                              <rect
                                x="61"
                                y="9"
                                width="218"
                                height="382"
                                rx="107"
                                stroke="var(--theme-on-ink)"
                                strokeOpacity="0.22"
                                strokeWidth="0.8"
                                strokeDasharray="3 6"
                              />
                              {/* Corner Laser Calibration Ticks */}
                              <path
                                d="M 56 34 L 56 16 L 74 16"
                                stroke="var(--theme-accent)"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 284 34 L 284 16 L 266 16"
                                stroke="var(--theme-accent)"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 56 366 L 56 384 L 74 384"
                                stroke="var(--theme-accent)"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 284 366 L 284 384 L 266 384"
                                stroke="var(--theme-accent)"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                            </g>

                            {/* Clean Unobstructed Portrait (Zero Geometric Polygons) */}
                            <g clipPath="url(#portraitFrameClip)">
                              <rect x="66" y="14" width="208" height="372" fill="var(--theme-ink)" />
                              <image
                                href={resultImage || baseImage || activeDefaultScannerPortrait}
                                x="66"
                                y="14"
                                width="208"
                                height="372"
                                preserveAspectRatio="xMidYMid slice"
                                opacity="0.93"
                              />
                              <rect
                                x="66"
                                y="14"
                                width="208"
                                height="372"
                                fill="url(#portraitVignette)"
                              />
                            </g>

                            {/* Smart Auto-Tracking Laser Nodes & Side Callout Pills (Zero Polygons) */}
                            {(patientGender === 'male'
                              ? [
                                  {
                                    id: 'forehead',
                                    label: 'جبهة رجالي',
                                    doseTag: '20U بوتوكس',
                                    badgeX: 4,
                                    badgeY: 42,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'glabella',
                                    label: 'العبسة 11',
                                    doseTag: '24U بوتوكس',
                                    badgeX: 254,
                                    badgeY: 42,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'tear_trough',
                                    label: 'تحت العين',
                                    doseTag: '0.8 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 112,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'nose',
                                    label: 'تقويم الأنف',
                                    doseTag: '0.5 ml فيلر',
                                    badgeX: 254,
                                    badgeY: 112,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'cheeks',
                                    label: 'دعم الوجنة',
                                    doseTag: '1.2 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 182,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'nasolabial',
                                    label: 'خط الابتسامة',
                                    doseTag: '1.0 ml فيلر',
                                    badgeX: 254,
                                    badgeY: 182,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'lips',
                                    label: 'ترطيب الشفاه',
                                    doseTag: '0.5 ml طبيعي',
                                    badgeX: 4,
                                    badgeY: 252,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'jawline',
                                    label: 'تكساس رجالي',
                                    doseTag: '2.5 ml فيلر',
                                    badgeX: 254,
                                    badgeY: 252,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'chin',
                                    label: 'الذقن المربع',
                                    doseTag: '1.5 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 322,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'double_chin_lipo',
                                    label: 'إذابة اللغلوغ',
                                    doseTag: '2 Vial إذابة',
                                    badgeX: 254,
                                    badgeY: 322,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  }
                                ]
                              : [
                                  {
                                    id: 'forehead',
                                    label: 'الجبهة',
                                    doseTag: '16U بوتوكس',
                                    badgeX: 4,
                                    badgeY: 42,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'glabella',
                                    label: 'العبسة 11',
                                    doseTag: '20U بوتوكس',
                                    badgeX: 254,
                                    badgeY: 42,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'tear_trough',
                                    label: 'تحت العين',
                                    doseTag: '0.6 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 112,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'nose',
                                    label: 'الأنف',
                                    doseTag: '0.5 ml فيلر',
                                    badgeX: 254,
                                    badgeY: 112,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'cheeks',
                                    label: 'الخدود',
                                    doseTag: '1.5 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 182,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'nasolabial',
                                    label: 'الابتسامة',
                                    doseTag: '1.0 ml فيلر',
                                    badgeX: 254,
                                    badgeY: 182,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'lips',
                                    label: 'الشفاه',
                                    doseTag: '0.8 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 252,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'jawline',
                                    label: 'تكساس والفك',
                                    doseTag: '2.0 ml فيلر',
                                    badgeX: 254,
                                    badgeY: 252,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'chin',
                                    label: 'الذقن',
                                    doseTag: '1.0 ml فيلر',
                                    badgeX: 4,
                                    badgeY: 322,
                                    side: 'left' as const,
                                    color: 'var(--theme-accent)'
                                  },
                                  {
                                    id: 'double_chin_lipo',
                                    label: 'اللغلوغ',
                                    doseTag: '1 Vial إذابة',
                                    badgeX: 254,
                                    badgeY: 322,
                                    side: 'right' as const,
                                    color: 'var(--theme-accent)'
                                  }
                                ]
                            ).map((item) => {
                              const coords =
                                laserNodeMap[item.id] ||
                                FALLBACK_LASER_NODES[item.id] || { x: 170, y: 200 };
                              const targetX = coords.x;
                              const targetY = coords.y;
                              const twinX = coords.twinX;
                              const twinY = coords.twinY;

                              const isActive =
                                selectedZones.includes(item.id) || hoveredFaceZone === item.id;
                              const pillWidth = 82;
                              const pillHeight = 26;
                              const lineStartX =
                                item.side === 'left' ? item.badgeX + pillWidth : item.badgeX;
                              const lineStartY = item.badgeY + pillHeight / 2;
                              const elbowX =
                                item.side === 'left' ? lineStartX + 12 : lineStartX - 12;

                              return (
                                <g
                                  key={item.id}
                                  onClick={() => selectOnlySingleZone(item.id)}
                                  onMouseEnter={() => setHoveredFaceZone(item.id)}
                                  onMouseLeave={() => setHoveredFaceZone(null)}
                                  className="cursor-pointer"
                                >
                                  {/* 2-Segment Articulated Laser Leader Beam (Horizontal -> Target Lock) */}
                                  <polyline
                                    points={`${lineStartX},${lineStartY} ${elbowX},${lineStartY} ${targetX},${targetY}`}
                                    fill="none"
                                    stroke={isActive ? 'var(--theme-accent)' : 'var(--theme-on-ink)'} strokeOpacity={isActive ? 1 : 0.35}
                                    strokeWidth={isActive ? '1.5' : '0.8'}
                                    strokeDasharray={isActive ? undefined : '2 3'}
                                  />
                                  {/* Micro Elbow Node */}
                                  <circle
                                    cx={elbowX}
                                    cy={lineStartY}
                                    r={isActive ? '2' : '1.2'}
                                    fill={isActive ? 'var(--theme-accent)' : 'var(--theme-on-ink)'} fillOpacity={isActive ? 1 : 0.45}
                                  />

                                  {/* Bilateral Symmetry Laser Bridge & Twin Node (when active/hovered) */}
                                  {twinX !== undefined && twinY !== undefined && (
                                    <>
                                      {isActive && (
                                        <>
                                          <line
                                            x1={targetX}
                                            y1={targetY}
                                            x2={twinX}
                                            y2={twinY}
                                            stroke="var(--theme-accent)"
                                            strokeWidth="0.9"
                                            strokeDasharray="2 3"
                                            opacity="0.65"
                                          />
                                          <circle
                                            cx={twinX}
                                            cy={twinY}
                                            r="11"
                                            fill="var(--theme-accent)"
                                            opacity="0.28"
                                            filter="url(#softPinHalo)"
                                          />
                                          <circle
                                            cx={twinX}
                                            cy={twinY}
                                            r="7"
                                            fill="none"
                                            stroke="var(--theme-accent)"
                                            strokeWidth="1.2"
                                            strokeDasharray="4 2"
                                          />
                                        </>
                                      )}
                                      {/* Twin Laser Sensor Core */}
                                      <circle
                                        cx={twinX}
                                        cy={twinY}
                                        r={isActive ? '3.2' : '2.1'}
                                        fill={isActive ? 'var(--theme-on-ink)' : 'var(--theme-accent)'}
                                        stroke="var(--theme-ink)"
                                        strokeWidth="1"
                                        opacity={isActive ? '1' : '0.75'}
                                      />
                                    </>
                                  )}

                                  {/* Primary Smart Laser Node on Anatomical Feature */}
                                  {isActive ? (
                                    <g>
                                      {/* Soft Point Spotlight Halo (Zero Polygon Border) */}
                                      <circle
                                        cx={targetX}
                                        cy={targetY}
                                        r="14"
                                        fill="var(--theme-accent)"
                                        opacity="0.35"
                                        filter="url(#softPinHalo)"
                                      />
                                      {/* Precision Outer Laser Reticle Ring */}
                                      <circle
                                        cx={targetX}
                                        cy={targetY}
                                        r="9.5"
                                        fill="none"
                                        stroke="var(--theme-accent)"
                                        strokeWidth="1.2"
                                        strokeDasharray="5 2.5"
                                      />
                                      {/* 4 Micro Crosshair Ticks */}
                                      <line
                                        x1={targetX - 13}
                                        y1={targetY}
                                        x2={targetX - 10}
                                        y2={targetY}
                                        stroke="var(--theme-on-ink)"
                                        strokeWidth="1.2"
                                      />
                                      <line
                                        x1={targetX + 10}
                                        y1={targetY}
                                        x2={targetX + 13}
                                        y2={targetY}
                                        stroke="var(--theme-on-ink)"
                                        strokeWidth="1.2"
                                      />
                                      <line
                                        x1={targetX}
                                        y1={targetY - 13}
                                        x2={targetX}
                                        y2={targetY - 10}
                                        stroke="var(--theme-on-ink)"
                                        strokeWidth="1.2"
                                      />
                                      <line
                                        x1={targetX}
                                        y1={targetY + 10}
                                        x2={targetX}
                                        y2={targetY + 13}
                                        stroke="var(--theme-on-ink)"
                                        strokeWidth="1.2"
                                      />
                                      {/* Glowing Laser Core */}
                                      <circle
                                        cx={targetX}
                                        cy={targetY}
                                        r="3.8"
                                        fill="var(--theme-on-ink)"
                                        stroke="var(--theme-accent)"
                                        strokeWidth="1.8"
                                        filter="url(#laserBloom)"
                                      />
                                    </g>
                                  ) : (
                                    <g>
                                      {/* Subtle Idle Micro-Laser Sensor Pin */}
                                      <circle
                                        cx={targetX}
                                        cy={targetY}
                                        r="5.2"
                                        fill="var(--theme-ink)" fillOpacity="0.7"
                                        stroke="var(--theme-accent)"
                                        strokeWidth="0.9"
                                        opacity="0.8"
                                      />
                                      <circle
                                        cx={targetX}
                                        cy={targetY}
                                        r="2.4"
                                        fill="var(--theme-accent)"
                                        stroke="var(--theme-ink)"
                                        strokeWidth="0.8"
                                      />
                                    </g>
                                  )}

                                  {/* Invisible 16px Hit-Target Circle for Easy Direct Touch/Click on Face */}
                                  <circle
                                    cx={targetX}
                                    cy={targetY}
                                    r="15"
                                    fill="transparent"
                                  />

                                  {/* Side Callout Pill */}
                                  <rect
                                    x={item.badgeX}
                                    y={item.badgeY}
                                    width={pillWidth}
                                    height={pillHeight}
                                    rx="8"
                                    fill={isActive ? 'var(--theme-accent)' : 'var(--theme-ink)'}
                                    stroke="var(--theme-on-ink)" strokeOpacity={isActive ? 1 : 0.45}
                                    strokeWidth={isActive ? '1.4' : '0.9'}
                                  />
                                  <text
                                    x={item.badgeX + pillWidth / 2}
                                    y={item.badgeY + 16.5}
                                    textAnchor="middle"
                                    fill={isActive ? 'var(--theme-ink)' : 'var(--theme-on-ink)'}
                                    fontSize="10.5"
                                    fontWeight="700"
                                  >
                                    {item.label}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        </div>

                        {/* Live Clinical Telemetry & Zone HUD Readout Footer */}
                        {(() => {
                          const inspectedId =
                            hoveredFaceZone ||
                            selectedZones[0] ||
                            (patientGender === 'male' ? 'jawline' : 'lips');
                          const inspectedZone = activeFacialZones.find((z) => z.id === inspectedId);
                          const inspectedMeta = inspectedZone
                            ? CATEGORY_META[inspectedZone.category]
                            : null;
                          const inspectedItem = dosageItems.find((i) => i.zoneId === inspectedId);
                          const inspectedShapes = inspectedZone
                            ? getShapePresetsForZone(
                                inspectedZone.id,
                                patientGender,
                                inspectedZone.category
                              )
                            : [];
                          const activeShapeLabel =
                            inspectedItem?.shapeLabelAr ||
                            inspectedShapes[0]?.labelAr.split('(')[0].trim() ||
                            'ستايل متناسق';
                          const activeStage: StageLevel = inspectedItem?.stage || 2;
                          return (
                            <div className="relative z-10 p-2.5 rounded-xl bg-brand-on-ink/10 border border-brand-on-ink/25 backdrop-blur-md space-y-1">
                              <div className="flex items-center justify-between gap-1 text-[11px]">
                                <span className="font-bold text-brand-on-ink truncate">
                                  {inspectedZone
                                    ? inspectedZone.labelAr.split('(')[0].trim()
                                    : 'اختر النقطة العلاجية'}
                                </span>
                                {inspectedMeta && (
                                  <span className="text-[9px] font-bold text-brand-accent-on-dark shrink-0">
                                    {inspectedMeta.shortAr}
                                  </span>
                                )}
                              </div>
                              {inspectedZone && (
                                <div className="flex items-center justify-between text-[10px] text-brand-on-ink/90 font-bold">
                                  <span className="truncate">{activeShapeLabel.split('(')[0].trim()}</span>
                                  <span className="text-brand-accent-on-dark shrink-0">
                                    معايرة مباشرة بعد التوليد
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Zones Checkboxes (6 Cols) */}
                      <div className="sm:col-span-6 grid grid-cols-1 gap-2 max-h-[380px] overflow-y-auto pr-1">
                        {filteredZones.map((zone) => {
                          const active = selectedZones.includes(zone.id);
                          const isHovered = hoveredFaceZone === zone.id;
                          const meta = CATEGORY_META[zone.category];
                          const matchedItem = dosageItems.find((i) => i.zoneId === zone.id);
                          const zoneShapes = getShapePresetsForZone(
                            zone.id,
                            patientGender,
                            zone.category
                          );
                          const currentStage: StageLevel = matchedItem?.stage || 2;
                          return (
                            <button
                              key={zone.id}
                              type="button"
                              onClick={() => toggleZone(zone.id)}
                              onMouseEnter={() => setHoveredFaceZone(zone.id)}
                              onMouseLeave={() => setHoveredFaceZone(null)}
                              className={`text-right px-3 py-2.5 rounded-xl border text-xs transition-all flex items-start justify-between gap-2 cursor-pointer ${
                                active
                                  ? `${meta.borderClass} font-bold text-[color:var(--theme-text)] shadow-sm`
                                  : isHovered
                                  ? 'border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-text)]'
                                  : 'border-[color:var(--theme-border)] bg-[color:var(--theme-bg)] text-[color:var(--theme-text-muted)] hover:border-brand-ink/40'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate">{zone.labelAr}</div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded text-[9px] border ${meta.badgeClass}`}
                                  >
                                    {meta.shortAr}
                                  </span>
                                  <span className="text-[10px] opacity-85 font-semibold">
                                    {active && matchedItem?.shapeLabelAr
                                      ? matchedItem.shapeLabelAr.split('(')[0].trim()
                                      : `${zoneShapes.length} ستايلات متوفرة`}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                  active
                                    ? 'border-brand-ink bg-brand-accent text-brand-ink'
                                    : 'border-[color:var(--theme-border)]'
                                }`}
                              >
                                {active && <CheckCircle2 className="w-3 h-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Interactive Shape/Drawing Presets Panel (Intensity is calibrated live per zone after generation) */}
                    {dosageItems.filter((i) => !i.zoneId || selectedZones.includes(i.zoneId))
                      .length > 0 && (
                      <div className="p-4 rounded-2xl bg-[color:var(--theme-bg)] border-2 border-brand-ink space-y-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-brand-ink/20">
                          <span className="text-xs sm:text-sm font-black text-brand-ink flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-brand-accent-text shrink-0" />
                            <span>
                              اختيار الرسمة والستايل لكل منطقة:
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-brand-ink/75">
                            التحكم بدرجة الوضوح مباشر لكل منطقة بعد التوليد
                          </span>
                        </div>

                        <div className="space-y-4">
                          {dosageItems
                            .filter((i) => !i.zoneId || selectedZones.includes(i.zoneId))
                            .map((item) => {
                              const shapePresets = getShapePresetsForZone(
                                item.zoneId,
                                patientGender,
                                item.category
                              );
                              const activeShapeId = item.shapeId || shapePresets[0]?.id;
                              const activeStage: StageLevel = item.zoneId === 'lips' ? 3 : 4;
                              const isLipZone = item.zoneId === 'lips';

                              return (
                                <div
                                  key={item.id}
                                  className="p-3.5 rounded-2xl bg-[color:var(--theme-surface)] border-2 border-brand-ink/25 space-y-3"
                                >
                                  {/* Zone Header */}
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className="px-2.5 py-1 rounded-lg bg-brand-ink text-brand-on-ink text-xs font-black">
                                        {item.zoneAr.split('(')[0].trim()}
                                      </span>
                                      <span className="text-[11px] font-bold text-brand-ink/80">
                                        {isLipZone
                                          ? 'اختر رسمة الشفة المفضلة:'
                                          : 'اختر ستايل الكنتور / الشد:'}
                                      </span>
                                    </div>
                                  </div>

                                  {/* 1. Shape / Drawing Presets Grid (Photorealistic Studio Close-Ups + Click-to-Zoom) */}
                                  <div
                                    className={`grid gap-2.5 ${
                                      isLipZone
                                        ? 'grid-cols-1 sm:grid-cols-2'
                                        : 'grid-cols-1'
                                    }`}
                                  >
                                    {shapePresets.map((preset) => {
                                      const isSelectedShape = activeShapeId === preset.id;
                                      return (
                                        <div
                                          key={preset.id}
                                          role="button"
                                          tabIndex={0}
                                          onClick={() => updateZoneShapePreset(item.id, preset)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              updateZoneShapePreset(item.id, preset);
                                            }
                                          }}
                                          className={`group p-2 rounded-xl border-2 text-right transition-all cursor-pointer flex items-center gap-3 ${
                                            isSelectedShape
                                              ? 'border-brand-ink bg-brand-accent text-brand-ink shadow-md'
                                              : 'border-brand-ink/25 bg-brand-elevated text-brand-ink hover:border-brand-ink'
                                          }`}
                                        >
                                          <PresetVisualThumbnail
                                            presetId={preset.id}
                                            labelAr={preset.labelAr}
                                            zoneId={item.zoneId}
                                            category={item.category}
                                            image3dUrl={preset.image3dUrl}
                                            contourTagAr={preset.contourTagAr}
                                            isLip={isLipZone}
                                            lipType={preset.svgType}
                                            stage={activeStage}
                                            active={isSelectedShape}
                                            onZoom={() =>
                                              setZoomedPreset({
                                                itemId: item.id,
                                                preset,
                                                zoneId: item.zoneId,
                                                category: item.category,
                                                isLip: isLipZone,
                                                stage: activeStage,
                                                isSelected: isSelectedShape
                                              })
                                            }
                                          />

                                          <div className="min-w-0 flex-1">
                                            <div className="text-xs font-black leading-snug">
                                              {preset.labelAr}
                                            </div>
                                            <div
                                              className={`text-[10px] mt-0.5 leading-relaxed line-clamp-2 ${
                                                isSelectedShape
                                                  ? 'text-brand-ink font-semibold'
                                                  : 'text-brand-ink/80'
                                              }`}
                                            >
                                              {preset.subLabelAr}
                                            </div>
                                          </div>
                                          <div
                                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                              isSelectedShape
                                                ? 'border-brand-ink bg-brand-ink text-brand-on-ink'
                                                : 'border-brand-ink/40 bg-brand-elevated'
                                            }`}
                                          >
                                            {isSelectedShape && (
                                              <CheckCircle2 className="w-3.5 h-3.5" />
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* AI Generation Engine Selector: All 3 Gemini Image Models + Resolution + Approx Price */}
              <div className="pt-3 border-t border-[color:var(--theme-border)]">
                <ImageModelSelector disabled={isSimulating} />
              </div>

              {/* Subtle Clinical Target & Dosage Calibration Summary (478-Point Engine Runs Silently in Background) */}
              <div className="p-3.5 rounded-xl bg-brand-elevated border border-brand-ink/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-brand-ink font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-brand-accent-text shrink-0" />
                    <span>
                      {patientGender === 'male'
                        ? 'العزل التجميلي التلقائي وحماية اللحية والملامح الرجالية مفعل'
                        : 'العزل التجميلي التلقائي للمنطقة المستهدفة وحماية الملامح مفعل'}
                    </span>
                  </span>
                  <span className="font-mono text-brand-accent-text font-bold">
                    {liveCalibration.visualStrengthLabelAr}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  <span className="text-[color:var(--theme-text-muted)]">المناطق المستهدفة في الخطوة القادمة:</span>
                  {(targetingMode === 'custom' ? selectedZones : ['تلقائي شامل']).map((zId) => {
                    const zObj = activeFacialZones.find((z) => z.id === zId);
                    return (
                      <span
                        key={zId}
                        className="px-2 py-0.5 rounded-md bg-brand-ink border border-brand-ink text-brand-on-ink text-[10px] font-bold"
                      >
                        {zObj ? zObj.labelAr.split('(')[0].trim() : zId}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Run Simulation CTA (Supports Step-by-Step Chaining OR Original-Photo Auto Comprehensive Diagnosis) */}
              <button
                type="button"
                onClick={() =>
                  requireConsent(baseImage, () => {
                    void handleSimulate();
                  })
                }
                disabled={
                  !baseImage ||
                  isSimulating ||
                  (targetingMode === 'custom' && selectedZones.length === 0)
                }
                className="w-full py-3.5 px-5 bg-brand-accent text-brand-ink border-2 border-brand-ink rounded-xl font-black text-sm hover:bg-brand-ink hover:text-brand-on-ink transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                {isSimulating ? (
                  <>
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                    <span>
                      {targetingMode === 'auto'
                        ? `جاري التشخيص الشامل التلقائي (AI) على الصورة الأصلية مباشرة عبر ${selectedAiModelMeta.name} (${selectedImageSize})...`
                        : `جاري بناء الخطوة التراكمية #${editHistory.length + 1} عبر ${selectedAiModelMeta.name} (${selectedImageSize})...`}
                    </span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>
                      {targetingMode === 'auto'
                        ? `تشغيل التشخيص الشامل التلقائي (AI) على الصورة الأصلية مباشرة (${selectedAiModelMeta.name} · ${selectedImageSize})`
                        : editHistory.length > 0 && activeStepIndex !== -1
                        ? `إضافة الخطوة التراكمية #${
                            (activeStepIndex >= 0 ? activeStepIndex + 1 : editHistory.length) + 1
                          } فوق النتيجة الحالية (${selectedAiModelMeta.name})`
                        : `تشغيل المحاكاة المعزولة — خطوة #1 (${selectedAiModelMeta.name} · ${selectedImageSize})`}
                    </span>
                  </>
                )}
              </button>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-brand-accent/20 border-2 border-brand-ink text-brand-ink font-bold text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-brand-accent-text" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>
          </div>
          )}

          {/* Left Column in RTL (Visual Before/After Comparison, Cumulative History Strip & Interactive Injection Map): 7 Cols or 12 Cols in Presentation Mode */}
          <div className={`${isPresentationMode ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-6 transition-all duration-500`}>
            <div className="bg-[color:var(--theme-surface)] border border-[color:var(--theme-border)] rounded-2xl p-5 shadow-md">
              {/* Mode Switcher Tabs: Comparison vs Injection Map vs Pixel-Lock Mask + 478 Mesh Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[color:var(--theme-border)]">
                <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMaskPreview(false);
                      setCanvasTab('comparison');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      canvasTab === 'comparison' && !showMaskPreview
                        ? 'bg-brand-accent text-brand-ink shadow-sm'
                        : 'text-[color:var(--theme-text-muted)] hover:text-[color:var(--theme-text)]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>المقارنة التفاعلية (قبل / بعد)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMaskPreview(false);
                      setCanvasTab('injection_map');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      canvasTab === 'injection_map' && !showMaskPreview
                        ? 'bg-brand-accent text-brand-ink shadow-sm'
                        : 'text-[color:var(--theme-text-muted)] hover:text-[color:var(--theme-text)]'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      نقاط الحقن والخيوط ({injectionPoints.length + threadVectors.length})
                    </span>
                  </button>
                </div>

                {resultImage && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-brand-ink border border-brand-ink text-brand-on-ink text-xs font-bold">
                      سجل البناء التراكمي: {editHistory.length} خطوات
                    </span>
                    {editHistory.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRevertToStep(editHistory.length - 2)}
                        className="px-2.5 py-1.5 rounded-lg bg-brand-accent/20 border border-brand-ink text-brand-ink text-xs font-bold hover:bg-brand-accent transition-all cursor-pointer flex items-center gap-1"
                        title="التراجع وحذف آخر خطوة والعودة للخطوة السابقة"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>تراجع للخطوة #{editHistory.length - 1}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadResultImage(
                          sliderAfterImg || resultImage,
                          'clinic-simulation-result'
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-accent text-brand-ink border border-brand-ink/30 text-xs font-bold hover:bg-brand-ink hover:text-brand-on-ink transition-all shadow-sm cursor-pointer"
                      title="تحميل صورة النتيجة"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل الصورة</span>
                    </button>
                  </div>
                )}
              </div>

              {baseImage ? (
                showMaskPreview ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[color:var(--theme-bg)] border border-brand-ink/30">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-brand-ink">
                          أداة تعديل القناع التشريحي بالفرشاة:
                        </span>
                        <button
                          type="button"
                          onClick={() => setMaskBrushMode('add')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                            maskBrushMode === 'add'
                              ? 'bg-brand-accent text-brand-ink border-brand-ink'
                              : 'bg-[color:var(--theme-surface)] text-brand-ink border-brand-ink/30'
                          }`}
                        >
                          <Paintbrush className="w-3.5 h-3.5" />
                          <span>+ فتح منطقة للتعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMaskBrushMode('erase')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                            maskBrushMode === 'erase'
                              ? 'bg-brand-ink text-brand-on-ink border-brand-ink'
                              : 'bg-[color:var(--theme-surface)] text-brand-ink border-brand-ink/30'
                          }`}
                        >
                          <Eraser className="w-3.5 h-3.5" />
                          <span>- قفل وحماية منطقة</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[color:var(--theme-text-muted)]">
                          حجم الفرشاة:
                        </span>
                        <input
                          type="range"
                          min={2}
                          max={15}
                          value={maskBrushSize}
                          onChange={(e) => setMaskBrushSize(Number(e.target.value))}
                          className="w-24 accent-brand-ink cursor-pointer"
                        />
                        {manualMaskStrokes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setManualMaskStrokes([])}
                            className="px-2.5 py-1 rounded-lg text-[11px] bg-brand-accent/20 text-brand-ink border border-brand-ink cursor-pointer font-bold"
                          >
                            إعادة ضبط
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className="relative rounded-xl overflow-hidden border border-brand-ink bg-brand-ink select-none cursor-crosshair max-h-[620px] flex items-center justify-center"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const xPct = ((e.clientX - rect.left) / rect.width) * 100;
                        const yPct = ((e.clientY - rect.top) / rect.height) * 100;
                        setManualMaskStrokes((prev) => [
                          ...prev,
                          {
                            x: Math.max(0, Math.min(100, xPct)),
                            y: Math.max(0, Math.min(100, yPct)),
                            radiusPct: maskBrushSize,
                            mode: maskBrushMode
                          }
                        ]);
                      }}
                    >
                      <img
                        src={resultImage || baseImage}
                        alt="Patient Mask Base"
                        className="w-full h-auto max-h-[620px] object-contain block pointer-events-none"
                      />
                      {maskPreviewUrl && (
                        <img
                          src={maskPreviewUrl}
                          alt="Anatomical Region Lock Mask & 478-Point Mesh"
                          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                        />
                      )}
                      <div className="absolute bottom-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-brand-ink/95 backdrop-blur-md border border-brand-on-ink/30 text-[11px] pointer-events-none">
                        <span className="text-brand-accent-on-dark font-bold">
                          ● المنطقة النشطة ({landmarkTelemetry.unlocked} نقطة): مفتوحة للتعديل بالذكاء الاصطناعي
                        </span>
                        <span className="text-brand-on-ink font-bold">
                          ● المنطقة المحمية ({landmarkTelemetry.locked} نقطة): هوية مقفلة بكسلياً ({landmarkTelemetry.lockedPixelsPct.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                    {resultImage && !isSimulating && (
                      <SimulationDisclaimerBanner compact />
                    )}
                  </div>
                ) : canvasTab === 'comparison' ? (
                  <div className="space-y-4">
                    {/* Comparison Mode Toggle: Original vs Final Cumulative OR Step N-1 vs Step N */}
                    {editHistory.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)]">
                        <span className="text-xs font-bold text-[color:var(--theme-text-muted)]">
                          وضع المقارنة البصرية في السلايدر:
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setComparisonMode('original_vs_cumulative')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                              comparisonMode === 'original_vs_cumulative'
                                ? 'bg-brand-accent text-brand-ink border-brand-ink shadow-sm'
                                : 'bg-[color:var(--theme-surface)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)]'
                            }`}
                          >
                            الأصلية vs النتيجة النهائية التراكمية
                          </button>
                          <button
                            type="button"
                            onClick={() => setComparisonMode('prev_step_vs_current')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                              comparisonMode === 'prev_step_vs_current'
                                ? 'bg-brand-accent text-brand-ink border-brand-ink shadow-sm'
                                : 'bg-[color:var(--theme-surface)] text-[color:var(--theme-text-muted)] border-[color:var(--theme-border)]'
                            }`}
                          >
                            الخطوة السابقة (N-1) vs الخطوة الحالية (N)
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="relative rounded-2xl overflow-hidden">
                      <ImageComparisonSlider
                        beforeImage={sliderBeforeImg || baseImage}
                        afterImage={sliderAfterImg}
                        previousImage={
                          currentDisplayedStep ? currentDisplayedStep.inputImage : null
                        }
                        referenceImage={referenceImage}
                        editHistory={editHistory.map((s) => s.outputImage)}
                        onSelectHistoryImage={(_img, idx) => handlePreviewStep(idx)}
                        hideInternalHistoryStrip={true}
                        isLoading={isSimulating}
                        beforeLabel={sliderBeforeLabelText}
                        afterLabel={sliderAfterLabelText}
                        liveBlendZones={activeLiveBlendZones}
                        defaultLiveBlendPct={100}
                        enableMeshMorph={true}
                        downloadFileName="clinic-simulation-result"
                        bookingContext={{
                          serviceType: 'filler-botox',
                          serviceTitleAr: 'عيادة الفيلر والبوتوكس ونحت الوجه',
                          initialPatientName: patientName,
                          consultationSummary: [
                            ...dosageItems.map((d) => {
                              const stg = d.stage || 2;
                              return `• ${d.zoneAr}${d.shapeLabelAr ? ` (${d.shapeLabelAr})` : ''} — ${STAGE_CONFIG[stg].shortAr}`;
                            }),
                            ...(specialNotes.trim()
                              ? [`ملاحظات خاصة: ${specialNotes.trim()}`]
                              : [])
                          ].join('\n')
                        }}
                      />

                      {/* Cinematic Biometric Laser-Scan Overlay while Simulating */}
                      <AnimatePresence>
                        {isSimulating && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-2xl bg-brand-ink/35 backdrop-blur-[2px] flex flex-col justify-between p-5"
                          >
                            <motion.div
                              animate={{ y: ['0%', '420%', '0%'] }}
                              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                              className="w-full h-16 bg-gradient-to-b from-transparent via-brand-accent/40 to-transparent border-b-2 border-brand-accent shadow-lg"
                            />
                            <div className="mx-auto px-4 py-2.5 rounded-2xl bg-brand-ink border border-brand-accent text-brand-on-ink text-xs font-bold flex items-center gap-2.5 shadow-2xl">
                              <Sparkles className="w-4 h-4 text-brand-accent-on-dark animate-spin" />
                              <span>
                                {simScanStage === 0 &&
                                  (targetingMode === 'auto'
                                    ? '1/3 جاري فحص الوجه وتشخيص الأولويات وفق معايير الجمال العالمية...'
                                    : '1/3 جاري عزل المنطقة المستهدفة وحماية الملامح...')}
                                {simScanStage === 1 &&
                                  (targetingMode === 'auto'
                                    ? '2/3 جاري تطبيق خطة التناغم الشاملة مع حماية العيون والهوية 100%...'
                                    : '2/3 جاري تطبيق الفيلر/البوتوكس بالرسمة والمستوى المحدد...')}
                                {simScanStage === 2 &&
                                  '3/3 جاري موازنة إضاءة ومسام البشرة الطبيعية وتجهيز سلايدر المعايرة...'}
                              </span>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Personalized Global Beauty Standards Diagnosis Report (Auto Comprehensive AI Mode) */}
                    {autoDiagnosisReport && resultImage && !isSimulating && (
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-[color:var(--theme-surface)] border-2 border-brand-ink/25 shadow-sm space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-[color:var(--theme-border)] pb-2">
                          <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-brand-ink shrink-0" />
                            <h4 className="text-xs sm:text-sm font-black text-brand-ink">
                              تشخيص الوجه وفق معايير الجمال العالمية (الأولويات المكتشفة)
                            </h4>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-brand-ink text-brand-on-ink">
                            {autoDiagnosisReport.zones.length} مناطق ذات أولوية
                          </span>
                        </div>
                        {autoDiagnosisReport.beautyStandardSummaryAr && (
                          <p className="text-xs leading-relaxed text-[color:var(--theme-text)]">
                            {autoDiagnosisReport.beautyStandardSummaryAr}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {autoDiagnosisReport.zones.map((z, idx) => {
                            const meta =
                              activeFacialZones.find((f) => f.id === z.zoneId) ||
                              FACIAL_ZONES.find((f) => f.id === z.zoneId) ||
                              MALE_FACIAL_ZONES.find((f) => f.id === z.zoneId);
                            const zoneTitle = meta
                              ? meta.labelAr.replace(/\s*\([^)]*\)\s*/g, ' ').trim()
                              : z.zoneId;
                            const priorityLabel =
                              z.priority === 'critical'
                                ? 'أولوية قصوى'
                                : z.priority === 'high'
                                ? 'أولوية عالية'
                                : 'توازن وتناغم';
                            return (
                              <div
                                key={`${z.zoneId}-${idx}`}
                                className="p-2.5 rounded-xl bg-[color:var(--theme-bg)] border border-[color:var(--theme-border)] space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-black text-brand-ink">
                                    {idx + 1}. {zoneTitle}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                      z.priority === 'critical'
                                        ? 'bg-brand-ink text-brand-on-ink'
                                        : 'bg-brand-accent/70 text-brand-ink'
                                    }`}
                                  >
                                    {priorityLabel}
                                  </span>
                                </div>
                                {z.diagnosisAr && (
                                  <p className="text-[11px] leading-snug text-[color:var(--theme-text-muted)]">
                                    {z.diagnosisAr}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Special Notes & Post-Generation Refinement Box (Replaced Cumulative History Strip) */}
                    {baseImage && (
                      <div className="space-y-2.5">
                        <SpecialNotesField
                          value={resultImage ? postResultEditNotes : specialNotes}
                          onChange={resultImage ? setPostResultEditNotes : setSpecialNotes}
                          domain={patientGender === 'male' ? 'medical-male' : 'medical-female'}
                          mode={resultImage ? 'refine' : 'generate'}
                          titleAr={resultImage ? 'ملاحظات خاصة وتعديلات بعد التوليد' : 'ملاحظات خاصة'}
                          disabled={isSimulating}
                        />
                        {resultImage && (
                          <button
                            type="button"
                            disabled={isSimulating || !postResultEditNotes.trim()}
                            onClick={() => {
                              void handlePostResultRefine();
                            }}
                            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-ink text-brand-on-accent hover:text-brand-on-ink border-2 border-brand-ink text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            {isSimulating ? (
                              <>
                                <RefreshCcw className="w-4 h-4 animate-spin shrink-0" />
                                <span>جاري تطبيق التعديل على النتيجة...</span>
                              </>
                            ) : (
                              <>
                                <Wand2 className="w-4 h-4 shrink-0" />
                                <span>تطبيق التعديل على النتيجة الحالية ({selectedAiModelMeta.name})</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <ClinicalInjectionMap
                      baseImage={baseImage}
                      resultImage={resultImage}
                      points={injectionPoints}
                      vectors={threadVectors}
                      activeToolCategory={activeMapToolCategory}
                      onSelectToolCategory={setActiveMapToolCategory}
                      onAddPoint={handleAddMapPoint}
                      onUpdatePointPosition={handleUpdatePointPosition}
                      onAdjustPointDose={handleAdjustPointDose}
                      onDeletePoint={handleDeletePoint}
                      onAddVector={handleAddMapVector}
                      onAdjustVectorCount={handleAdjustVectorCount}
                      onDeleteVector={handleDeleteVector}
                      onAutoPopulateMap={handleAutoPopulateMap}
                      onClearMap={handleClearMap}
                    />
                    {resultImage && !isSimulating && (
                      <SimulationDisclaimerBanner compact />
                    )}
                  </div>
                )
              ) : (
                <div className="aspect-[4/3] max-h-[440px] w-full rounded-xl border border-[color:var(--theme-border)] bg-[color:var(--theme-bg)]/60 flex flex-col items-center justify-center p-8 text-center">
                  <Sparkles className="w-12 h-12 text-brand-accent-text/40 mb-3" />
                  <p className="text-base font-medium mb-1">
                    شاشة المحاكاة السريرية التراكمية بالرسمات والمراحل الـ 4
                  </p>
                  <p className="text-xs text-[color:var(--theme-text-muted)] max-w-md">
                    ارفع صورة المريض واختر رسمة الشفاه أو ستايل الكنتور للمنطقة مع تحديد مرحلة الامتلاء والبروز (من المرحلة 1 إلى المرحلة 4).
                  </p>
                </div>
              )}
            </div>

            {/* AI Clinical Assessment Summary Card */}
            {resultText && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[color:var(--theme-surface)] border border-[color:var(--theme-border)] rounded-xl p-5 shadow-sm"
              >
                <div className="flex items-center gap-2 text-brand-accent-text font-bold text-sm mb-3">
                  <FileText className="w-4 h-4" />
                  <span>التقييم التشريحي وخطة التجميل اللاجراحي المقترحة</span>
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-line text-[color:var(--theme-text)]/90">
                  {resultText}
                </p>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Printable A4 White-Label Clinical Prescription & Closing Report (Visible ONLY in print mode) */}
      <div
        className="hidden print:block bg-white text-black p-6 sm:p-8 max-w-[210mm] mx-auto font-sans"
        dir="rtl"
      >
        {/* 1. White-Label Clinic Header */}
        <div className="flex items-start justify-between border-b-2 border-gray-900 pb-4 mb-5">
          <div className="flex items-center gap-4">
            {clinicLogo && (
              <img
                src={clinicLogo}
                alt="Clinic Logo"
                className="w-16 h-16 object-contain rounded-lg border border-gray-300 p-1 bg-white"
              />
            )}
            <div>
              <h1 className="text-xl font-bold text-gray-900">
                {clinicName || 'عيادة التجميل اللاجراحي والجلدية التخصصية'}
              </h1>
              <p className="text-sm font-bold text-gray-800 mt-0.5">
                {doctorName} — <span className="font-normal text-gray-600">{doctorTitle}</span>
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                تقرير سريري وخطة الرسمات ومراحل الامتلاء التجميلية المعتمدة (Clinical Aesthetic Plan)
              </p>
            </div>
          </div>
          <div className="text-left text-xs text-gray-700 space-y-0.5 font-mono">
            <div className="font-bold text-gray-900">رقم المرجع: {reportReferenceId}</div>
            <div>التاريخ: {todayFormatted}</div>
            <div>عدد الخطوات التراكمية: {editHistory.length || dosageItems.length}</div>
          </div>
        </div>

        {/* Patient & Consultation Metadata Row */}
        <div className="grid grid-cols-4 gap-3 bg-gray-50 p-3.5 rounded-lg border border-gray-300 mb-5 text-xs">
          <div>
            <span className="font-bold text-gray-500 block text-[10px]">اسم المريض / المريضة:</span>
            <span className="font-bold text-gray-900 text-sm">
              {patientName || 'مراجع استشارة تجميلية'}
            </span>
          </div>
          <div>
            <span className="font-bold text-gray-500 block text-[10px]">رقم الملف الطبي:</span>
            <span className="font-bold text-gray-900">{patientFileId || '—'}</span>
          </div>
          <div>
            <span className="font-bold text-gray-500 block text-[10px]">الطبيب المعالج:</span>
            <span className="font-bold text-gray-900">{doctorName}</span>
          </div>
          <div>
            <span className="font-bold text-gray-500 block text-[10px]">موعد المراجعة والرتوش:</span>
            <span className="font-bold text-gray-900">{retouchDate}</span>
          </div>
        </div>

        {/* 2. Visual Documentation: Before Image, Final Cumulative After Image & Injection Map */}
        {baseImage && (
          <div className="mb-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
              أولاً: التوثيق البصري السريري وخريطة النقاط ومسارات الشد
            </h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="border border-gray-300 rounded-lg p-2 text-center bg-gray-50/50">
                <div className="text-[11px] font-bold mb-1.5 text-gray-800">
                  1. الصورة الأصلية (قبل الإجراء — Before)
                </div>
                <img
                  src={baseImage}
                  alt="Before"
                  className="max-h-52 mx-auto object-contain rounded border border-gray-200"
                />
              </div>

              <div className="border border-gray-300 rounded-lg p-2 text-center bg-gray-50/50">
                <div className="text-[11px] font-bold mb-1.5 text-gray-800">
                  2. النتيجة التوقعية التراكمية (بعد {editHistory.length || 1} خطوات — After)
                </div>
                <img
                  src={resultImage || baseImage}
                  alt="After Cumulative"
                  className="max-h-52 mx-auto object-contain rounded border border-gray-200"
                />
              </div>

              <div className="border border-gray-300 rounded-lg p-2 text-center bg-gray-50/50">
                <div className="text-[11px] font-bold mb-1.5 text-gray-800">
                  3. خريطة النقاط التشريحية ({injectionPoints.length} نقطة / {threadVectors.length} مسار)
                </div>
                <div className="max-h-52 overflow-hidden flex items-center justify-center">
                  <ClinicalInjectionMap
                    baseImage={baseImage}
                    resultImage={null}
                    points={injectionPoints}
                    vectors={threadVectors}
                    activeToolCategory="filler"
                    onSelectToolCategory={() => {}}
                    onAddPoint={() => {}}
                    onUpdatePointPosition={() => {}}
                    onAdjustPointDose={() => {}}
                    onDeletePoint={() => {}}
                    onAddVector={() => {}}
                    onAdjustVectorCount={() => {}}
                    onDeleteVector={() => {}}
                    onAutoPopulateMap={() => {}}
                    onClearMap={() => {}}
                    readOnlyPrint={true}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. Detailed Shape & 4-Stage Plan Table */}
        <div className="mb-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            ثانياً: جدول الرسمات التجميلية ومراحل الامتلاء والبروز المعتمدة (Shape & 4-Stage Plan)
          </h2>
          <table className="w-full border-collapse border border-gray-400 text-xs">
            <thead>
              <tr className="bg-gray-100 text-gray-900">
                <th className="border border-gray-400 py-2 px-2.5 text-right w-14">الخطوة</th>
                <th className="border border-gray-400 py-2 px-2.5 text-right">
                  المنطقة العلاجية والطبقة التشريحية
                </th>
                <th className="border border-gray-400 py-2 px-2.5 text-right">
                  الرسمة / الستايل المختار
                </th>
                <th className="border border-gray-400 py-2 px-2.5 text-right">
                  مرحلة الامتلاء والبروز
                </th>
                <th className="border border-gray-400 py-2 px-2.5 text-right">
                  التوصيف والملاحظات السريرية
                </th>
              </tr>
            </thead>
            <tbody>
              {editHistory.length > 0
                ? editHistory.map((step) => {
                    const stgMeta = STAGE_CONFIG[step.stage || 2];
                    return (
                      <tr key={step.id}>
                        <td className="border border-gray-400 py-2 px-2.5 font-bold">
                          خطوة #{step.stepNumber}
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5">
                          <div className="font-bold text-gray-900">{step.targetZone}</div>
                          <div className="text-[10px] text-gray-600">{step.anatomicalLayerAr}</div>
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5">
                          <div className="font-bold">{step.shapeLabelAr || step.materialBrand}</div>
                          <div className="text-[10px] text-gray-600">
                            {CATEGORY_META[step.category].shortAr}
                          </div>
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5 font-bold">
                          {stgMeta.labelAr}
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5">
                          <div className="text-[10px] text-gray-700">{step.notesAr || stgMeta.descAr}</div>
                        </td>
                      </tr>
                    );
                  })
                : dosageItems.map((item, idx) => {
                    const stgMeta = STAGE_CONFIG[item.stage || 2];
                    return (
                      <tr key={item.id}>
                        <td className="border border-gray-400 py-2 px-2.5 font-bold">
                          #{idx + 1}
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5">
                          <div className="font-bold text-gray-900">{item.zoneAr}</div>
                          <div className="text-[10px] text-gray-600">{item.anatomicalLayerAr}</div>
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5">
                          <div className="font-bold">{item.shapeLabelAr || item.materialAr}</div>
                          <div className="text-[10px] text-gray-600">
                            {CATEGORY_META[item.category].shortAr}
                          </div>
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5 font-bold">
                          {stgMeta.labelAr}
                        </td>
                        <td className="border border-gray-400 py-2 px-2.5">
                          <div className="text-[10px] text-gray-700">{item.notesAr || stgMeta.descAr}</div>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {/* 4. Post-Care Instructions */}
        <div className="mb-5">
          <div className="p-3 border border-gray-300 rounded-lg bg-gray-50 text-xs">
            <div className="font-bold text-gray-900 mb-1">
              تعليمات العناية بعد الإجراء وملاحظات الطبيب (Post-Care & Clinical Notes):
            </div>
            <p className="text-[11px] text-gray-700 leading-relaxed">{postCareNotes}</p>
            {doctorNotes && (
              <p className="text-[11px] text-gray-800 font-semibold mt-1.5 pt-1.5 border-t border-gray-200">
                ملاحظات خاصة بالمريض: {doctorNotes}
              </p>
            )}
            {resultText && (
              <p className="text-[10px] text-gray-600 mt-1.5 pt-1.5 border-t border-gray-200 line-clamp-3">
                ملخص التقييم التشريحي: {resultText}
              </p>
            )}
          </div>
        </div>

        {/* 5. Mandatory Medical & Legal Disclaimer Footer + Signatures */}
        <div className="pt-3 border-t-2 border-gray-900 space-y-4">
          <div className="p-3 rounded-lg bg-gray-100 border border-gray-400 text-[11px] leading-relaxed text-gray-900 font-semibold text-justify">
            <span className="font-black">{SIMULATION_DISCLAIMER_TITLE_AR}: </span>
            {SIMULATION_DISCLAIMER_TEXT_AR}
          </div>

          <div className="grid grid-cols-2 gap-8 pt-2 text-xs">
            <div className="border-t border-dashed border-gray-500 pt-2">
              <div className="font-bold text-gray-900">توقيع وختم الطبيب المعالج:</div>
              <div className="text-gray-600 mt-0.5">
                {doctorName} — {doctorTitle}
              </div>
              <div className="h-8" />
            </div>
            <div className="border-t border-dashed border-gray-500 pt-2">
              <div className="font-bold text-gray-900">
                توقيع المريض بالاطلاع والموافقة على الخطة العلاجية:
              </div>
              <div className="text-gray-600 mt-0.5">
                الاسم: {patientName || '........................................'}
              </div>
              <div className="h-8" />
            </div>
          </div>
        </div>
      </div>
      {/* Interactive High-Resolution Preset Zoom Lightbox */}
      {zoomedPreset && (
        <PresetZoomModal
          isOpen={Boolean(zoomedPreset)}
          onClose={() => setZoomedPreset(null)}
          onSelect={() =>
            updateZoneShapePreset(zoomedPreset.itemId, zoomedPreset.preset)
          }
          isSelected={zoomedPreset.isSelected}
          presetId={zoomedPreset.preset.id}
          labelAr={zoomedPreset.preset.labelAr}
          subLabelAr={zoomedPreset.preset.subLabelAr}
          zoneId={zoomedPreset.zoneId}
          category={zoomedPreset.category}
          image3dUrl={zoomedPreset.preset.image3dUrl}
          contourTagAr={zoomedPreset.preset.contourTagAr}
          isLip={zoomedPreset.isLip}
          lipType={zoomedPreset.preset.svgType}
          stage={zoomedPreset.stage}
          stageLabelAr={STAGE_CONFIG[zoomedPreset.stage].labelAr}
        />
      )}

      {manualCropSource && (
        <CropModal
          imageSrc={manualCropSource}
          onCropCancel={() => setManualCropSource(null)}
          onCropComplete={(croppedImg) => {
            setManualCropSource(null);
            setSmartCropNoticeAr('تم تطبيق القصّ اليدوي للصورة بنجاح');
            applyPreparedBaseImage(croppedImg);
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
