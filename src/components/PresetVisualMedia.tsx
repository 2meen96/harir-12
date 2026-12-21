import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Sparkles, X, ZoomIn } from 'lucide-react';

export const ZONE_STUDIO_IMAGES = {
  cheeks: '/src/assets/images/zone_cheeks_contour_1796237612146.jpg',
  jawlineChin: '/src/assets/images/zone_jawline_chin_1796237614505.jpg',
  underEyeBotox: '/src/assets/images/zone_undereye_botox_1796237616112.jpg',
  noseProfile: '/src/assets/images/zone_nose_profile_1796237615957.jpg',
  nasolabialSkin: '/src/assets/images/zone_nasolabial_smile_1796237616081.jpg',
  threadsLift: '/src/assets/images/zone_threads_lift_1796237617404.jpg'
} as const;

export interface PresetVisualMeta {
  imageUrl: string;
  focalClass: string;
  guideLabelAr: string;
}

export function resolvePresetVisualMeta(params: {
  presetId: string;
  zoneId?: string;
  category?: string;
  image3dUrl?: string;
  contourTagAr?: string;
  isLip?: boolean;
}): PresetVisualMeta {
  const { presetId, zoneId, category, image3dUrl, contourTagAr, isLip } = params;

  if (isLip || zoneId === 'lips' || image3dUrl) {
    return {
      imageUrl: image3dUrl || '/src/assets/images/lip_3d_russian_1796224929744.jpg',
      focalClass:
        presetId === 'inverted'
          ? 'object-center scale-[1.06] -translate-y-0.5'
          : presetId === 'contour'
          ? 'object-center contrast-[1.08]'
          : presetId === 'hollywood'
          ? 'object-center scale-x-[1.04]'
          : 'object-center',
      guideLabelAr: contourTagAr || 'تحديد حواف وامتلاء الشفة'
    };
  }

  // Cheeks
  if (
    zoneId === 'cheeks' ||
    presetId === 'top_model_zygoma' ||
    presetId === 'apple_cheek' ||
    presetId === 'vector_lift_cheek' ||
    presetId === 'male_lateral_zygoma' ||
    presetId === 'male_hollow_sculpt'
  ) {
    return {
      imageUrl: ZONE_STUDIO_IMAGES.cheeks,
      focalClass:
        presetId === 'apple_cheek'
          ? 'object-[46%_46%] scale-[1.12]'
          : presetId === 'vector_lift_cheek' || presetId === 'male_hollow_sculpt'
          ? 'object-[54%_48%] scale-[1.08]'
          : 'object-[52%_44%] scale-[1.10]',
      guideLabelAr:
        presetId === 'apple_cheek'
          ? 'امتلاء منتصف الوجنة الناعم'
          : presetId === 'vector_lift_cheek' || presetId === 'male_hollow_sculpt'
          ? 'رفع وشد منتصف الوجه للأعلى'
          : 'رفع قوس عظمة الخد العالي (CK1–CK2)'
    };
  }

  // Jawline, Chin, Double Chin / Jowl Lipolysis
  if (
    zoneId === 'jawline' ||
    zoneId === 'chin' ||
    zoneId === 'double_chin_lipo' ||
    zoneId === 'jowl_lipo' ||
    presetId.includes('jaw') ||
    presetId.includes('texas') ||
    presetId.includes('nefertiti') ||
    presetId.includes('v_line') ||
    presetId.includes('chin') ||
    presetId.includes('neck') ||
    presetId.includes('spartan') ||
    presetId === 'e_line_profile' ||
    presetId === 'male_athletic_projection' ||
    presetId === 'male_cleft_sculpt' ||
    presetId === 'slim_lower_contour'
  ) {
    return {
      imageUrl: ZONE_STUDIO_IMAGES.jawlineChin,
      focalClass:
        zoneId === 'chin' ||
        presetId === 'v_shape_chin' ||
        presetId === 'heart_chin' ||
        presetId === 'e_line_profile' ||
        presetId === 'male_square_chin' ||
        presetId === 'male_athletic_projection' ||
        presetId === 'male_cleft_sculpt'
          ? 'object-[26%_62%] scale-[1.18]'
          : zoneId === 'double_chin_lipo' ||
            zoneId === 'jowl_lipo' ||
            presetId === 'razor_neck_angle' ||
            presetId === 'slim_lower_contour'
          ? 'object-[42%_76%] scale-[1.12]'
          : 'object-[56%_56%] scale-[1.06]',
      guideLabelAr:
        zoneId === 'chin'
          ? 'تحديد وإبراز قمة الذقن المتناسقة'
          : zoneId === 'double_chin_lipo' || zoneId === 'jowl_lipo'
          ? 'نحت زاوية الفك وإزالة اللغلوغ'
          : 'رسم خط وزاوية الفك السفلي بوضوح'
    };
  }

  // Under-eye & Botox
  if (
    zoneId === 'tear_trough' ||
    category === 'botox' ||
    presetId === 'flat_rested' ||
    presetId === 'bag_camouflage' ||
    presetId.startsWith('botox_')
  ) {
    return {
      imageUrl: ZONE_STUDIO_IMAGES.underEyeBotox,
      focalClass:
        zoneId === 'tear_trough' || presetId === 'flat_rested' || presetId === 'bag_camouflage'
          ? 'object-[48%_46%] scale-[1.18]'
          : 'object-[50%_24%] scale-[1.06]',
      guideLabelAr:
        zoneId === 'tear_trough'
          ? 'تنعيم التجويف والظل تحت العين'
          : 'تمليس خطوط الجبهة وحول العين'
    };
  }

  // Nose
  if (zoneId === 'nose' || presetId === 'straight_bridge' || presetId === 'pixie_tip_lift') {
    return {
      imageUrl: ZONE_STUDIO_IMAGES.noseProfile,
      focalClass:
        presetId === 'pixie_tip_lift'
          ? 'object-[42%_54%] scale-[1.16]'
          : 'object-[44%_46%] scale-[1.10]',
      guideLabelAr:
        presetId === 'pixie_tip_lift'
          ? 'استقامة الجسر مع رفع ناعم للأرنبة'
          : 'استقامة متناسقة لجسر الأنف'
    };
  }

  // Threads
  if (category === 'threads' || presetId.startsWith('threads_')) {
    return {
      imageUrl: ZONE_STUDIO_IMAGES.threadsLift,
      focalClass:
        presetId === 'threads_sharp_contour'
          ? 'object-[52%_62%] scale-[1.08]'
          : 'object-[54%_46%] scale-[1.06]',
      guideLabelAr:
        presetId === 'threads_sharp_contour'
          ? 'شد وتحديد الحافة السفلية للوجه'
          : 'شد ورفع الأنسجة للأعلى والخارج'
    };
  }

  // Nasolabial, Skinbooster & Pigmentation
  return {
    imageUrl: ZONE_STUDIO_IMAGES.nasolabialSkin,
    focalClass:
      zoneId === 'nasolabial' || presetId === 'pyriform_lift' || presetId === 'full_fold_smooth'
        ? 'object-[68%_56%] scale-[1.14]'
        : 'object-[50%_46%] scale-[1.04]',
    guideLabelAr:
      zoneId === 'nasolabial'
        ? 'تعبئة وتنعيم خطوط الابتسامة'
        : 'نضارة وتنعيم ملمس البشرة'
  };
}

/**
 * Precision soft anatomical contour guide overlay calibrated to each 4:3 photo.
 * Strictly uses Signal Orange (#FF5A0A) and Pastel Orchid Pink (#E7B0DE).
 */
export function SoftContourGuideOverlay({
  presetId,
  zoneId,
  category,
  isLip = false,
  lipType,
  stage = 2,
  large = false
}: {
  presetId: string;
  zoneId?: string;
  category?: string;
  isLip?: boolean;
  lipType?: string;
  stage?: 1 | 2 | 3 | 4;
  large?: boolean;
}) {
  const sw = large ? 2.2 : 2.6;
  const swSub = large ? 1.35 : 1.65;
  const opacityScale = stage === 1 ? 0.78 : stage === 2 ? 0.88 : stage === 3 ? 0.95 : 1;
  const uid = `cg-${presetId}-${large ? 'lg' : 'sm'}`;

  if (isLip || zoneId === 'lips') {
    return (
      <svg
        viewBox="0 0 240 180"
        className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        style={{ opacity: opacityScale }}
        aria-hidden="true"
      >
        <defs>
          <filter id={uid} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation={large ? '1.8' : '1.4'} result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter={`url(#${uid})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {lipType === 'russian' && (
            <>
              <path
                d="M 48 92 C 74 62, 98 50, 111 64 L 120 74 L 129 64 C 142 50, 166 62, 192 92"
                stroke="var(--theme-accent)"
                strokeWidth={sw}
              />
              <path
                d="M 52 96 C 78 134, 162 134, 188 96"
                stroke="var(--theme-on-ink)"
                strokeWidth={swSub}
                strokeDasharray="4 3"
              />
              <path d="M 111 86 L 111 54 M 106 60 L 111 53 L 116 60" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
              <path d="M 129 86 L 129 54 M 124 60 L 129 53 L 134 60" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
            </>
          )}
          {lipType === 'classic' && (
            <>
              <path
                d="M 46 92 C 72 68, 96 64, 120 74 C 144 64, 168 68, 194 92"
                stroke="var(--theme-on-ink)"
                strokeWidth={swSub}
              />
              <path
                d="M 50 96 C 78 128, 162 128, 190 96"
                stroke="var(--theme-accent)"
                strokeWidth={sw}
              />
            </>
          )}
          {lipType === 'heart' && (
            <>
              <path
                d="M 58 92 C 80 62, 99 52, 110 64 L 120 78 L 130 64 C 141 52, 160 62, 182 92"
                stroke="var(--theme-accent)"
                strokeWidth={sw}
              />
              <circle cx="110" cy="60" r={large ? 3 : 3.5} fill="var(--theme-on-ink)" />
              <circle cx="130" cy="60" r={large ? 3 : 3.5} fill="var(--theme-on-ink)" />
              <path
                d="M 66 96 C 88 126, 152 126, 174 96"
                stroke="var(--theme-on-ink)"
                strokeWidth={swSub}
                strokeDasharray="4 3"
              />
            </>
          )}
          {lipType === 'barbie' && (
            <>
              <path
                d="M 52 92 C 76 66, 98 58, 120 70 C 142 58, 164 66, 188 92"
                stroke="var(--theme-on-ink)"
                strokeWidth={swSub}
              />
              <ellipse cx="98" cy="112" rx="22" ry="11" stroke="var(--theme-accent)" strokeWidth={sw} strokeDasharray="5 3" />
              <ellipse cx="142" cy="112" rx="22" ry="11" stroke="var(--theme-accent)" strokeWidth={sw} strokeDasharray="5 3" />
            </>
          )}
          {lipType === 'contour' && (
            <>
              <path
                d="M 42 92 C 68 64, 96 56, 120 70 C 144 56, 172 64, 198 92 C 172 132, 68 132, 42 92 Z"
                stroke="var(--theme-accent)"
                strokeWidth={sw}
              />
              <path d="M 38 98 L 46 86 M 202 98 L 194 86" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
            </>
          )}
          {lipType === 'keyhole' && (
            <>
              <path
                d="M 52 92 C 76 66, 98 60, 120 72 C 142 60, 164 66, 188 92"
                stroke="var(--theme-on-ink)"
                strokeWidth={swSub}
              />
              <path d="M 58 98 C 78 130, 108 132, 118 118" stroke="var(--theme-accent)" strokeWidth={sw} />
              <path d="M 182 98 C 162 130, 132 132, 122 118" stroke="var(--theme-accent)" strokeWidth={sw} />
              <ellipse cx="120" cy="95" rx="7" ry="4.5" stroke="var(--theme-accent)" strokeWidth={sw} />
            </>
          )}
          {lipType === 'hollywood' && (
            <>
              <path
                d="M 34 92 C 64 64, 94 60, 120 70 C 146 60, 176 64, 206 92"
                stroke="var(--theme-accent)"
                strokeWidth={sw}
              />
              <path
                d="M 38 96 C 68 130, 172 130, 202 96"
                stroke="var(--theme-accent)"
                strokeWidth={sw}
                strokeDasharray="6 3"
              />
              <path d="M 48 92 L 30 92 M 192 92 L 210 92" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
            </>
          )}
          {lipType === 'inverted' && (
            <>
              <path
                d="M 48 94 C 72 56, 98 46, 120 62 C 142 46, 168 56, 192 94"
                stroke="var(--theme-accent)"
                strokeWidth={sw + 0.4}
              />
              <path d="M 120 82 L 120 50 M 114 57 L 120 49 L 126 57" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
              <path d="M 58 98 C 86 118, 154 118, 182 98" stroke="var(--theme-on-ink)" strokeWidth={swSub} strokeDasharray="4 3" />
            </>
          )}
          {(lipType === 'male_hydration' || lipType === 'male_symmetry') && (
            <>
              <path d="M 50 92 Q 120 88 190 92" stroke="var(--theme-accent)" strokeWidth={sw} strokeDasharray="5 3" />
              <path
                d="M 54 96 C 84 116, 156 116, 186 96"
                stroke="var(--theme-on-ink)"
                strokeWidth={swSub}
                strokeDasharray="4 4"
              />
            </>
          )}
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 180"
      className="pointer-events-none absolute inset-0 z-20 w-full h-full"
      style={{ opacity: opacityScale }}
      aria-hidden="true"
    >
      <defs>
        <filter id={uid} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation={large ? '1.8' : '1.4'} result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g filter={`url(#${uid})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* 1. CHEEKS: Top-Model High Contour (رسمة كونتور العارضات) */}
        {(presetId === 'top_model_zygoma' || presetId === 'male_lateral_zygoma') && (
          <>
            {/* Sculpted high zygomatic arch highlight curve */}
            <path
              d="M 114 96 Q 134 86 156 66"
              stroke="var(--theme-accent)"
              strokeWidth={sw + 0.3}
            />
            <path
              d="M 122 104 Q 140 94 160 76"
              stroke="var(--theme-on-ink)"
              strokeWidth={swSub}
              strokeDasharray="4 3"
            />
            {/* CK1 & CK2 precision anchor dots */}
            <circle cx="132" cy="84" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            <circle cx="152" cy="70" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            {/* Upward lateral lift vector */}
            <path d="M 136 74 L 154 58 M 146 58 L 155 57 L 153 66" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
          </>
        )}

        {/* 1b. CHEEKS: Soft Apple Cheek */}
        {presetId === 'apple_cheek' && (
          <>
            <ellipse
              cx="126"
              cy="86"
              rx="22"
              ry="14"
              transform="rotate(-14 126 86)"
              fill="rgba(255, 90, 10, 0.16)"
              stroke="var(--theme-accent)"
              strokeWidth={sw}
              strokeDasharray="5 3"
            />
            <path d="M 114 84 Q 126 76 138 82" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
            <circle cx="126" cy="86" r={large ? 3 : 3.5} fill="var(--theme-on-ink)" />
          </>
        )}

        {/* 1c. CHEEKS: Midface Vector Lift */}
        {(presetId === 'vector_lift_cheek' || presetId === 'male_hollow_sculpt') && (
          <>
            <path d="M 116 108 L 146 70 M 138 72 L 147 69 L 147 78" stroke="var(--theme-accent)" strokeWidth={sw} />
            <path d="M 128 112 L 158 78 M 150 80 L 159 77 L 158 86" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
            <path d="M 110 98 Q 134 96 154 78" stroke="var(--theme-accent)" strokeWidth={swSub} strokeDasharray="4 3" />
          </>
        )}

        {/* 2. JAWLINE: Nefertiti / Executive Natural */}
        {(presetId === 'nefertiti_sharp' || presetId === 'male_natural_jaw') && (
          <>
            <path
              d="M 74 112 Q 116 110 154 90 Q 165 76 172 56"
              stroke="var(--theme-accent)"
              strokeWidth={sw + 0.3}
            />
            <path
              d="M 80 119 Q 120 116 158 96"
              stroke="var(--theme-on-ink)"
              strokeWidth={swSub}
              strokeDasharray="4 3"
            />
          </>
        )}

        {/* 2b. JAWLINE: Texas (Feminine / Male 90°) */}
        {(presetId === 'fem_texas' || presetId === 'male_texas_90') && (
          <>
            <path
              d="M 78 112 L 154 92 L 171 54"
              stroke="var(--theme-accent)"
              strokeWidth={sw + 0.3}
            />
            {/* Crisp gonial angle focal ring */}
            <circle cx="154" cy="92" r={large ? 9 : 10} stroke="var(--theme-on-ink)" strokeWidth={swSub} strokeDasharray="4 3" />
            <circle cx="154" cy="92" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            <path d="M 158 96 L 170 102 M 164 103 L 171 102 L 168 96" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
          </>
        )}

        {/* 2c. JAWLINE: Slender V-Line / Spartan Chisel */}
        {(presetId === 'v_line_slim' || presetId === 'male_spartan_chisel') && (
          <>
            <path
              d="M 72 111 Q 118 106 156 84"
              stroke="var(--theme-accent)"
              strokeWidth={sw}
            />
            <path d="M 140 78 Q 112 92 84 100" stroke="var(--theme-on-ink)" strokeWidth={swSub} strokeDasharray="4 3" />
            <path d="M 132 106 L 116 96 M 118 103 L 115 95 L 123 96" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
          </>
        )}

        {/* 3. CHIN: V-Shape / Heart / E-Line / Male Chin */}
        {(zoneId === 'chin' ||
          presetId === 'v_shape_chin' ||
          presetId === 'heart_chin' ||
          presetId === 'e_line_profile' ||
          presetId === 'male_square_chin' ||
          presetId === 'male_athletic_projection' ||
          presetId === 'male_cleft_sculpt') && (
          <>
            {presetId === 'e_line_profile' || presetId === 'male_athletic_projection' ? (
              <>
                <line x1="60" y1="36" x2="72" y2="116" stroke="var(--theme-on-ink)" strokeWidth={swSub} strokeDasharray="4 3" />
                <path d="M 88 106 L 68 108 M 74 103 L 67 108 L 74 113" stroke="var(--theme-accent)" strokeWidth={sw} />
                <circle cx="72" cy="108" r={large ? 3.5 : 4} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
              </>
            ) : presetId === 'heart_chin' || presetId === 'male_cleft_sculpt' ? (
              <>
                <ellipse
                  cx="78"
                  cy="104"
                  rx="16"
                  ry="11"
                  fill="rgba(255, 90, 10, 0.16)"
                  stroke="var(--theme-accent)"
                  strokeWidth={sw}
                />
                <circle cx="74" cy="104" r={large ? 2.6 : 3} fill="var(--theme-on-ink)" />
                <circle cx="84" cy="104" r={large ? 2.6 : 3} fill="var(--theme-on-ink)" />
              </>
            ) : (
              <>
                <path
                  d="M 68 92 Q 70 112 88 112 L 106 108"
                  stroke="var(--theme-accent)"
                  strokeWidth={sw + 0.3}
                />
                <path d="M 78 98 L 72 116 M 68 110 L 72 117 L 78 112" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
              </>
            )}
          </>
        )}

        {/* 4. DOUBLE CHIN & JOWL LIPOLYSIS */}
        {(zoneId === 'double_chin_lipo' ||
          zoneId === 'jowl_lipo' ||
          presetId === 'razor_neck_angle' ||
          presetId === 'slim_lower_contour') && (
          <>
            <path
              d="M 76 112 L 116 108 L 122 146"
              stroke="var(--theme-accent)"
              strokeWidth={sw + 0.2}
            />
            <path d="M 92 126 L 94 112 M 89 117 L 94 111 L 99 117" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
            <path d="M 108 124 L 110 110 M 105 115 L 110 109 L 115 115" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
          </>
        )}

        {/* 5. UNDER-EYE TEAR TROUGH */}
        {(zoneId === 'tear_trough' || presetId === 'flat_rested' || presetId === 'bag_camouflage') && (
          <>
            <path
              d="M 102 82 Q 124 92 146 80"
              stroke="var(--theme-accent)"
              strokeWidth={sw + 0.2}
            />
            <path
              d="M 106 89 Q 125 97 144 87"
              stroke="var(--theme-on-ink)"
              strokeWidth={swSub}
              strokeDasharray="4 3"
            />
            {presetId === 'bag_camouflage' && (
              <>
                <circle cx="114" cy="88" r={large ? 2.8 : 3.2} fill="var(--theme-accent)" />
                <circle cx="134" cy="86" r={large ? 2.8 : 3.2} fill="var(--theme-accent)" />
              </>
            )}
          </>
        )}

        {/* 6. BOTOX (Forehead / Glabella / Crow's Feet) */}
        {(category === 'botox' || presetId.startsWith('botox_')) && zoneId !== 'tear_trough' && (
          <>
            <path d="M 76 36 Q 112 28 144 38" stroke="var(--theme-on-ink)" strokeWidth={swSub} strokeDasharray="5 3" />
            <circle cx="90" cy="36" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            <circle cx="112" cy="33" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            <circle cx="134" cy="37" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
            {presetId === 'botox_flawless_glass' && (
              <>
                <circle cx="96" cy="56" r={large ? 3 : 3.5} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
                <path d="M 148 64 L 158 60 M 148 70 L 160 70" stroke="var(--theme-accent)" strokeWidth={swSub} />
              </>
            )}
          </>
        )}

        {/* 7. NOSE PROFILE */}
        {(zoneId === 'nose' || presetId === 'straight_bridge' || presetId === 'pixie_tip_lift') && (
          <>
            {/* Crisp straight dorsal line */}
            <line x1="112" y1="60" x2="92" y2="94" stroke="var(--theme-accent)" strokeWidth={sw + 0.3} />
            <circle cx="105" cy="72" r={large ? 2.8 : 3.4} fill="var(--theme-on-ink)" />
            {presetId === 'pixie_tip_lift' && (
              <>
                <circle cx="91" cy="95" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
                <path d="M 88 106 Q 82 96 86 86 M 81 91 L 86 85 L 90 92" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
              </>
            )}
          </>
        )}

        {/* 8. THREADS LIFT */}
        {(category === 'threads' || presetId.startsWith('threads_')) && (
          <>
            {presetId === 'threads_sharp_contour' ? (
              <>
                <path d="M 102 126 Q 134 116 164 92" stroke="var(--theme-accent)" strokeWidth={sw + 0.3} />
                <path d="M 136 116 L 164 88 M 156 89 L 165 87 L 163 96" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
                <circle cx="164" cy="88" r={large ? 3.2 : 3.8} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
              </>
            ) : (
              <>
                <path d="M 114 96 L 158 58 M 150 59 L 159 57 L 157 66" stroke="var(--theme-accent)" strokeWidth={sw} />
                <path d="M 122 110 L 166 74 M 158 75 L 167 73 L 165 82" stroke="var(--theme-on-ink)" strokeWidth={swSub} strokeDasharray="4 3" />
                <path d="M 114 54 L 146 42 M 139 40 L 147 42 L 142 48" stroke="var(--theme-accent)" strokeWidth={swSub} />
              </>
            )}
          </>
        )}

        {/* 9. NASOLABIAL & SKINBOOSTER */}
        {(zoneId === 'nasolabial' ||
          presetId === 'pyriform_lift' ||
          presetId === 'full_fold_smooth' ||
          presetId === 'skin_glass_radiance' ||
          presetId === 'skin_deep_repair') && (
          <>
            {zoneId === 'nasolabial' || presetId === 'pyriform_lift' || presetId === 'full_fold_smooth' ? (
              <>
                <path
                  d="M 184 74 C 174 88, 166 100, 160 116"
                  stroke="var(--theme-accent)"
                  strokeWidth={sw + 0.2}
                />
                {presetId === 'pyriform_lift' ? (
                  <circle cx="182" cy="78" r={large ? 4 : 4.5} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.4" />
                ) : (
                  <path d="M 168 96 L 152 92 M 157 88 L 151 92 L 156 97" stroke="var(--theme-on-ink)" strokeWidth={swSub} />
                )}
              </>
            ) : (
              <>
                <circle cx="122" cy="68" r={large ? 3 : 3.5} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
                <circle cx="144" cy="76" r={large ? 3 : 3.5} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
                <circle cx="132" cy="96" r={large ? 3 : 3.5} fill="var(--theme-accent)" stroke="var(--theme-on-ink)" strokeWidth="1.2" />
                <path
                  d="M 122 68 L 144 76 L 132 96 Z"
                  stroke="var(--theme-on-ink)"
                  strokeWidth={swSub}
                  strokeDasharray="4 3"
                />
              </>
            )}
          </>
        )}
      </g>
    </svg>
  );
}

/**
 * Balanced 4:3 photorealistic thumbnail with soft contour overlay and click-to-zoom button.
 */
export function PresetVisualThumbnail({
  presetId,
  labelAr,
  zoneId,
  category,
  image3dUrl,
  contourTagAr,
  isLip = false,
  lipType,
  stage = 2,
  active,
  onZoom
}: {
  presetId: string;
  labelAr: string;
  zoneId?: string;
  category?: string;
  image3dUrl?: string;
  contourTagAr?: string;
  isLip?: boolean;
  lipType?: string;
  stage?: 1 | 2 | 3 | 4;
  active: boolean;
  onZoom?: () => void;
}) {
  const meta = resolvePresetVisualMeta({
    presetId,
    zoneId,
    category,
    image3dUrl,
    contourTagAr,
    isLip
  });

  return (
    <div
      role={onZoom ? 'button' : undefined}
      tabIndex={onZoom ? 0 : undefined}
      aria-label={onZoom ? `تكبير معاينة ${labelAr}` : undefined}
      title={onZoom ? 'انقر لتكبير الصورة ومعاينتها بوضوح' : undefined}
      onClick={(e) => {
        if (!onZoom) return;
        e.stopPropagation();
        onZoom();
      }}
      onKeyDown={(e) => {
        if (!onZoom) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onZoom();
        }
      }}
      className={`group/thumb relative w-[84px] h-[63px] sm:w-[92px] sm:h-[69px] rounded-xl overflow-hidden bg-brand-ink border-2 shrink-0 transition-all duration-200 ${
        active
          ? 'border-brand-ink shadow-md ring-1 ring-brand-ink/30'
          : 'border-brand-ink/45 group-hover:border-brand-ink'
      } ${onZoom ? 'cursor-zoom-in' : ''}`}
    >
      {/* Zero-Broken-Image Styled Fallback Layer */}
      <div className="absolute inset-0 bg-brand-ink flex items-center justify-center">
        <Sparkles className="w-4 h-4 text-brand-on-ink/40" />
      </div>

      {/* Photorealistic Anatomical Studio Image */}
      <img
        src={meta.imageUrl}
        alt={labelAr}
        referrerPolicy="no-referrer"
        loading="lazy"
        className={`relative z-10 w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-[1.06] ${meta.focalClass}`}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />

      {/* Measured Edge Scrim for Clean Contrast */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-brand-ink/65 via-transparent to-brand-ink/20" />

      {/* Precision Soft Anatomical Contour Overlay */}
      <SoftContourGuideOverlay
        presetId={presetId}
        zoneId={zoneId}
        category={category}
        isLip={isLip}
        lipType={lipType}
        stage={stage}
      />

      {/* Functional Zoom Affordance Corner Indicator */}
      {onZoom && (
        <span className="absolute bottom-1 left-1 z-30 w-5 h-5 rounded-md bg-brand-ink/90 text-brand-on-ink group-hover/thumb:bg-brand-accent group-hover/thumb:text-brand-on-accent border border-brand-on-ink/35 flex items-center justify-center transition-colors shadow-sm">
          <ZoomIn className="w-3 h-3" strokeWidth={2.4} />
        </span>
      )}
    </div>
  );
}

/**
 * Interactive High-Resolution Lightbox Modal for inspecting any Lip or Facial Zone Preset.
 */
export function PresetZoomModal({
  isOpen,
  onClose,
  onSelect,
  isSelected,
  presetId,
  labelAr,
  subLabelAr,
  zoneId,
  category,
  image3dUrl,
  contourTagAr,
  isLip = false,
  lipType,
  stage = 2,
  stageLabelAr
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelect: () => void;
  isSelected: boolean;
  presetId: string;
  labelAr: string;
  subLabelAr: string;
  zoneId?: string;
  category?: string;
  image3dUrl?: string;
  contourTagAr?: string;
  isLip?: boolean;
  lipType?: string;
  stage?: 1 | 2 | 3 | 4;
  stageLabelAr?: string;
}) {
  const [showGuides, setShowGuides] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setShowGuides(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const meta = resolvePresetVisualMeta({
    presetId,
    zoneId,
    category,
    image3dUrl,
    contourTagAr,
    isLip
  });

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة مكبرة: ${labelAr}`}
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-brand-ink/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-brand-on-ink/20">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-brand-on-ink truncate">
              {labelAr}
            </h3>
            <p className="text-[11px] text-brand-on-ink/75 truncate">
              {meta.guideLabelAr}
              {stageLabelAr ? ` · ${stageLabelAr}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="w-9 h-9 rounded-xl bg-brand-on-ink/15 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* High-Resolution 4:3 Preview Canvas */}
        <div className="p-4 space-y-3.5">
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-brand-ink border border-brand-on-ink/25 shadow-inner">
            <img
              src={meta.imageUrl}
              alt={labelAr}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${meta.focalClass}`}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-brand-ink/60 via-transparent to-brand-ink/15" />

            {showGuides && (
              <SoftContourGuideOverlay
                presetId={presetId}
                zoneId={zoneId}
                category={category}
                isLip={isLip}
                lipType={lipType}
                stage={stage}
                large
              />
            )}

            {/* Toggle Guide Lines On/Off */}
            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-ink/90 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-on-ink/35 text-[11px] font-bold transition-colors cursor-pointer shadow-md"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{showGuides ? 'إخفاء خطوط التحديد' : 'إظهار خطوط التحديد'}</span>
            </button>
          </div>

          {/* Description */}
          <p className="text-xs sm:text-[13px] leading-relaxed text-brand-on-ink/95">
            {subLabelAr}
          </p>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-brand-on-ink/35 text-xs font-bold text-brand-on-ink hover:bg-brand-on-ink/10 transition-colors cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => {
                onSelect();
                onClose();
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-canvas text-brand-on-accent text-xs font-black shadow-md transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSelected ? 'هذه الرسمة معتمدة حالياً' : 'اعتماد هذه الرسمة'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
