export type OrbParticleLayer = 'shell' | 'core' | 'halo';

export interface OrbParticle3D {
  x: number;
  y: number;
  z: number;
  layer: OrbParticleLayer;
  baseSize: number;
  phase: number;
  /** Radial multiplier relative to core sphere radius */
  radialFactor: number;
}

export interface ProjectedOrbParticle {
  px: number;
  py: number;
  depth: number;
  size: number;
  alpha: number;
  /** 0..1 brightness combining directional upper-left crescent light + Fresnel rim */
  luminance: number;
  layer: OrbParticleLayer;
}

export interface OrbCursorKinematics {
  targetX: number;
  targetY: number;
  speed: number;
  isMoving: boolean;
  /** Extra rotational velocity boost from pointer motion */
  spinBoost: number;
}

/** Deterministic PRNG (Mulberry32) so particle layout is pure and testable */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a Motion.dev-inspired 3D stippled sphere composed of:
 * 1. A Fibonacci spherical shell with organic micro-jitter
 * 2. A glowing dense inner core cluster
 * 3. A drifting outer stardust halo
 */
export function generatePinkOrbParticles(params?: {
  shellCount?: number;
  coreCount?: number;
  haloCount?: number;
  seed?: number;
}): OrbParticle3D[] {
  const shellCount = params?.shellCount ?? 220;
  const coreCount = params?.coreCount ?? 46;
  const haloCount = params?.haloCount ?? 36;
  const rand = mulberry32(params?.seed ?? 202605);
  const particles: OrbParticle3D[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  // 1. Spherical shell via Fibonacci lattice
  for (let i = 0; i < shellCount; i++) {
    const t = (i + 0.5) / shellCount;
    const y = 1 - 2 * t;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.14;

    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;
    particles.push({
      x,
      y,
      z,
      layer: 'shell',
      baseSize: 0.72 + rand() * 0.68,
      phase: rand() * Math.PI * 2,
      radialFactor: 0.94 + rand() * 0.12,
    });
  }

  // 2. Dense luminous core cluster (gives the swirling heart inside the sphere)
  for (let i = 0; i < coreCount; i++) {
    const u = rand();
    const v = rand();
    const theta = u * 2 * Math.PI;
    const phi = Math.acos(2 * v - 1);
    const x = Math.sin(phi) * Math.cos(theta);
    const y = Math.cos(phi);
    const z = Math.sin(phi) * Math.sin(theta);
    particles.push({
      x,
      y,
      z,
      layer: 'core',
      baseSize: 0.65 + rand() * 0.75,
      phase: rand() * Math.PI * 2,
      radialFactor: 0.22 + rand() * 0.44,
    });
  }

  // 3. Soft drifting outer dust halo
  for (let i = 0; i < haloCount; i++) {
    const u = rand();
    const v = rand();
    const theta = u * 2 * Math.PI;
    const phi = Math.acos(2 * v - 1);
    const x = Math.sin(phi) * Math.cos(theta);
    const y = Math.cos(phi);
    const z = Math.sin(phi) * Math.sin(theta);
    particles.push({
      x,
      y,
      z,
      layer: 'halo',
      baseSize: 0.55 + rand() * 0.55,
      phase: rand() * Math.PI * 2,
      radialFactor: 1.12 + rand() * 0.34,
    });
  }

  return particles;
}

// Key directional light positioned at upper-left-front to produce the
// signature Motion.dev crescent highlight along the sphere rim.
const LIGHT_X = -0.66;
const LIGHT_Y = -0.58;
const LIGHT_Z = 0.48;

/**
 * Rotates a 3D particle and projects it onto a 2D canvas centered at (centerX, centerY),
 * computing perspective size, depth alpha, and crescent rim-light luminance.
 */
export function projectOrbParticle(params: {
  particle: OrbParticle3D;
  rotY: number;
  rotX: number;
  centerX: number;
  centerY: number;
  radius: number;
  pulseExpand?: number;
  hoverIntensity?: number;
  timeSec?: number;
}): ProjectedOrbParticle {
  const {
    particle,
    rotY,
    rotX,
    centerX,
    centerY,
    radius,
    pulseExpand = 0,
    hoverIntensity = 0,
    timeSec = 0,
  } = params;

  // Halo orbits slightly slower; core swirls faster
  const speedMul =
    particle.layer === 'core' ? 1.45 : particle.layer === 'halo' ? 0.55 : 1.0;
  const ry = rotY * speedMul;
  const rx = rotX * speedMul;

  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);

  // Rotate around Y then X
  const x1 = particle.x * cosY + particle.z * sinY;
  const z1 = -particle.x * sinY + particle.z * cosY;
  const y2 = particle.y * cosX - z1 * sinX;
  const z2 = particle.y * sinX + z1 * cosX;

  // Organic breathing + click-pulse scatter expansion
  const wave = Math.sin(timeSec * 2.4 + particle.phase) * 0.035;
  const burstMultiplier =
    particle.layer === 'halo'
      ? 1 + pulseExpand * 0.52
      : particle.layer === 'shell'
        ? 1 + pulseExpand * 0.34
        : 1 - pulseExpand * 0.14;

  const effectiveRadius = radius * (particle.radialFactor + wave) * burstMultiplier;

  // Subtle perspective projection
  const cameraDist = 4.2;
  const perspective = cameraDist / (cameraDist - z2 * 0.9);
  const px = centerX + x1 * effectiveRadius * perspective;
  const py = centerY + y2 * effectiveRadius * perspective;

  // Directional crescent light + Fresnel edge glow
  const dotLight = Math.max(0, x1 * LIGHT_X + y2 * LIGHT_Y + z2 * LIGHT_Z);
  const fresnel = Math.pow(Math.max(0, 1 - Math.abs(z2)), 1.75);

  let luminance = Math.min(
    1,
    dotLight * 0.78 + fresnel * (0.34 + dotLight * 0.32) + hoverIntensity * 0.14 + pulseExpand * 0.25,
  );
  if (particle.layer === 'core') {
    luminance = Math.min(1, 0.52 + luminance * 0.48);
  } else if (particle.layer === 'halo') {
    luminance = Math.min(1, 0.32 + dotLight * 0.55 + pulseExpand * 0.2);
  }

  // Back hemisphere softly attenuates to create translucent 3D depth
  const depthFactor = (z2 + 1) * 0.5; // 0 (back) -> 1 (front)
  let alpha =
    particle.layer === 'halo'
      ? (0.14 + depthFactor * 0.38) * (0.75 + luminance * 0.45)
      : particle.layer === 'core'
        ? 0.28 + depthFactor * 0.55
        : 0.12 + depthFactor * 0.52 + luminance * 0.42;

  alpha = Math.max(0.06, Math.min(1, alpha));

  const sizeBoost = 1 + luminance * 0.45 + hoverIntensity * 0.12 + pulseExpand * 0.25;
  const size = Math.max(0.45, particle.baseSize * perspective * sizeBoost);

  return {
    px: Number(px.toFixed(2)),
    py: Number(py.toFixed(2)),
    depth: Number(z2.toFixed(4)),
    size: Number(size.toFixed(2)),
    alpha: Number(alpha.toFixed(3)),
    luminance: Number(luminance.toFixed(3)),
    layer: particle.layer,
  };
}

/**
 * Maps luminance (0..1) to a vibrant Motion.dev-inspired luminous pink palette:
 * Deep berry-rose shadows -> electric hot pink midtones -> hot sakura-white rim highlights.
 */
export function getPinkParticleColor(luminance: number, alpha: number): string {
  const l = Math.max(0, Math.min(1, luminance));
  const a = Math.max(0, Math.min(1, alpha));

  if (l > 0.78) {
    // Hot sakura-white crescent specular highlight
    return `rgba(255, 232, 245, ${a.toFixed(3)})`;
  }
  if (l > 0.52) {
    // Bright luminous pastel-pink rim
    return `rgba(255, 140, 206, ${a.toFixed(3)})`;
  }
  if (l > 0.28) {
    // Vivid electric magenta-pink midtone
    return `rgba(244, 72, 160, ${a.toFixed(3)})`;
  }
  // Deep translucent rose-berry back hemisphere
  return `rgba(176, 30, 102, ${a.toFixed(3)})`;
}

/**
 * Pure cursor-following kinematics for the compact pink Motion orb.
 * Keeps the orb neatly tucked just beside the cursor and safely clamped inside the viewport.
 */
export function computeOrbKinematics(params: {
  pointerX: number;
  pointerY: number;
  prevX: number;
  prevY: number;
  viewportWidth: number;
  viewportHeight: number;
  orbBoxSize?: number;
}): OrbCursorKinematics {
  const {
    pointerX,
    pointerY,
    prevX,
    prevY,
    viewportWidth,
    viewportHeight,
    orbBoxSize = 84,
  } = params;

  const dx = pointerX - prevX;
  const dy = pointerY - prevY;
  const speed = Math.hypot(dx, dy);
  const isMoving = speed > 1.0;

  // Compact offset so the orb gracefully trails right next to the pointer
  const nearRight = pointerX > viewportWidth - orbBoxSize - 24;
  const nearBottom = pointerY > viewportHeight - orbBoxSize - 24;
  const offsetX = nearRight ? -(orbBoxSize - 10) : 14;
  const offsetY = nearBottom ? -(orbBoxSize - 10) : 14;

  const targetX = Math.max(8, Math.min(viewportWidth - orbBoxSize - 8, pointerX + offsetX));
  const targetY = Math.max(8, Math.min(viewportHeight - orbBoxSize - 8, pointerY + offsetY));
  const spinBoost = Math.min(2.6, speed * 0.045);

  return {
    targetX: Number(targetX.toFixed(1)),
    targetY: Number(targetY.toFixed(1)),
    speed: Number(speed.toFixed(2)),
    isMoving,
    spinBoost: Number(spinBoost.toFixed(3)),
  };
}
