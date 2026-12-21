import React, { useRef, useState } from 'react';

interface Interactive3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

/**
 * Interactive 3D Perspective Tilt & Specular Gold Glare Card
 * Supports both desktop mouse pointer movement and mobile touch gestures
 * (onTouchStart / onTouchMove / onTouchEnd) without blocking link navigation.
 */
export default function Interactive3DCard({
  children,
  className = '',
  maxTiltDeg = 9
}: Interactive3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = useState<string>(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'
  );
  const [glarePos, setGlarePos] = useState<{ x: number; y: number; opacity: number }>({
    x: 50,
    y: 50,
    opacity: 0
  });

  const applyTiltFromClientPoint = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    const rotateY = (relX - 0.5) * maxTiltDeg * 2;
    const rotateX = (0.5 - relY) * maxTiltDeg * 2;

    setTransformStyle(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(
        2
      )}deg) scale3d(1.018, 1.018, 1.018)`
    );
    setGlarePos({
      x: Math.round(relX * 100),
      y: Math.round(relY * 100),
      opacity: 0.24
    });
  };

  const resetTilt = () => {
    setTransformStyle('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
    setGlarePos((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
          applyTiltFromClientPoint(e.clientX, e.clientY);
        }
      }}
      onPointerLeave={resetTilt}
      onTouchStart={(e) => {
        if (e.touches.length === 1) {
          applyTiltFromClientPoint(e.touches[0].clientX, e.touches[0].clientY);
        }
      }}
      onTouchMove={(e) => {
        if (e.touches.length === 1) {
          applyTiltFromClientPoint(e.touches[0].clientX, e.touches[0].clientY);
        }
      }}
      onTouchEnd={resetTilt}
      onTouchCancel={resetTilt}
      style={{
        transform: transformStyle,
        transformStyle: 'preserve-3d',
        transition:
          glarePos.opacity > 0
            ? 'transform 90ms cubic-bezier(0.2, 0.8, 0.2, 1)'
            : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)'
      }}
      className={`relative will-change-transform ${className}`}
    >
      {/* Dynamic 3D Specular Warm-Gold Glare Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 transition-opacity duration-300"
        style={{
          opacity: glarePos.opacity,
          background: `radial-gradient(320px circle at ${glarePos.x}% ${glarePos.y}%, rgba(212, 175, 55, 0.32), rgba(229, 202, 149, 0.08) 45%, transparent 75%)`
        }}
      />
      {children}
    </div>
  );
}
