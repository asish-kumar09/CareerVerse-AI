export interface SpatialStagePose {
  /** Base Y rotation in radians */
  rotY: number;
  /** Base X pitch in radians */
  rotX: number;
  /** Normalized exploded-view separation factor in [0, 1] */
  explodeFactor: number;
  /** Object uniform scale multiplier (30% larger hero framing, clamped for phones) */
  scale: number;
  /** Horizontal offset so text never crosses over the 3D object on desktop */
  offsetX: number;
  /** Vertical offset so object sits cleanly above text on mobile */
  offsetY: number;
  /** Active story stage label */
  stageName: 'hero' | 'signal' | 'exploded' | 'comfort' | 'specs';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Pure deterministic choreography for the 5-stage 3D scroll & stage experience:
 * - 0%: Hero, 3/4 turn, 1.3x presence (clamped on phones)
 * - 25%: Side profile focusing on acoustic/signal telemetry
 * - 50%: Clear exploded view separating Core, Skill Gimbal, and Agent Array
 * - 75%: Rejoined parts showing rear architecture & ergonomic balance
 * - 100%: Centered studio lock for specs & CTA
 */
export function computeStagePose(
  progressRaw: number,
  options: {
    isMobile: boolean;
    reducedMotion: boolean;
    explodeOverride?: number | null;
  },
): SpatialStagePose {
  const { isMobile, reducedMotion, explodeOverride } = options;
  const p = clamp(progressRaw, 0, 1);

  // Respect prefers-reduced-motion: still 3/4 studio pose, optional manual explode only
  if (reducedMotion) {
    return {
      rotY: -0.58,
      rotX: 0.14,
      explodeFactor: explodeOverride != null ? clamp(explodeOverride, 0, 1) : 0,
      scale: isMobile ? 0.98 : 1.3,
      offsetX: isMobile ? 0 : 0.65,
      offsetY: isMobile ? 0.35 : 0,
      stageName: 'hero',
    };
  }

  let rotY = -0.58;
  let rotX = 0.14;
  let explodeFactor = 0;
  let scale = isMobile ? 0.98 : 1.3;
  let offsetX = isMobile ? 0 : 0.85;
  let offsetY = isMobile ? 0.42 : 0;
  let stageName: SpatialStagePose['stageName'] = 'hero';

  if (p < 0.25) {
    const t = p / 0.25;
    rotY = lerp(-0.58, Math.PI * 0.48, t);
    rotX = lerp(0.14, 0.04, t);
    explodeFactor = 0;
    scale = lerp(isMobile ? 0.98 : 1.3, isMobile ? 0.94 : 1.24, t);
    offsetX = isMobile ? 0 : lerp(0.85, -0.85, t);
    stageName = t < 0.55 ? 'hero' : 'signal';
  } else if (p < 0.5) {
    const t = (p - 0.25) / 0.25;
    rotY = lerp(Math.PI * 0.48, Math.PI * 0.22, t);
    rotX = lerp(0.04, 0.24, t);
    explodeFactor = lerp(0, 1, t);
    scale = lerp(isMobile ? 0.94 : 1.24, isMobile ? 0.86 : 1.15, t);
    offsetX = isMobile ? 0 : lerp(-0.85, 0.15, t);
    stageName = t < 0.4 ? 'signal' : 'exploded';
  } else if (p < 0.75) {
    const t = (p - 0.5) / 0.25;
    rotY = lerp(Math.PI * 0.22, Math.PI * 0.92, t);
    rotX = lerp(0.24, 0.1, t);
    explodeFactor = lerp(1, 0, t);
    scale = lerp(isMobile ? 0.86 : 1.15, isMobile ? 0.94 : 1.24, t);
    offsetX = isMobile ? 0 : lerp(0.15, -0.8, t);
    stageName = t < 0.35 ? 'exploded' : 'comfort';
  } else {
    const t = (p - 0.75) / 0.25;
    rotY = lerp(Math.PI * 0.92, Math.PI * 2 - 0.35, t);
    rotX = lerp(0.1, 0.12, t);
    explodeFactor = 0;
    scale = lerp(isMobile ? 0.94 : 1.24, isMobile ? 0.92 : 1.22, t);
    offsetX = isMobile ? 0 : lerp(-0.8, 0, t);
    stageName = t < 0.35 ? 'comfort' : 'specs';
  }

  if (explodeOverride != null) {
    explodeFactor = clamp(explodeOverride, 0, 1);
  }

  return {
    rotY,
    rotX,
    explodeFactor,
    scale,
    offsetX,
    offsetY,
    stageName,
  };
}

/**
 * Computes mobile/software-WebGL-safe DPR and shadow budget:
 * - Software WebGL or phones (<768px): DPR = 1, shadows disabled
 * - Desktop GPU: DPR clamped to [1, 1.5], soft shadows enabled
 */
export function resolveCanvasPerformance(
  viewportWidth: number,
  devicePixelRatio: number,
  isSoftwareGl: boolean,
): { dpr: number; enableShadows: boolean; isMobile: boolean } {
  const isMobile = viewportWidth < 768;
  if (isSoftwareGl || isMobile) {
    return { dpr: 1, enableShadows: false, isMobile };
  }
  return {
    dpr: clamp(devicePixelRatio || 1, 1, 1.5),
    enableShadows: true,
    isMobile: false,
  };
}

/**
 * Pure helper for subtle CSS 3D card tilt on pointer hover.
 */
export function computePointerTilt(
  normX: number,
  normY: number,
  maxDeg = 5,
): { tiltX: number; tiltY: number } {
  const nx = clamp(normX, -1, 1);
  const ny = clamp(normY, -1, 1);
  return {
    tiltX: Number((-ny * maxDeg).toFixed(2)),
    tiltY: Number((nx * maxDeg).toFixed(2)),
  };
}
