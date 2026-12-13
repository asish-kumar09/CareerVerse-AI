import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import {
  computeOrbKinematics,
  generatePinkOrbParticles,
  getPinkParticleColor,
  projectOrbParticle,
} from '../utils/pink-orb-math.ts';
import { isInteractiveControlMeta } from '../utils/motion-presets.ts';

interface PinkParticleOrbProps {
  enabled: boolean;
}

interface TrailMote {
  id: number;
  x: number;
  y: number;
  size: number;
}

interface ClickRipple {
  id: number;
  x: number;
  y: number;
}

const ORB_BOX_SIZE = 84;
const CORE_SPHERE_RADIUS = 20.5;

export function PinkParticleOrb({ enabled }: PinkParticleOrbProps) {
  const prefersReducedMotion = useReducedMotion();

  const rawX = useMotionValue(
    typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 136) : 960,
  );
  const rawY = useMotionValue(
    typeof window !== 'undefined' ? Math.max(24, window.innerHeight - 136) : 560,
  );

  const springX = useSpring(rawX, { stiffness: 255, damping: 24, mass: 0.48 });
  const springY = useSpring(rawY, { stiffness: 255, damping: 24, mass: 0.48 });

  const [orbState, setOrbState] = useState<'idle' | 'tracing' | 'hovering' | 'pulsing'>('idle');
  const [trailMotes, setTrailMotes] = useState<TrailMote[]>([]);
  const [clickRipples, setClickRipples] = useState<ClickRipple[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particles = useMemo(
    () =>
      generatePinkOrbParticles({
        shellCount: 220,
        coreCount: 46,
        haloCount: 36,
        seed: 202605,
      }),
    [],
  );

  // Refs shared with the 60fps requestAnimationFrame loop (zero React re-renders per frame)
  const prevPointerRef = useRef({ x: 960, y: 560 });
  const spinBoostRef = useRef(0);
  const hoverLevelRef = useRef(0);
  const targetHoverRef = useRef(0);
  const pulseExpandRef = useRef(0);
  const isPulsingRef = useRef(false);
  const idleTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const lastMoteTimeRef = useRef(0);
  const moteCounterRef = useRef(0);

  // Pointer tracking + hover detection + click shockwave pulse
  useEffect(() => {
    if (!enabled) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (isPulsingRef.current) return;

      const k = computeOrbKinematics({
        pointerX: e.clientX,
        pointerY: e.clientY,
        prevX: prevPointerRef.current.x,
        prevY: prevPointerRef.current.y,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        orbBoxSize: ORB_BOX_SIZE,
      });

      prevPointerRef.current = { x: e.clientX, y: e.clientY };
      rawX.set(k.targetX);
      rawY.set(k.targetY);
      spinBoostRef.current = Math.max(spinBoostRef.current, k.spinBoost);

      const targetEl = e.target as HTMLElement | null;
      const interactiveAncestor = targetEl?.closest(
        'button, a, select, summary, [role="button"], [role="tab"], [role="menuitem"]',
      );
      const isInteractive = Boolean(interactiveAncestor);
      targetHoverRef.current = isInteractive ? 1 : 0;

      if (isInteractive) {
        setOrbState('hovering');
      } else if (k.isMoving) {
        setOrbState('tracing');
      }

      // Emit delicate pink stardust motes while tracing briskly
      const now = performance.now();
      if (!prefersReducedMotion && k.speed > 7 && now - lastMoteTimeRef.current > 85) {
        lastMoteTimeRef.current = now;
        const id = ++moteCounterRef.current;
        const moteX = k.targetX + ORB_BOX_SIZE / 2 + (Math.random() - 0.5) * 14;
        const moteY = k.targetY + ORB_BOX_SIZE / 2 + (Math.random() - 0.5) * 14;
        setTrailMotes((prev) => [
          ...prev.slice(-7),
          { id, x: moteX, y: moteY, size: 2 + Math.random() * 2.4 },
        ]);
        window.setTimeout(() => {
          setTrailMotes((prev) => prev.filter((m) => m.id !== id));
        }, 420);
      }

      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        if (!isPulsingRef.current) {
          setOrbState(targetHoverRef.current > 0.5 ? 'hovering' : 'idle');
        }
      }, 240);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactiveAncestor = target.closest(
        'button, a, select, summary, [role="button"], [role="tab"], [role="menuitem"]',
      ) as HTMLElement | null;

      const shouldPulse = isInteractiveControlMeta({
        tagName: target.tagName,
        role: target.getAttribute('role'),
        hasClickAncestor: Boolean(interactiveAncestor),
      });

      if (!shouldPulse) return;

      // Center orb momentarily on the clicked point for a kinetic burst
      const half = ORB_BOX_SIZE / 2;
      const snapX = Math.max(8, Math.min(window.innerWidth - ORB_BOX_SIZE - 8, e.clientX - half));
      const snapY = Math.max(8, Math.min(window.innerHeight - ORB_BOX_SIZE - 8, e.clientY - half));

      isPulsingRef.current = true;
      pulseExpandRef.current = prefersReducedMotion ? 0.25 : 0.96;
      spinBoostRef.current = 3.2;
      rawX.set(snapX);
      rawY.set(snapY);
      setOrbState('pulsing');

      if (!prefersReducedMotion) {
        const rippleId = ++moteCounterRef.current;
        setClickRipples((prev) => [...prev.slice(-3), { id: rippleId, x: e.clientX, y: e.clientY }]);
        window.setTimeout(() => {
          setClickRipples((prev) => prev.filter((r) => r.id !== rippleId));
        }, 520);
      }

      if (pulseTimerRef.current) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        isPulsingRef.current = false;
        setOrbState(targetHoverRef.current > 0.5 ? 'hovering' : 'idle');
      }, 420);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('click', handleClick, true);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('click', handleClick, true);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, [enabled, prefersReducedMotion, rawX, rawY]);

  // 60fps high-DPI 2D canvas renderer for the compact Motion.dev pink 3D particle sphere
  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ORB_BOX_SIZE * dpr;
    canvas.height = ORB_BOX_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let rotY = 0.5;
    let rotX = 0.28;
    let lastTs = performance.now();

    const isSoftwareRenderer = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl =
          (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
          (probe.getContext('webgl') as WebGLRenderingContext | null);
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const scheduleNext = (drawMs: number) => {
      if (disposed || prefersReducedMotion || isSoftwareRenderer) return;
      if (drawMs > 10) {
        const breatherMs = Math.min(160, Math.round(drawMs * 5));
        timeoutId = window.setTimeout(() => {
          if (!disposed) {
            rafId = window.requestAnimationFrame(drawFrame);
          }
        }, breatherMs);
      } else {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const drawFrame = (now: number) => {
      if (disposed) return;
      if (document.hidden) {
        scheduleNext(30);
        return;
      }
      const frameStart = performance.now();
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const timeSec = now / 1000;

      // Smoothly decay transient motion energy
      spinBoostRef.current *= Math.pow(0.06, dt);
      pulseExpandRef.current *= Math.pow(0.015, dt);
      hoverLevelRef.current += (targetHoverRef.current - hoverLevelRef.current) * Math.min(1, dt * 10);

      if (!prefersReducedMotion) {
        const baseSpinY = 0.68 + hoverLevelRef.current * 0.72 + spinBoostRef.current * 0.9;
        const baseSpinX = 0.22 + hoverLevelRef.current * 0.24;
        rotY += dt * baseSpinY;
        rotX += dt * baseSpinX;
      }

      const cx = ORB_BOX_SIZE / 2;
      const cy = ORB_BOX_SIZE / 2;
      const pulse = pulseExpandRef.current;
      const hover = hoverLevelRef.current;

      ctx.clearRect(0, 0, ORB_BOX_SIZE, ORB_BOX_SIZE);

      // 1. Soft atmospheric pink glow (offset slightly upper-left for crescent light feel)
      const glowRadius = CORE_SPHERE_RADIUS * (1.72 + pulse * 0.32 + hover * 0.12);
      const aura = ctx.createRadialGradient(
        cx - 6,
        cy - 6,
        2,
        cx,
        cy,
        glowRadius,
      );
      aura.addColorStop(0, `rgba(255, 165, 220, ${(0.28 + hover * 0.1 + pulse * 0.2).toFixed(3)})`);
      aura.addColorStop(0.45, `rgba(244, 72, 160, ${(0.16 + hover * 0.06 + pulse * 0.12).toFixed(3)})`);
      aura.addColorStop(0.8, 'rgba(190, 24, 93, 0.05)');
      aura.addColorStop(1, 'rgba(190, 24, 93, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // 2. Subtle crescent rim gleam along upper-left edge (signature Motion.dev highlight)
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        CORE_SPHERE_RADIUS * (0.98 + pulse * 0.24),
        Math.PI * 0.88,
        Math.PI * 1.62,
      );
      ctx.strokeStyle = `rgba(255, 214, 238, ${(0.32 + hover * 0.18 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 1.35;
      ctx.stroke();
      ctx.restore();

      // 3. Project & depth-sort all 3D stippled pink particles back-to-front
      const projected = particles.map((particle) =>
        projectOrbParticle({
          particle,
          rotY,
          rotX,
          centerX: cx,
          centerY: cy,
          radius: CORE_SPHERE_RADIUS,
          pulseExpand: pulse,
          hoverIntensity: hover,
          timeSec: prefersReducedMotion ? 0 : timeSec,
        }),
      );
      projected.sort((a, b) => a.depth - b.depth);

      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];

        // Luminous bloom halo behind brightest crescent particles
        if (p.luminance > 0.72) {
          ctx.fillStyle = `rgba(255, 128, 200, ${(p.alpha * 0.28).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.px, p.py, p.size * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = getPinkParticleColor(p.luminance, p.alpha);
        ctx.beginPath();
        ctx.arc(p.px, p.py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawMs = performance.now() - frameStart;
      scheduleNext(drawMs);
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [enabled, particles, prefersReducedMotion]);

  if (!enabled) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[70] hidden overflow-hidden md:block"
      aria-hidden="true"
    >
      {/* Delicate pink stardust trail motes */}
      <AnimatePresence>
        {trailMotes.map((mote) => (
          <motion.span
            key={mote.id}
            initial={{ opacity: 0.72, scale: 1 }}
            animate={{ opacity: 0, scale: 0.2 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            style={{
              left: mote.x,
              top: mote.y,
              width: mote.size,
              height: mote.size,
            }}
            className="fixed rounded-full bg-[#FF88CA] shadow-[0_0_8px_rgba(255,107,181,0.75)]"
          />
        ))}
      </AnimatePresence>

      {/* Crisp concentric pink shockwave ripple on interactive clicks */}
      <AnimatePresence>
        {clickRipples.map((ripple) => (
          <motion.span
            key={ripple.id}
            initial={{ opacity: 0.85, scale: 0.25 }}
            animate={{ opacity: 0, scale: 2.35 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: ripple.x - 18,
              top: ripple.y - 18,
              width: 36,
              height: 36,
            }}
            className="fixed rounded-full border border-[#FF9AD5]/80 shadow-[0_0_14px_rgba(244,72,160,0.55)]"
          />
        ))}
      </AnimatePresence>

      {/* Spring-driven compact pink Motion.dev particle sphere */}
      <motion.div
        data-testid="pink-orb-companion"
        data-state={orbState}
        style={{
          x: springX,
          y: springY,
          width: ORB_BOX_SIZE,
          height: ORB_BOX_SIZE,
        }}
        animate={
          prefersReducedMotion
            ? undefined
            : orbState === 'pulsing'
              ? { scale: [1, 1.18, 0.94, 1] }
              : orbState === 'hovering'
                ? { scale: 1.08 }
                : { scale: 1 }
        }
        transition={
          orbState === 'pulsing'
            ? { duration: 0.36, ease: [0.16, 1, 0.3, 1] }
            : { type: 'spring', stiffness: 320, damping: 22 }
        }
        className="fixed left-0 top-0 select-none will-change-transform"
      >
        <canvas
          ref={canvasRef}
          width={ORB_BOX_SIZE}
          height={ORB_BOX_SIZE}
          className="h-full w-full block"
        />
      </motion.div>
    </div>
  );
}
