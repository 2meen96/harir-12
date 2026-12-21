import React, { useRef, useState } from 'react';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
  glareColor?: string;
}

/**
 * Interactive 3D Perspective Tilt Card with real-time pointer rotation
 * (rotateX / rotateY), specular gold glare spotlight, and Z-depth layering.
 */
export default function TiltCard3D({
  children,
  className = '',
  maxTiltDeg = 9,
  glareColor = 'rgba(212, 175, 55, 0.22)'
}: TiltCard3DProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = useState<string>(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'
  );
  const [glareStyle, setGlareStyle] = useState<{ x: number; y: number; opacity: number }>({
    x: 50,
    y: 50,
    opacity: 0
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    const rotateY = (relX - 0.5) * maxTiltDeg * 2;
    const rotateX = (0.5 - relY) * maxTiltDeg * 2;

    setTransformStyle(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(
        2
      )}deg) scale3d(1.018, 1.018, 1.018)`
    );
    setGlareStyle({
      x: Math.round(relX * 100),
      y: Math.round(relY * 100),
      opacity: 1
    });
  };

  const handlePointerLeave = () => {
    setTransformStyle('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
    setGlareStyle((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: transformStyle,
        transformStyle: 'preserve-3d',
        transition:
          glareStyle.opacity > 0
            ? 'transform 90ms cubic-bezier(0.03, 0.98, 0.52, 0.99)'
            : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)'
      }}
      className={`relative will-change-transform ${className}`}
    >
      {/* Dynamic 3D Specular Gold Glare Overlay */}
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(360px circle at ${glareStyle.x}% ${glareStyle.y}%, ${glareColor}, transparent 70%)`,
          opacity: glareStyle.opacity,
          transition: 'opacity 250ms ease'
        }}
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-20"
      />
      {children}
    </div>
  );
}
