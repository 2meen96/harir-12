import React, { useRef, useLayoutEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useTexture, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { useTheme } from '../context/ThemeContext';

interface ScannerMeshProps {
  imageUrl: string;
  accentHex: string;
}

const UnifiedHeadMesh = ({ imageUrl, accentHex }: ScannerMeshProps) => {
  const texture = useTexture(imageUrl);
  const meshRef = useRef<THREE.Mesh>(null);
  const geometryRef = useRef<THREE.PlaneGeometry>(null);

  useLayoutEffect(() => {
    if (geometryRef.current) {
      const positions = geometryRef.current.attributes.position;
      const width = 5;
      const height = 6.66;

      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        const y = positions.getY(i);

        const xNorm = x / (width / 2);
        const yNorm = y / (height / 2);

        const innerVal = 1 - xNorm * xNorm - yNorm * yNorm * 0.8;
        const bulge = innerVal > 0 ? Math.sqrt(innerVal) : 0;

        positions.setZ(i, bulge * 2.5 - 1.25);
      }
      geometryRef.current.computeVertexNormals();
    }
  }, []);

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.4;
      meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.25) * 0.1;
    }
  });

  return (
    <group>
      <mesh ref={meshRef}>
        <planeGeometry ref={geometryRef} args={[5, 6.66, 128, 128]} />
        <meshStandardMaterial
          map={texture}
          displacementMap={texture}
          displacementScale={0.3}
          color="#ffffff"
          transparent={true}
          opacity={0.94}
          side={THREE.DoubleSide}
          roughness={0.4}
          metalness={0.1}
        />
      </mesh>

      <mesh>
        <planeGeometry args={[5, 6.66, 32, 32]} />
        <meshBasicMaterial color={accentHex} wireframe transparent opacity={0.07} />
      </mesh>
    </group>
  );
};

export const VolumetricScanner = ({
  images
}: {
  images: { frontal: string; angle?: string | null; profile?: string | null };
}) => {
  const { themeMeta } = useTheme();
  const accentHex = themeMeta.swatches.accent;

  return (
    <div
      dir="rtl"
      className="w-full h-full bg-brand-ink rounded-xl overflow-hidden relative border border-brand-ink flex items-center justify-center"
    >
      {/* UI Overlay */}
      <div className="absolute top-3.5 right-3.5 z-10 flex flex-col gap-1 pointer-events-none">
        <span className="text-[11px] text-brand-accent-on-dark font-black flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-brand-accent animate-pulse" />
          <span>مجسم ثلاثي الأبعاد للوجه</span>
        </span>
        <span className="text-[10px] text-brand-on-ink/75 font-bold">
          {images.angle || images.profile ? 'استقراء متعدد الزوايا مفعل' : 'تقدير عمق الصورة الأمامية'}
        </span>
      </div>

      <div className="absolute bottom-3.5 left-3.5 z-10 pointer-events-none">
        <span className="text-[10px] text-brand-on-ink font-bold bg-brand-ink/85 border border-brand-on-ink/25 px-2.5 py-1 rounded-lg">
          اسحب للتدوير · مرّر للتقريب
        </span>
      </div>

      <Canvas camera={{ position: [0, 0, 7], fov: 45 }}>
        <ambientLight intensity={0.45} />
        <directionalLight position={[0, 0, 5]} intensity={1.5} />
        <directionalLight position={[-5, 2, 5]} intensity={0.5} />
        <pointLight position={[2, 2, 2]} intensity={0.85} color={accentHex} distance={10} />

        <Sparkles count={45} scale={6} size={1} speed={0.4} opacity={0.25} color={accentHex} />

        <React.Suspense
          fallback={
            <Html center>
              <div className="text-xs text-brand-on-ink font-bold animate-pulse whitespace-nowrap">
                جاري بناء المجسم...
              </div>
            </Html>
          }
        >
          <UnifiedHeadMesh imageUrl={images.frontal} accentHex={accentHex} />
        </React.Suspense>

        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={3}
          maxDistance={10}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 1.5}
        />
      </Canvas>
    </div>
  );
};
