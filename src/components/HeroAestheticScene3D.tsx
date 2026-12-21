import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, ChevronDown, ChevronUp, Sparkles, Sun, Compass } from 'lucide-react';
import { type AppThemeId, useTheme } from '../context/ThemeContext';

export type SculptureMode = 'elixir' | 'biometric' | 'royal_crown';
export type LightingPreset = 'champagne' | 'swiss_daylight' | 'royal_night';

const SCULPTURE_MODES: { id: SculptureMode; labelAr: string; subtitleAr: string }[] = [
  {
    id: 'elixir',
    labelAr: 'كبسولة الفيلر والنضارة',
    subtitleAr: 'قلب الذهب السائل والكريستال البصري'
  },
  {
    id: 'biometric',
    labelAr: 'التناظر البيومتري 360°',
    subtitleAr: 'حلقات النسبة الذهبية ومعايرة الأبعاد'
  },
  {
    id: 'royal_crown',
    labelAr: 'كريستال جناح العروس',
    subtitleAr: 'تاج الألماس واللؤلؤ المتناغم'
  }
];

interface LightingPresetSpec {
  id: LightingPreset;
  labelAr: string;
  swatch: string;
  bgHex: number;
  keyColor: number;
  fillSky: number;
  fillGround: number;
  rimColor: number;
  exposure: number;
}

const LIGHTING_PRESETS_BY_THEME: Record<AppThemeId, LightingPresetSpec[]> = {
  'sage-burgundy': [
    {
      id: 'champagne',
      labelAr: 'رمادي مريمي',
      swatch: '#A5A79B',
      bgHex: 0x590907,
      keyColor: 0xe8d2b5,
      fillSky: 0xa5a79b,
      fillGround: 0x590907,
      rimColor: 0xe8d2b5,
      exposure: 1.18
    },
    {
      id: 'swiss_daylight',
      labelAr: 'كريمي دافئ',
      swatch: '#E8D2B5',
      bgHex: 0x590907,
      keyColor: 0xe8d2b5,
      fillSky: 0xe8d2b5,
      fillGround: 0x590907,
      rimColor: 0xa5a79b,
      exposure: 1.24
    },
    {
      id: 'royal_night',
      labelAr: 'عنابي عميق',
      swatch: '#590907',
      bgHex: 0x590907,
      keyColor: 0xa5a79b,
      fillSky: 0x590907,
      fillGround: 0x590907,
      rimColor: 0xe8d2b5,
      exposure: 1.12
    }
  ],
  'orchid-violet': [
    {
      id: 'champagne',
      labelAr: 'وردي باستيل',
      swatch: '#E7B0DE',
      bgHex: 0x400849,
      keyColor: 0xe7b0de,
      fillSky: 0xff5a0a,
      fillGround: 0x400849,
      rimColor: 0xff5a0a,
      exposure: 1.18
    },
    {
      id: 'swiss_daylight',
      labelAr: 'برتقالي إشاري',
      swatch: '#FF5A0A',
      bgHex: 0x400849,
      keyColor: 0xff5a0a,
      fillSky: 0xe7b0de,
      fillGround: 0x400849,
      rimColor: 0xe7b0de,
      exposure: 1.25
    },
    {
      id: 'royal_night',
      labelAr: 'باذنجاني عميق',
      swatch: '#400849',
      bgHex: 0x400849,
      keyColor: 0xe7b0de,
      fillSky: 0x400849,
      fillGround: 0x400849,
      rimColor: 0xff5a0a,
      exposure: 1.12
    }
  ]
};

// Reusable module-scope math objects to ensure zero GC inside the animation loop
const _tempMatrix = new THREE.Matrix4();
const _tempPos = new THREE.Vector3();
const _tempQuat = new THREE.Quaternion();
const _tempScale = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _targetCameraLook = new THREE.Vector3(0, 1.45, 0);

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
    grad.addColorStop(0.55, 'rgba(4, 9, 20, 0.35)');
    grad.addColorStop(1, 'rgba(4, 9, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPedestalDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 256, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229, 202, 149, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(256, 256, 196, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 72; i++) {
      const angle = (i / 72) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const rInner = isMajor ? 206 : 218;
      const rOuter = 230;
      ctx.strokeStyle = isMajor ? 'rgba(212, 175, 55, 0.85)' : 'rgba(229, 202, 149, 0.35)';
      ctx.lineWidth = isMajor ? 2.2 : 1;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(angle) * rInner, 256 + Math.sin(angle) * rInner);
      ctx.lineTo(256 + Math.cos(angle) * rOuter, 256 + Math.sin(angle) * rOuter);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export default function HeroAestheticScene3D() {
  const { theme } = useTheme();
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [sculptureMode, setSculptureMode] = useState<SculptureMode>('elixir');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('champagne');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);

  const modeRef = useRef<SculptureMode>('elixir');
  const lightingRef = useRef<LightingPreset>('champagne');
  const themeRef = useRef<AppThemeId>(theme);
  const resetTriggerRef = useRef<boolean>(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    modeRef.current = sculptureMode;
  }, [sculptureMode]);

  useEffect(() => {
    lightingRef.current = lightingPreset;
  }, [lightingPreset]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Software-WebGL guard from GPU renderer string
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(380, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080f1e);
    scene.fog = new THREE.FogExp2(0x080f1e, 0.065);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 2.05, 5.8);
    camera.lookAt(_targetCameraLook);

    // 2. OrbitControls with full Mobile Touch Gestures (1-Finger Rotate 360°, 2-Finger Pinch Zoom)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(_targetCameraLook);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 4.1;
    controls.maxDistance = 8.2;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    const markInteracted = () => {
      setHasInteracted(true);
    };
    controls.addEventListener('start', markInteracted);

    // 3. Studio 3-Point Lighting Rig + Interactive Touch/Pointer Light
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x1e1b18, 0.65);
    hemiLight.position.set(0, 8, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe4b5, 2.6);
    keyLight.position.set(3.8, 6.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.SpotLight(0xfbbf24, 3.2, 18, Math.PI / 4, 0.6, 1.5);
    rimLight.position.set(-4.2, 4.5, -3.6);
    rimLight.target.position.set(0, 1.5, 0);
    scene.add(rimLight);
    scene.add(rimLight.target);

    const interactiveLight = new THREE.PointLight(0xfbbf24, 2.4, 9, 1.6);
    interactiveLight.position.set(1.6, 2.4, 2.6);
    scene.add(interactiveLight);

    // 4. PBR Material Library (varied roughness & metalness across adjacent parts)
    const brushedGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      metalness: 0.95,
      roughness: 0.16,
      anisotropy: 0.8,
      anisotropyRotation: Math.PI / 4,
      clearcoat: 0.4,
      clearcoatRoughness: 0.15
    });

    const satinChampagneMat = new THREE.MeshStandardMaterial({
      color: 0xe5ca95,
      metalness: 0.78,
      roughness: 0.42
    });

    const deepNavyObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0b1528,
      metalness: 0.35,
      roughness: 0.48
    });

    const liquidElixirCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05
    });

    const crystalVesselMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef9c3,
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 1.0,
      ior: 1.65,
      thickness: 1.2,
      attenuationColor: new THREE.Color(0xfde68a),
      attenuationDistance: 2.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false
    });

    const diamondNodeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      metalness: 0.15,
      roughness: 0.05,
      clearcoat: 1.0
    });

    // 5. Composite 10-Part 3D Sculpture Group grounded at y = 0
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, 0, 0);
    scene.add(rootGroup);

    // Part 0: Ground Contact Shadow Plane
    const shadowTex = createContactShadowTexture();
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    rootGroup.add(shadowPlane);

    // Part 1: Architectural Lower Pedestal Base (Obsidian Navy)
    const baseCylinderGeo = new THREE.CylinderGeometry(1.48, 1.62, 0.22, 64);
    const baseCylinder = new THREE.Mesh(baseCylinderGeo, deepNavyObsidianMat);
    baseCylinder.position.y = 0.11;
    baseCylinder.receiveShadow = true;
    baseCylinder.castShadow = !isSoftwareGl;
    rootGroup.add(baseCylinder);

    // Part 2: Brushed 24K Gold Beveled Podium Ring
    const podiumGoldGeo = new THREE.CylinderGeometry(1.26, 1.38, 0.12, 64);
    const podiumGold = new THREE.Mesh(podiumGoldGeo, brushedGoldMat);
    podiumGold.position.y = 0.28;
    podiumGold.receiveShadow = true;
    podiumGold.castShadow = !isSoftwareGl;
    rootGroup.add(podiumGold);

    // Part 3: Precision Calibration Dial Decal on Podium Top (with polygonOffset)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const dialTex = createPedestalDialTexture(maxAniso);
    const dialMat = new THREE.MeshBasicMaterial({
      map: dialTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const dialMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), dialMat);
    dialMesh.rotation.x = -Math.PI / 2;
    dialMesh.position.y = 0.345;
    rootGroup.add(dialMesh);

    // Floating Sculpture Assembly Group (Parts 4..10)
    const sculptureAssembly = new THREE.Group();
    sculptureAssembly.position.set(0, 1.56, 0);
    rootGroup.add(sculptureAssembly);

    // Part 4: Sculpted Lathe Fluted Gold Stem & Collar
    const stemPoints = [
      new THREE.Vector2(0.0, -0.95),
      new THREE.Vector2(0.42, -0.95),
      new THREE.Vector2(0.28, -0.78),
      new THREE.Vector2(0.18, -0.58),
      new THREE.Vector2(0.36, -0.44),
      new THREE.Vector2(0.0, -0.44)
    ];
    const stemGeo = new THREE.LatheGeometry(stemPoints, 48);
    stemGeo.computeTangents();
    const stemMesh = new THREE.Mesh(stemGeo, brushedGoldMat);
    stemMesh.castShadow = !isSoftwareGl;
    sculptureAssembly.add(stemMesh);

    // Part 5: Inner Liquid-Gold Bio-Serum Core (Morphs scale by mode)
    const innerCoreGeo = new THREE.OctahedronGeometry(0.42, 3);
    const innerCoreMesh = new THREE.Mesh(innerCoreGeo, liquidElixirCoreMat);
    innerCoreMesh.position.y = 0.06;
    innerCoreMesh.renderOrder = 1;
    sculptureAssembly.add(innerCoreMesh);

    // Part 6: Faceted Royal Crown Gem (Elevated inside/above core)
    const crownGemGeo = new THREE.OctahedronGeometry(0.26, 0);
    const crownGemMesh = new THREE.Mesh(crownGemGeo, diamondNodeMat);
    crownGemMesh.position.y = 0.56;
    crownGemMesh.renderOrder = 2;
    sculptureAssembly.add(crownGemMesh);

    // Part 7: Outer Optical Sapphire-Crystal Ampoule Vessel (LatheGeometry)
    const ampouleProfile = [
      new THREE.Vector2(0.0, -0.44),
      new THREE.Vector2(0.46, -0.38),
      new THREE.Vector2(0.58, -0.05),
      new THREE.Vector2(0.52, 0.32),
      new THREE.Vector2(0.28, 0.66),
      new THREE.Vector2(0.22, 0.84),
      new THREE.Vector2(0.0, 0.86)
    ];
    const ampouleGeo = new THREE.LatheGeometry(ampouleProfile, 56);
    const ampouleMesh = new THREE.Mesh(ampouleGeo, crystalVesselMat);
    ampouleMesh.renderOrder = 3;
    sculptureAssembly.add(ampouleMesh);

    // Part 8: Upper Brushed Gold Precision Applicator Crown Collar
    const topCapGeo = new THREE.CylinderGeometry(0.16, 0.25, 0.22, 40);
    const topCapMesh = new THREE.Mesh(topCapGeo, satinChampagneMat);
    topCapMesh.position.y = 0.92;
    topCapMesh.castShadow = !isSoftwareGl;
    sculptureAssembly.add(topCapMesh);

    // Part 9 & 10: 3 Concentric Golden-Ratio Orbital Gyro Rings with Diamond Sensor Nodes
    const gyroRingsGroup = new THREE.Group();
    sculptureAssembly.add(gyroRingsGroup);

    const ringSpecs = [
      { radius: 0.92, tube: 0.018, mat: brushedGoldMat, nodes: 4 },
      { radius: 1.18, tube: 0.014, mat: satinChampagneMat, nodes: 6 },
      { radius: 1.42, tube: 0.011, mat: brushedGoldMat, nodes: 8 }
    ];

    const gyroRings: THREE.Group[] = [];
    ringSpecs.forEach((spec, idx) => {
      const rGroup = new THREE.Group();
      const torusGeo = new THREE.TorusGeometry(spec.radius, spec.tube, 24, 96);
      const torusMesh = new THREE.Mesh(torusGeo, spec.mat);
      rGroup.add(torusMesh);

      const nodeGeo = new THREE.OctahedronGeometry(0.042, 1);
      for (let n = 0; n < spec.nodes; n++) {
        const theta = (n / spec.nodes) * Math.PI * 2;
        const nodeMesh = new THREE.Mesh(nodeGeo, n % 2 === 0 ? diamondNodeMat : brushedGoldMat);
        nodeMesh.position.set(Math.cos(theta) * spec.radius, Math.sin(theta) * spec.radius, 0);
        rGroup.add(nodeMesh);
      }

      rGroup.rotation.x = idx === 0 ? 0.35 : idx === 1 ? -0.52 : 0.78;
      rGroup.rotation.y = idx * 0.6;
      gyroRingsGroup.add(rGroup);
      gyroRings.push(rGroup);
    });

    // 6. InstancedMesh: 36 Floating Hyaluronic Pearl & 24K Gold Micro-Spheres
    const instanceCount = 36;
    const microSphereGeo = new THREE.SphereGeometry(0.048, 16, 16);
    const microSphereMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.65,
      roughness: 0.18,
      clearcoat: 0.9
    });
    const instancedMicroSpheres = new THREE.InstancedMesh(
      microSphereGeo,
      microSphereMat,
      instanceCount
    );
    instancedMicroSpheres.frustumCulled = false;

    const particleSeeds = Array.from({ length: instanceCount }, (_, i) => {
      const orbitRadius = 1.35 + (i % 5) * 0.24;
      const angle = (i / instanceCount) * Math.PI * 2;
      const baseY = 0.55 + ((i * 17) % 24) * 0.095;
      const speed = 0.28 + (i % 4) * 0.08;
      const scaleFactor = 0.85 + ((i * 7) % 5) * 0.08;
      return { orbitRadius, angle, baseY, speed, scaleFactor };
    });

    particleSeeds.forEach((seed, i) => {
      _tempPos.set(
        Math.cos(seed.angle) * seed.orbitRadius,
        seed.baseY,
        Math.sin(seed.angle) * seed.orbitRadius
      );
      _tempQuat.identity();
      _tempScale.setScalar(seed.scaleFactor);
      _tempMatrix.compose(_tempPos, _tempQuat, _tempScale);
      instancedMicroSpheres.setMatrixAt(i, _tempMatrix);

      if (i % 3 === 0) {
        _tempColor.setHex(0xd4af37);
      } else if (i % 3 === 1) {
        _tempColor.setHex(0xf8f5ee);
      } else {
        _tempColor.setHex(0x7dd3fc);
      }
      instancedMicroSpheres.setColorAt(i, _tempColor);
    });
    instancedMicroSpheres.instanceMatrix.needsUpdate = true;
    if (instancedMicroSpheres.instanceColor) {
      instancedMicroSpheres.instanceColor.needsUpdate = true;
    }
    instancedMicroSpheres.computeBoundingSphere();
    rootGroup.add(instancedMicroSpheres);

    // Pre-warm shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 7. Pointer & Mobile Touch Tracking for Interactive Light & Subtle Parallax Tilt
    let targetPointerX = 0;
    let targetPointerY = 0;
    let currentPointerX = 0;
    let currentPointerY = 0;
    let lastTapTime = 0;

    const updateNormalizedCoords = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetPointerX = ((clientX - rect.left) / rect.width) * 2 - 1;
      targetPointerY = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNormalizedCoords(e.clientX, e.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      markInteracted();
      if (e.touches.length === 1) {
        updateNormalizedCoords(e.touches[0].clientX, e.touches[0].clientY);
        const now = performance.now();
        if (now - lastTapTime < 280) {
          resetTriggerRef.current = true;
        }
        lastTapTime = now;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 1) {
        updateNormalizedCoords(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const nextW = Math.max(280, container.clientWidth);
      const nextH = Math.max(360, container.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // 8. Animation Loop with Software-WebGL fenceSync Pacing & Exponential Damping
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl && gl.flush) gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Smoothly damp pointer/touch coordinates
      currentPointerX = THREE.MathUtils.damp(currentPointerX, targetPointerX, 5.5, dt);
      currentPointerY = THREE.MathUtils.damp(currentPointerY, targetPointerY, 5.5, dt);

      // Handle smooth camera reset when triggered via Double-Tap or Reset Button
      if (resetTriggerRef.current) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, 0, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.05, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, 5.8, 6, dt);
        controls.target.lerp(_targetCameraLook, 0.18);
        if (
          Math.abs(camera.position.x) < 0.03 &&
          Math.abs(camera.position.y - 2.05) < 0.03 &&
          Math.abs(camera.position.z - 5.8) < 0.03
        ) {
          resetTriggerRef.current = false;
        }
      }

      // Apply active lighting preset smoothly (synced to active app theme)
      const themePresets = LIGHTING_PRESETS_BY_THEME[themeRef.current] || LIGHTING_PRESETS_BY_THEME['sage-burgundy'];
      const activePreset =
        themePresets.find((p) => p.id === lightingRef.current) || themePresets[0];
      _tempColor.setHex(activePreset.bgHex);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_tempColor, 0.08);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_tempColor, 0.08);
      }
      _tempColor.setHex(activePreset.keyColor);
      keyLight.color.lerp(_tempColor, 0.08);
      _tempColor.setHex(activePreset.rimColor);
      rimLight.color.lerp(_tempColor, 0.08);
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        activePreset.exposure,
        4,
        dt
      );

      // Move interactive touch/mouse studio light smoothly
      interactiveLight.position.x = THREE.MathUtils.damp(
        interactiveLight.position.x,
        currentPointerX * 2.8,
        6,
        dt
      );
      interactiveLight.position.y = THREE.MathUtils.damp(
        interactiveLight.position.y,
        1.8 + currentPointerY * 1.4,
        6,
        dt
      );

      // Mode-specific damped transformations on the 10-part composite sculpture
      const activeMode = modeRef.current;
      const targetCoreScale = activeMode === 'elixir' ? 1.16 : activeMode === 'biometric' ? 0.86 : 0.96;
      const targetCrownY = activeMode === 'royal_crown' ? 0.68 : 0.48;
      const targetCrownScale = activeMode === 'royal_crown' ? 1.45 : 0.85;
      const targetGyroScale = activeMode === 'biometric' ? 1.16 : 0.94;
      const targetAmpouleScale = activeMode === 'biometric' ? 0.88 : 1.02;

      innerCoreMesh.scale.setScalar(
        THREE.MathUtils.damp(innerCoreMesh.scale.x, targetCoreScale, 5, dt)
      );
      crownGemMesh.position.y = THREE.MathUtils.damp(crownGemMesh.position.y, targetCrownY, 5, dt);
      crownGemMesh.scale.setScalar(
        THREE.MathUtils.damp(crownGemMesh.scale.x, targetCrownScale, 5, dt)
      );
      gyroRingsGroup.scale.setScalar(
        THREE.MathUtils.damp(gyroRingsGroup.scale.x, targetGyroScale, 5, dt)
      );
      ampouleMesh.scale.setScalar(
        THREE.MathUtils.damp(ampouleMesh.scale.x, targetAmpouleScale, 5, dt)
      );

      // Gentle levitation and touch/pointer tilt on the floating sculpture assembly
      sculptureAssembly.position.y = 1.56 + Math.sin(elapsed * 1.6) * 0.05;
      sculptureAssembly.rotation.y += dt * 0.26;
      sculptureAssembly.rotation.x = THREE.MathUtils.damp(
        sculptureAssembly.rotation.x,
        -currentPointerY * 0.18,
        4.5,
        dt
      );
      sculptureAssembly.rotation.z = THREE.MathUtils.damp(
        sculptureAssembly.rotation.z,
        -currentPointerX * 0.14,
        4.5,
        dt
      );

      innerCoreMesh.rotation.y -= dt * 0.65;
      crownGemMesh.rotation.y += dt * 0.95;
      dialMesh.rotation.z = elapsed * 0.08;

      // Gyro rings orbital motion coupled with touch/pointer offset
      gyroRings[0].rotation.z = elapsed * 0.52 + currentPointerX * 0.45;
      gyroRings[0].rotation.x = 0.35 + currentPointerY * 0.3;

      gyroRings[1].rotation.y = -elapsed * 0.44 + currentPointerX * 0.35;
      gyroRings[1].rotation.z = elapsed * 0.28;

      gyroRings[2].rotation.x = 0.78 - elapsed * 0.36 + currentPointerY * 0.25;
      gyroRings[2].rotation.y = elapsed * 0.32;

      // Update floating instanced micro-spheres
      for (let i = 0; i < instanceCount; i++) {
        const seed = particleSeeds[i];
        const a = seed.angle + elapsed * seed.speed;
        const r = seed.orbitRadius + Math.sin(elapsed * 1.2 + i) * 0.06;
        _tempPos.set(
          Math.cos(a) * r + currentPointerX * 0.12,
          seed.baseY + Math.sin(elapsed * 1.5 + i * 0.7) * 0.14,
          Math.sin(a) * r
        );
        _tempQuat.identity();
        _tempScale.setScalar(seed.scaleFactor);
        _tempMatrix.compose(_tempPos, _tempQuat, _tempScale);
        instancedMicroSpheres.setMatrixAt(i, _tempMatrix);
      }
      instancedMicroSpheres.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', markInteracted);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      shadowTex.dispose();
      dialTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const activeModeMeta =
    SCULPTURE_MODES.find((m) => m.id === sculptureMode) || SCULPTURE_MODES[0];
  const activeLightingPresets =
    LIGHTING_PRESETS_BY_THEME[theme] || LIGHTING_PRESETS_BY_THEME['sage-burgundy'];

  return (
    <div className="relative w-full min-h-[430px] sm:min-h-[470px] lg:h-full rounded-2xl overflow-hidden border-2 border-brand-ink bg-brand-ink shadow-2xl select-none flex flex-col justify-between">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
        aria-label="مجسم ثلاثي الأبعاد تفاعلي يدعم اللمس والماوس"
      />

      {/* Top-Right & Top-Left Minimal Spec Header */}
      <div className="relative z-10 pointer-events-none p-4 sm:p-5 flex items-start justify-between gap-3">
        <div className="bg-brand-ink/95 border border-brand-accent rounded-xl px-3.5 py-2 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-on-ink">
            <Sparkles className="w-3.5 h-3.5 text-brand-accent-on-dark" />
            <span>{activeModeMeta.labelAr}</span>
          </div>
          <p className="text-[10px] text-brand-on-ink/80">{activeModeMeta.subtitleAr}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetTriggerRef.current = true;
          }}
          className="pointer-events-auto px-3 py-2 rounded-xl bg-brand-ink/95 border border-brand-accent hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          title="إعادة ضبط زاوية المجسم 360°"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>إعادة الضبط</span>
        </button>
      </div>

      {/* Touch & Mouse Gesture Hint */}
      {!hasInteracted && (
        <div className="relative z-10 pointer-events-none mx-auto my-auto px-3.5 py-1.5 rounded-xl bg-brand-ink/90 border border-brand-accent text-brand-on-ink text-[11px] font-bold flex items-center gap-2 shadow-lg">
          <Compass className="w-3.5 h-3.5 text-brand-accent-on-dark" />
          <span>اسحبي بإصبعكِ أو بالماوس لتدوير المجسم 360° · قربي بإصبعين</span>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="relative z-10 p-3 sm:p-4 mt-auto flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="mb-1.5 px-3 py-1 rounded-lg bg-brand-ink/95 border border-brand-accent text-brand-on-ink text-[10px] font-bold inline-flex items-center gap-1 hover:bg-brand-accent hover:text-brand-on-accent transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>إظهار أدوات التحكم 3D</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>إخفاء التحكم لمشاهدة كاملة</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full bg-brand-ink/95 border border-brand-accent rounded-xl p-2.5 sm:p-3 space-y-2.5 shadow-xl">
            {/* Mode Switcher */}
            <div className="grid grid-cols-3 gap-1.5">
              {SCULPTURE_MODES.map((m) => {
                const isSelected = sculptureMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSculptureMode(m.id)}
                    className={`px-2 py-2 rounded-lg text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer truncate ${
                      isSelected
                        ? 'bg-brand-accent text-brand-on-accent'
                        : 'bg-brand-on-ink/15 text-brand-on-ink border border-brand-on-ink/30 hover:border-brand-accent'
                    }`}
                  >
                    {m.labelAr}
                  </button>
                );
              })}
            </div>

            {/* Studio Lighting Swatches */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-brand-on-ink/20">
              <div className="flex items-center gap-1.5 text-[10px] text-brand-on-ink font-bold">
                <Sun className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                <span>إضاءة الاستوديو:</span>
              </div>
              <div className="flex items-center gap-1.5">
                {activeLightingPresets.map((preset) => {
                  const active = lightingPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setLightingPreset(preset.id)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-brand-accent border-brand-accent text-brand-on-accent'
                          : 'bg-brand-on-ink/15 border-brand-on-ink/30 text-brand-on-ink hover:border-brand-accent'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-sm shrink-0 border border-brand-ink"
                        style={{ backgroundColor: preset.swatch }}
                      />
                      <span>{preset.labelAr}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
