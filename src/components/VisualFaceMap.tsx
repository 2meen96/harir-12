import React, { useState, useEffect, useMemo } from 'react';
import { detectAnatomicalLaserNodes, type SmartLaserNodeMap } from '../services/masking';

export interface VisualFaceMapProps {
  selectedArea?: string;
  onSelectArea?: (area: string) => void;
  imageUrl?: string;
  mode?: 'medical' | 'makeup' | 'lenses';
  makeupToggles?: { eyes: boolean; lips: boolean; foundation: boolean };
  onToggleMakeupZone?: (zone: 'eyes' | 'lips' | 'foundation') => void;
}

const DEFAULT_PORTRAIT_URL =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85';

const FALLBACK_LASER_NODES: SmartLaserNodeMap = {
  forehead: { x: 173, y: 128 },
  glabella: { x: 174, y: 158 },
  eyebrows: { x: 204, y: 162, twinX: 144, twinY: 162 },
  eyes: { x: 146, y: 173, twinX: 201, twinY: 173 },
  lenses: { x: 147, y: 174, twinX: 200, twinY: 174 },
  tear_trough: { x: 146, y: 179, twinX: 201, twinY: 179 },
  nose: { x: 174, y: 194 },
  cheeks: { x: 134, y: 199, twinX: 212, twinY: 199 },
  nasolabial: { x: 191, y: 215, twinX: 156, twinY: 215 },
  lips: { x: 174, y: 229 },
  jawline: { x: 212, y: 239, twinX: 136, twinY: 239 },
  chin: { x: 174, y: 254 },
  double_chin_lipo: { x: 174, y: 274 }
};

interface LaserTargetItem {
  id: string;
  nodeKey: string;
  labelAr: string;
  badgeX: number;
  badgeY: number;
  side: 'left' | 'right';
}

const MEDICAL_TARGETS: LaserTargetItem[] = [
  { id: 'forehead (botox wrinkles)', nodeKey: 'forehead', labelAr: 'الجبهة', badgeX: 4, badgeY: 50, side: 'left' },
  { id: 'eyebrows (botox brow lift)', nodeKey: 'eyebrows', labelAr: 'رفع الحاجب', badgeX: 254, badgeY: 50, side: 'right' },
  { id: 'under-eye', nodeKey: 'tear_trough', labelAr: 'تحت العين', badgeX: 4, badgeY: 128, side: 'left' },
  { id: 'cheeks', nodeKey: 'cheeks', labelAr: 'الخدود', badgeX: 254, badgeY: 128, side: 'right' },
  { id: 'nasolabial folds', nodeKey: 'nasolabial', labelAr: 'الابتسامة', badgeX: 4, badgeY: 206, side: 'left' },
  { id: 'lips', nodeKey: 'lips', labelAr: 'الشفاه', badgeX: 254, badgeY: 206, side: 'right' },
  { id: 'jawline', nodeKey: 'jawline', labelAr: 'خط الفك', badgeX: 4, badgeY: 284, side: 'left' },
  { id: 'chin', nodeKey: 'chin', labelAr: 'الذقن', badgeX: 254, badgeY: 284, side: 'right' }
];

const MAKEUP_TARGETS: LaserTargetItem[] = [
  { id: 'eyes', nodeKey: 'eyes', labelAr: 'مكياج العيون', badgeX: 4, badgeY: 108, side: 'left' },
  { id: 'foundation', nodeKey: 'cheeks', labelAr: 'البشرة والكنتور', badgeX: 254, badgeY: 178, side: 'right' },
  { id: 'lips', nodeKey: 'lips', labelAr: 'لون الشفاه', badgeX: 4, badgeY: 248, side: 'left' }
];

const LENSES_TARGETS: LaserTargetItem[] = [
  { id: 'lenses', nodeKey: 'lenses', labelAr: 'قزحية العين', badgeX: 4, badgeY: 164, side: 'left' }
];

export const VisualFaceMap: React.FC<VisualFaceMapProps> = ({
  selectedArea = 'lips',
  onSelectArea,
  imageUrl,
  mode = 'medical',
  makeupToggles,
  onToggleMakeupZone
}) => {
  const [hoveredArea, setHoveredArea] = useState<string | null>(null);
  const [laserNodeMap, setLaserNodeMap] = useState<SmartLaserNodeMap>(FALLBACK_LASER_NODES);
  const [isAutoLocked, setIsAutoLocked] = useState<boolean>(false);

  const activePortrait = imageUrl || DEFAULT_PORTRAIT_URL;

  useEffect(() => {
    let cancelled = false;
    setIsAutoLocked(false);

    detectAnatomicalLaserNodes(activePortrait, {
      x: 66,
      y: 14,
      width: 208,
      height: 372
    }).then((detected) => {
      if (!cancelled && detected) {
        setLaserNodeMap(detected);
        setIsAutoLocked(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activePortrait]);

  const targets = useMemo(() => {
    if (mode === 'makeup') return MAKEUP_TARGETS;
    if (mode === 'lenses') return LENSES_TARGETS;
    return MEDICAL_TARGETS;
  }, [mode]);

  const isTargetActive = (item: LaserTargetItem) => {
    if (hoveredArea === item.id) return true;
    if (mode === 'makeup' && makeupToggles) {
      return Boolean(makeupToggles[item.id as keyof typeof makeupToggles]);
    }
    if (mode === 'lenses') return true;
    return selectedArea === item.id;
  };

  const handleSelectTarget = (item: LaserTargetItem) => {
    if (mode === 'makeup' && onToggleMakeupZone) {
      onToggleMakeupZone(item.id as 'eyes' | 'lips' | 'foundation');
      return;
    }
    if (onSelectArea) {
      onSelectArea(item.id);
    }
  };

  return (
    <div
      dir="rtl"
      className="w-full max-w-[300px] mx-auto rounded-2xl border-2 border-brand-ink bg-brand-ink text-brand-on-ink p-3 flex flex-col justify-between relative overflow-hidden shadow-xl select-none my-2"
    >
      {/* Header Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-brand-on-ink/20">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-brand-accent animate-pulse" />
          <span className="text-[11px] font-black text-brand-on-ink truncate">
            النقاط الليزرية الذكية
          </span>
        </div>
        <span className="text-[10px] font-bold text-brand-accent-on-dark shrink-0">
          {isAutoLocked ? 'تتبع تلقائي نشط' : 'تحديد تفاعلي'}
        </span>
      </div>

      {/* Auto-Tracking Smart Laser SVG */}
      <div className="relative z-10 my-1 flex items-center justify-center">
        <svg
          viewBox="0 0 340 400"
          className="w-full h-auto select-none"
          aria-label="الماسح الليزري الذكي لملامح الوجه"
        >
          <defs>
            <clipPath id="vfmPortraitClip">
              <rect x="66" y="14" width="208" height="372" rx="102" />
            </clipPath>
            <linearGradient id="vfmVignette" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--theme-ink)" stopOpacity="0.38" />
              <stop offset="35%" stopColor="var(--theme-ink)" stopOpacity="0.06" />
              <stop offset="72%" stopColor="var(--theme-ink)" stopOpacity="0.14" />
              <stop offset="100%" stopColor="var(--theme-ink)" stopOpacity="0.72" />
            </linearGradient>
          </defs>

          {/* Outer Capsule Frame & Corner Brackets */}
          <g fill="none">
            <rect
              x="65"
              y="13"
              width="210"
              height="374"
              rx="103"
              stroke="var(--theme-on-ink)"
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
            <path d="M 56 34 L 56 16 L 74 16" stroke="var(--theme-accent)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 284 34 L 284 16 L 266 16" stroke="var(--theme-accent)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 56 366 L 56 384 L 74 384" stroke="var(--theme-accent)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 284 366 L 284 384 L 266 384" stroke="var(--theme-accent)" strokeWidth="1.6" strokeLinecap="round" />
          </g>

          {/* Clean Unobstructed Portrait */}
          <g clipPath="url(#vfmPortraitClip)">
            <rect x="66" y="14" width="208" height="372" fill="var(--theme-ink)" />
            <image
              href={activePortrait}
              x="66"
              y="14"
              width="208"
              height="372"
              preserveAspectRatio="xMidYMid slice"
              opacity="0.93"
            />
            <rect x="66" y="14" width="208" height="372" fill="url(#vfmVignette)" />
          </g>

          {/* Auto-Tracking Smart Laser Nodes & Callouts */}
          {targets.map((item) => {
            const coords =
              laserNodeMap[item.nodeKey] ||
              FALLBACK_LASER_NODES[item.nodeKey] || { x: 170, y: 200 };
            const targetX = coords.x;
            const targetY = coords.y;
            const twinX = coords.twinX;
            const twinY = coords.twinY;

            const isActive = isTargetActive(item);
            const pillWidth = 82;
            const pillHeight = 26;
            const lineStartX = item.side === 'left' ? item.badgeX + pillWidth : item.badgeX;
            const lineStartY = item.badgeY + pillHeight / 2;
            const elbowX = item.side === 'left' ? lineStartX + 12 : lineStartX - 12;

            return (
              <g
                key={item.id}
                onClick={() => handleSelectTarget(item)}
                onMouseEnter={() => setHoveredArea(item.id)}
                onMouseLeave={() => setHoveredArea(null)}
                className="cursor-pointer"
              >
                {/* 2-Segment Articulated Laser Leader Beam */}
                <polyline
                  points={`${lineStartX},${lineStartY} ${elbowX},${lineStartY} ${targetX},${targetY}`}
                  fill="none"
                  stroke={isActive ? 'var(--theme-accent)' : 'var(--theme-on-ink)'}
                  strokeOpacity={isActive ? '1' : '0.35'}
                  strokeWidth={isActive ? '1.6' : '0.9'}
                  strokeDasharray={isActive ? undefined : '2 3'}
                />
                <circle
                  cx={elbowX}
                  cy={lineStartY}
                  r={isActive ? '2.2' : '1.3'}
                  fill={isActive ? 'var(--theme-accent)' : 'var(--theme-on-ink)'}
                />

                {/* Bilateral Symmetry Twin Laser Reticle */}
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
                          strokeWidth="1"
                          strokeDasharray="2 3"
                          opacity="0.7"
                        />
                        <circle
                          cx={twinX}
                          cy={twinY}
                          r="7"
                          fill="none"
                          stroke="var(--theme-accent)"
                          strokeWidth="1.3"
                          strokeDasharray="4 2"
                        />
                      </>
                    )}
                    <circle
                      cx={twinX}
                      cy={twinY}
                      r={isActive ? '3.4' : '2.2'}
                      fill={isActive ? 'var(--theme-on-ink)' : 'var(--theme-accent)'}
                      stroke="var(--theme-ink)"
                      strokeWidth="1.2"
                    />
                  </>
                )}

                {/* Primary Smart Laser Reticle */}
                {isActive ? (
                  <g>
                    <circle
                      cx={targetX}
                      cy={targetY}
                      r="9.5"
                      fill="none"
                      stroke="var(--theme-accent)"
                      strokeWidth="1.4"
                      strokeDasharray="5 2.5"
                    />
                    <circle
                      cx={targetX}
                      cy={targetY}
                      r="4"
                      fill="var(--theme-accent)"
                      stroke="var(--theme-ink)"
                      strokeWidth="1.5"
                    />
                  </g>
                ) : (
                  <g>
                    <circle
                      cx={targetX}
                      cy={targetY}
                      r="5"
                      fill="var(--theme-ink)"
                      fillOpacity="0.6"
                      stroke="var(--theme-on-ink)"
                      strokeWidth="1"
                    />
                    <circle cx={targetX} cy={targetY} r="2.2" fill="var(--theme-on-ink)" />
                  </g>
                )}

                <circle cx={targetX} cy={targetY} r="15" fill="transparent" />

                {/* Side Callout Pill */}
                <rect
                  x={item.badgeX}
                  y={item.badgeY}
                  width={pillWidth}
                  height={pillHeight}
                  rx="8"
                  fill={isActive ? 'var(--theme-accent)' : 'var(--theme-ink)'}
                  stroke={isActive ? 'var(--theme-on-ink)' : 'var(--theme-on-ink)'}
                  strokeOpacity={isActive ? '0.9' : '0.4'}
                  strokeWidth={isActive ? '1.4' : '0.9'}
                />
                <text
                  x={item.badgeX + pillWidth / 2}
                  y={item.badgeY + 16.5}
                  textAnchor="middle"
                  fill={isActive ? 'var(--theme-on-accent)' : 'var(--theme-on-ink)'}
                  fontSize="10.5"
                  fontWeight="800"
                >
                  {item.labelAr}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
