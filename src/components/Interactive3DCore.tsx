import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Expand, RotateCcw } from 'lucide-react';
import type { SkillNode } from '../types/careerverse.ts';
import {
  computeStagePose,
  resolveCanvasPerformance,
} from '../utils/spatial-3d-math.ts';

export interface Interactive3DCoreProps {
  skills: SkillNode[];
  placementScore: number;
  /** Scroll progress in [0, 1] when driven by GSAP ScrollTrigger */
  scrollProgressRef?: React.MutableRefObject<number>;
  /** Optional external exploded view override [0, 1] */
  explodeOverride?: number | null;
  /** Compact embedded hero mode vs full-viewport showcase mode */
  mode?: 'embedded' | 'showcase';
  /** Show collapsible bottom control dock */
  showControls?: boolean;
  className?: string;
}

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function createBrushedMetalBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 112 + Math.floor((Math.sin(y * 0.7) * 0.5 + 0.5) * 32);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(0.75, 'rgba(124, 227, 255, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Plain SVG architectural fallback when WebGL is unavailable */
const WebGLFallbackSVG: React.FC<{ placementScore: number; exploded: boolean }> = ({
  placementScore,
  exploded,
}) => (
  <div
    className="flex h-full w-full flex-col items-center justify-center p-6 text-center"
    aria-label="CareerVerse 3D Knowledge Core schematic fallback"
  >
    <svg
      viewBox="0 0 320 260"
      className="h-52 w-64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <ellipse cx="160" cy="222" rx="92" ry="14" fill="rgba(124,227,255,0.12)" />
      <g transform={exploded ? 'translate(0,-18)' : 'translate(0,0)'}>
        <ellipse
          cx="160"
          cy="118"
          rx="84"
          ry="34"
          stroke="#7CE3FF"
          strokeWidth="2"
          strokeOpacity="0.85"
        />
        <ellipse
          cx="160"
          cy="118"
          rx="66"
          ry="66"
          stroke="#3E4656"
          strokeWidth="6"
        />
      </g>
      <circle
        cx="160"
        cy="118"
        r="34"
        fill="#171B24"
        stroke="#7CE3FF"
        strokeWidth="2.5"
      />
      <text
        x="160"
        y="123"
        textAnchor="middle"
        fill="#F4F4F5"
        fontSize="16"
        fontWeight="600"
        fontFamily="JetBrains Mono, monospace"
      >
        {placementScore.toFixed(0)}
      </text>
      <g transform={exploded ? 'translate(0,18)' : 'translate(0,0)'}>
        <circle cx="76" cy="118" r="6" fill="#7CE3FF" />
        <circle cx="244" cy="118" r="6" fill="#7CE3FF" />
        <circle cx="160" cy="48" r="5" fill="#F4F4F5" />
      </g>
    </svg>
    <p className="mt-2 font-mono text-xs text-[#8B8F9A]">
      2D Hardware Schematic Fallback · WebGL Unavailable
    </p>
  </div>
);

export const Interactive3DCore: React.FC<Interactive3DCoreProps> = ({
  skills,
  placementScore,
  scrollProgressRef,
  explodeOverride = null,
  mode = 'embedded',
  showControls = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [webglAvailable, setWebglAvailable] = useState(true);
  const [explodeSlider, setExplodeSlider] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<'three-quarter' | 'side' | 'exploded' | 'rear'>(
    'three-quarter',
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showLabels, setShowLabels] = useState(false);

  const stateRef = useRef({
    explodeSlider: 0,
    explodeOverride,
    cameraPreset: 'three-quarter' as 'three-quarter' | 'side' | 'exploded' | 'rear',
    pointerX: 0,
    pointerY: 0,
    dragYawOffset: 0,
    dragPitchOffset: 0,
    isDragging: false,
    lastClientX: 0,
    lastClientY: 0,
    skills,
    mode,
  });

  useEffect(() => {
    stateRef.current.explodeSlider = explodeSlider;
    stateRef.current.explodeOverride = explodeOverride;
    stateRef.current.cameraPreset = cameraPreset;
    stateRef.current.skills = skills;
    stateRef.current.mode = mode;
    const effectiveExplode =
      explodeOverride !== null ? explodeOverride : explodeSlider;
    setShowLabels(effectiveExplode >= 0.42);
  }, [explodeSlider, explodeOverride, cameraPreset, skills, mode]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglAvailable(false);
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initRect = mount.getBoundingClientRect();
    const initWidth = Math.max(280, Math.floor(initRect.width || 560));
    const initHeight = Math.max(240, Math.floor(initRect.height || 360));
    const perf = resolveCanvasPerformance(window.innerWidth, window.devicePixelRatio, isSoftwareGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglAvailable(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(perf.dpr);
    renderer.setSize(initWidth, initHeight, false);
    renderer.shadowMap.enabled = perf.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglAvailable(false);
    };
    const handleContextRestored = () => {
      setWebglAvailable(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();

    // Procedural Studio IBL (RoomEnvironment) on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, initWidth / initHeight, 0.1, 100);
    camera.position.set(0, 0.2, stateRef.current.mode === 'embedded' ? 7.1 : 6.4);
    camera.lookAt(0, 0.1, 0);

    // 3-Point Studio Lighting: Soft warm key, cool hemisphere fill, #7CE3FF accent rim light
    const hemiLight = new THREE.HemisphereLight(0xb5d6ff, 0x10131a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.1);
    keyLight.position.set(4.5, 5.5, 4.5);
    keyLight.castShadow = perf.enableShadows;
    if (perf.enableShadows) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      const d = 3.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    // Crisp #7CE3FF accent rim light from behind-left
    const rimLight = new THREE.DirectionalLight(0x7ce3ff, 2.2);
    rimLight.position.set(-4.5, 2.8, -4.2);
    scene.add(rimLight);

    // Subtle under-fill to define matte graphite bevels
    const fillLight = new THREE.DirectionalLight(0x6da8c9, 0.65);
    fillLight.position.set(2.5, -3.5, 2.2);
    scene.add(fillLight);

    // Procedural bump & contact shadow textures
    const bumpTex = createBrushedMetalBumpTexture();
    const shadowTex = createContactShadowTexture();

    // Shared PBR materials (varied roughness >= 0.25 across adjacent parts)
    const matteGraphiteMat = new THREE.MeshStandardMaterial({
      color: 0x1b1f29,
      roughness: 0.72,
      metalness: 0.24,
      bumpMap: bumpTex,
      bumpScale: 0.008,
    });

    const brushedTitaniumMat = new THREE.MeshStandardMaterial({
      color: 0x3a4254,
      roughness: 0.26,
      metalness: 0.9,
      bumpMap: bumpTex,
      bumpScale: 0.012,
    });

    const darkCarbonMat = new THREE.MeshStandardMaterial({
      color: 0x11141b,
      roughness: 0.85,
      metalness: 0.15,
    });

    const cyanAccentMat = new THREE.MeshStandardMaterial({
      color: 0x7ce3ff,
      emissive: 0x3ec8f2,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.65,
    });

    const coreFacetMat = new THREE.MeshPhysicalMaterial({
      color: 0x202838,
      emissive: 0x103c52,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.82,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });

    // Root assembly & 3 explodable sub-assemblies
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const coreAssembly = new THREE.Group();
    const gimbalAssembly = new THREE.Group();
    const topCapAssembly = new THREE.Group();
    const bottomCapAssembly = new THREE.Group();
    const satelliteRingAssembly = new THREE.Group();

    rootGroup.add(
      coreAssembly,
      gimbalAssembly,
      topCapAssembly,
      bottomCapAssembly,
      satelliteRingAssembly,
    );

    const geometries: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    // 1. Central Neural Core (faceted icosahedron + inner waveguide collar)
    const coreMesh = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.62, 1)), coreFacetMat);
    coreMesh.castShadow = perf.enableShadows;
    coreAssembly.add(coreMesh);

    const coreHalo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.74, 0.032, 16, 48)),
      cyanAccentMat,
    );
    coreHalo.rotation.x = Math.PI / 2;
    coreAssembly.add(coreHalo);

    // 2. Machined Upper & Lower Acoustic/Processor Crowns (Lathe-like stacked cylinders + bevel rims)
    const crownBaseGeo = trackGeo(new THREE.CylinderGeometry(0.72, 0.92, 0.24, 32));
    const crownRimGeo = trackGeo(new THREE.TorusGeometry(0.84, 0.04, 14, 48));

    const topCrown = new THREE.Mesh(crownBaseGeo, matteGraphiteMat);
    topCrown.position.y = 0.64;
    topCrown.castShadow = perf.enableShadows;
    const topTrim = new THREE.Mesh(crownRimGeo, brushedTitaniumMat);
    topTrim.rotation.x = Math.PI / 2;
    topTrim.position.y = 0.54;
    const topAccent = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.56, 0.022, 12, 36)),
      cyanAccentMat,
    );
    topAccent.rotation.x = Math.PI / 2;
    topAccent.position.y = 0.77;
    topCapAssembly.add(topCrown, topTrim, topAccent);

    const bottomCrown = new THREE.Mesh(crownBaseGeo, matteGraphiteMat);
    bottomCrown.rotation.x = Math.PI;
    bottomCrown.position.y = -0.64;
    bottomCrown.castShadow = perf.enableShadows;
    const bottomTrim = new THREE.Mesh(crownRimGeo, brushedTitaniumMat);
    bottomTrim.rotation.x = Math.PI / 2;
    bottomTrim.position.y = -0.54;
    const bottomCapCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 0.14, 24)),
      darkCarbonMat,
    );
    bottomCapCore.position.y = -0.78;
    bottomCapAssembly.add(bottomCrown, bottomTrim, bottomCapCore);

    // 3. Outer Dual-Axis Matte Graphite & Brushed Titanium Gimbal
    const outerGimbalRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.22, 0.095, 18, 64)),
      matteGraphiteMat,
    );
    outerGimbalRing.rotation.x = Math.PI * 0.36;
    outerGimbalRing.castShadow = perf.enableShadows;
    gimbalAssembly.add(outerGimbalRing);

    const innerTitaniumRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.06, 0.045, 14, 56)),
      brushedTitaniumMat,
    );
    innerTitaniumRing.rotation.y = Math.PI * 0.25;
    innerTitaniumRing.rotation.x = -Math.PI * 0.28;
    gimbalAssembly.add(innerTitaniumRing);

    const cyanTrackRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.33, 0.018, 12, 64)),
      cyanAccentMat,
    );
    cyanTrackRing.rotation.x = Math.PI * 0.36;
    gimbalAssembly.add(cyanTrackRing);

    // Precision side bridge pins (left & right chassis anchors)
    const pinGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 16));
    const leftPin = new THREE.Mesh(pinGeo, brushedTitaniumMat);
    leftPin.rotation.z = Math.PI / 2;
    leftPin.position.set(-1.14, 0, 0);
    const rightPin = new THREE.Mesh(pinGeo, brushedTitaniumMat);
    rightPin.rotation.z = Math.PI / 2;
    rightPin.position.set(1.14, 0, 0);
    gimbalAssembly.add(leftPin, rightPin);

    // 4. 6 Live PKG Skill Satellites mounted on the Agent Array
    const satBodyGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    const satCollarGeo = trackGeo(new THREE.TorusGeometry(0.15, 0.016, 10, 24));
    const satCount = Math.max(6, Math.min(8, stateRef.current.skills.length || 6));
    const satellites: { group: THREE.Group; baseAngle: number; mastery: number }[] = [];

    for (let i = 0; i < satCount; i++) {
      const skill = stateRef.current.skills[i];
      const mastery = skill ? skill.masteryScore : 70;
      const angle = (i / satCount) * Math.PI * 2;
      const satGroup = new THREE.Group();
      const body = new THREE.Mesh(
        satBodyGeo,
        mastery >= 70 ? cyanAccentMat : brushedTitaniumMat,
      );
      const collar = new THREE.Mesh(satCollarGeo, matteGraphiteMat);
      collar.rotation.x = Math.PI / 2;
      satGroup.add(body, collar);
      const scaleFactor = 0.8 + (mastery / 100) * 0.45;
      satGroup.scale.setScalar(scaleFactor);
      satelliteRingAssembly.add(satGroup);
      satellites.push({ group: satGroup, baseAngle: angle, mastery });
    }

    // 5. Soft Ground Contact Shadow Disc
    const contactShadow = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(1.75, 40)),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -1.68;
    scene.add(contactShadow);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth damped animation state (zero per-frame GC allocations)
    const startMs = performance.now();
    let prevMs = startMs;
    let currentRotY = -0.58;
    let currentRotX = 0.14;
    let currentExplode = 0;
    let currentOffsetX = 0;
    let currentOffsetY = 0;
    let currentScale = 1.12;
    let ambientSpin = 0;
    let frameId = 0;
    let disposed = false;

    const applySceneFrame = (delta: number, elapsed: number) => {
      const st = stateRef.current;
      const isShowcase = st.mode === 'showcase';
      const isMobile = window.innerWidth < 768;

      let targetRotY = -0.58;
      let targetRotX = 0.14;
      let targetExplode =
        st.explodeOverride !== null ? st.explodeOverride : st.explodeSlider;
      let targetOffsetX = st.mode === 'embedded' && targetExplode > 0.4 ? -0.35 : 0;
      let targetOffsetY = st.mode === 'embedded' ? 0.26 : 0;
      let targetScale = isMobile ? 0.9 : 1.08;

      if (isShowcase) {
        const scrollP = scrollProgressRef ? scrollProgressRef.current : 0;
        const pose = computeStagePose(scrollP, {
          isMobile,
          reducedMotion,
          explodeOverride: st.explodeOverride,
        });
        targetRotY = pose.rotY;
        targetRotX = pose.rotX;
        targetExplode = pose.explodeFactor;
        targetScale = pose.scale;
        targetOffsetX = pose.offsetX;
        targetOffsetY = pose.offsetY;
      } else {
        if (st.cameraPreset === 'side') {
          targetRotY = Math.PI * 0.48;
          targetRotX = 0.06;
        } else if (st.cameraPreset === 'exploded') {
          targetRotY = Math.PI * 0.2;
          targetRotX = 0.24;
          targetExplode = Math.max(targetExplode, 1);
          targetOffsetX = -0.45;
          targetScale = isMobile ? 0.82 : 0.96;
        } else if (st.cameraPreset === 'rear') {
          targetRotY = Math.PI * 0.95;
          targetRotX = 0.1;
        }
      }

      if (!reducedMotion) {
        ambientSpin += delta * 0.22;
      }

      const pointerYaw = reducedMotion ? 0 : st.pointerX * 0.28 + st.dragYawOffset;
      const pointerPitch = reducedMotion ? 0 : st.pointerY * 0.18 + st.dragPitchOffset;

      const dampFactor = reducedMotion ? 100 : 6.5;
      currentRotY = THREE.MathUtils.damp(
        currentRotY,
        targetRotY + pointerYaw + (isShowcase ? 0 : ambientSpin),
        dampFactor,
        delta,
      );
      currentRotX = THREE.MathUtils.damp(currentRotX, targetRotX + pointerPitch, dampFactor, delta);
      currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, dampFactor, delta);
      currentOffsetX = THREE.MathUtils.damp(currentOffsetX, targetOffsetX, dampFactor, delta);
      currentOffsetY = THREE.MathUtils.damp(currentOffsetY, targetOffsetY, dampFactor, delta);
      currentScale = THREE.MathUtils.damp(currentScale, targetScale, dampFactor, delta);

      const floatY = reducedMotion ? 0 : Math.sin(elapsed * 1.45) * 0.08;

      rootGroup.position.set(currentOffsetX, currentOffsetY + floatY, 0);
      rootGroup.rotation.set(currentRotX, currentRotY, 0);
      rootGroup.scale.setScalar(currentScale);

      // Clear exploded-view separation (Fix Prompt #8: parts cleanly separated)
      topCapAssembly.position.y = currentExplode * 0.72;
      bottomCapAssembly.position.y = -currentExplode * 0.72;
      gimbalAssembly.rotation.z = currentExplode * 0.42;
      gimbalAssembly.scale.setScalar(1 + currentExplode * 0.24);
      coreMesh.rotation.y = reducedMotion ? 0.3 : elapsed * 0.45;
      coreHalo.rotation.z = reducedMotion ? 0 : -elapsed * 0.35;

      // Orbiting PKG satellites spread cleanly outward when exploded
      const orbitRadius = 1.56 + currentExplode * 0.62;
      for (let i = 0; i < satellites.length; i++) {
        const sat = satellites[i];
        const theta = sat.baseAngle + (reducedMotion ? 0 : elapsed * 0.28);
        sat.group.position.set(
          Math.cos(theta) * orbitRadius,
          Math.sin(theta * 2) * (0.22 + currentExplode * 0.3),
          Math.sin(theta) * orbitRadius,
        );
        sat.group.rotation.y = -theta;
      }

      contactShadow.position.x = currentOffsetX;
      contactShadow.scale.setScalar(1 - floatY * 0.35 + currentExplode * 0.14);

      renderer.render(scene, camera);
    };

    // Software WebGL fence-synced pacing (prevents SwiftShader starvation)
    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const delta = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      const elapsed = (nowMs - startMs) / 1000;
      applySceneFrame(delta, elapsed);

      if (reducedMotion) {
        // Still object when reduced motion is enabled; only re-render on interaction/resize
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    // On-demand render helper for reduced-motion mode
    const renderStaticFrame = () => {
      if (!disposed) {
        applySceneFrame(0.016, 0);
      }
    };

    // Initial render
    tick();

    // Pointer lean + drag-to-orbit on container
    const targetEl = containerRef.current || mount;
    const onPointerMove = (e: PointerEvent) => {
      const rect = targetEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      stateRef.current.pointerX = Math.max(-1, Math.min(1, nx));
      stateRef.current.pointerY = Math.max(-1, Math.min(1, ny));

      if (stateRef.current.isDragging) {
        const dx = e.clientX - stateRef.current.lastClientX;
        const dy = e.clientY - stateRef.current.lastClientY;
        stateRef.current.dragYawOffset += dx * 0.008;
        stateRef.current.dragPitchOffset = Math.max(
          -0.65,
          Math.min(0.65, stateRef.current.dragPitchOffset + dy * 0.006),
        );
        stateRef.current.lastClientX = e.clientX;
        stateRef.current.lastClientY = e.clientY;
        if (reducedMotion) renderStaticFrame();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.isDragging = true;
      stateRef.current.lastClientX = e.clientX;
      stateRef.current.lastClientY = e.clientY;
    };

    const onPointerUp = () => {
      stateRef.current.isDragging = false;
    };

    const onPointerLeave = () => {
      stateRef.current.isDragging = false;
      stateRef.current.pointerX = 0;
      stateRef.current.pointerY = 0;
    };

    mount.addEventListener('pointermove', onPointerMove);
    mount.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    mount.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for clean container resizing (zero layout shift)
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        const nextPerf = resolveCanvasPerformance(
          window.innerWidth,
          window.devicePixelRatio,
          isSoftwareGl,
        );
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(nextPerf.dpr);
        renderer.setSize(w, h, false);
        if (reducedMotion) renderStaticFrame();
      }
    });
    resizeObserver.observe(mount);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      mount.removeEventListener('pointermove', onPointerMove);
      mount.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      mount.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      geometries.forEach((g) => g.dispose());
      matteGraphiteMat.dispose();
      brushedTitaniumMat.dispose();
      darkCarbonMat.dispose();
      cyanAccentMat.dispose();
      coreFacetMat.dispose();
      bumpTex.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  const handleSetPreset = (preset: 'three-quarter' | 'side' | 'exploded' | 'rear') => {
    setCameraPreset(preset);
    if (preset === 'exploded') {
      setExplodeSlider(1);
    } else if (explodeSlider > 0.2) {
      setExplodeSlider(0);
    }
  };

  const handleResetView = () => {
    stateRef.current.dragYawOffset = 0;
    stateRef.current.dragPitchOffset = 0;
    setCameraPreset('three-quarter');
    setExplodeSlider(0);
  };

  const effectiveExplode =
    explodeOverride !== null ? explodeOverride : explodeSlider;

  return (
    <div
      ref={containerRef}
      data-testid="interactive-3d-core"
      data-explode={effectiveExplode.toFixed(2)}
      className={`cv-canvas-shell rounded-2xl ${className}`}
    >
      {/* Dedicated isolated WebGL mount ref container */}
      {webglAvailable ? (
        <div
          ref={canvasMountRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D Knowledge Core — drag to rotate"
        />
      ) : (
        <WebGLFallbackSVG
          placementScore={placementScore}
          exploded={effectiveExplode > 0.4}
        />
      )}

      {/* Subtle top-left architectural readout (no pills, zero obstruction) */}
      {mode === 'embedded' && (
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-0.5">
          <span className="font-mono text-[11px] font-medium text-[#7CE3FF]">
            Knowledge Graph · {skills.length} Skills
          </span>
          <span className="text-xs text-[#8B8F9A]">
            Drag to inspect · Readiness {placementScore.toFixed(1)}/100
          </span>
        </div>
      )}

      {/* Aligned Exploded-View Layer Callouts (bounded cleanly above bottom control dock) */}
      {showLabels && (
        <div
          aria-label="Exploded architecture labels"
          className="pointer-events-none absolute right-4 top-6 bottom-24 hidden flex-col justify-between sm:flex"
        >
          <div className="flex items-center gap-2 text-right">
            <span className="h-px w-8 bg-[#7CE3FF]/60" />
            <div>
              <p className="font-mono text-[11px] font-semibold text-[#7CE3FF]">
                01. Knowledge Core
              </p>
              <p className="text-[11px] text-[#8B8F9A]">
                Personal Knowledge Graph state
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-right">
            <span className="h-px w-8 bg-[#7CE3FF]/60" />
            <div>
              <p className="font-mono text-[11px] font-semibold text-[#7CE3FF]">
                02. Skill Ring
              </p>
              <p className="text-[11px] text-[#8B8F9A]">
                SM-2 &amp; coding mastery metrics
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-right">
            <span className="h-px w-8 bg-[#7CE3FF]/60" />
            <div>
              <p className="font-mono text-[11px] font-semibold text-[#7CE3FF]">
                03. Specialist Agents
              </p>
              <p className="text-[11px] text-[#8B8F9A]">
                10 routed domain advisors
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock (no backdrop-filter over WebGL) */}
      {showControls && (
        <div className="absolute bottom-3 left-1/2 z-10 w-[min(92%,560px)] -translate-x-1/2">
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((prev) => !prev)}
              aria-expanded={!dockCollapsed}
              className="cv-dock-3d mb-1.5 inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-medium text-[#8B8F9A] transition-colors hover:text-[#F4F4F5]"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3 w-3 text-[#7CE3FF]" />
                  Show Controls
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3 text-[#7CE3FF]" />
                  Hide Controls
                </>
              )}
            </button>
          </div>

          {!dockCollapsed && (
            <div className="cv-dock-3d flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-1">
                {(
                  [
                    ['three-quarter', '3/4'],
                    ['side', 'Profile'],
                    ['exploded', 'Explode'],
                    ['rear', 'Rear'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSetPreset(id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      cameraPreset === id
                        ? 'bg-[#7CE3FF] text-[#0B0C10]'
                        : 'text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="flex flex-1 min-w-[120px] items-center gap-2 text-[11px] text-[#8B8F9A]">
                <Expand className="h-3.5 w-3.5 shrink-0 text-[#7CE3FF]" />
                <span className="whitespace-nowrap">Layers</span>
                <input
                  type="range"
                  aria-label="Exploded view separation"
                  min={0}
                  max={1}
                  step={0.05}
                  value={explodeSlider}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setExplodeSlider(next);
                    if (next > 0.5) setCameraPreset('exploded');
                  }}
                  className="w-full cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset 3D camera"
                className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] font-medium text-[#8B8F9A] transition-colors hover:border-[#7CE3FF]/40 hover:text-[#F4F4F5] whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Interactive3DCore;
