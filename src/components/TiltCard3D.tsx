import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { computePointerTilt } from '../utils/spatial-3d-math.ts';
import type { TiltVariant } from '../utils/motion-presets.ts';

interface TiltCard3DProps {
  maxTilt?: number;
  variant?: TiltVariant;
  className?: string;
  children: React.ReactNode;
}

export const TiltCard3D: React.FC<TiltCard3DProps> = ({
  maxTilt = 6,
  variant = 'tilt',
  className = '',
  children,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawShiftX = useMotionValue(0);
  const rawShiftY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const springConfig =
    variant === 'spring-pop'
      ? { stiffness: 420, damping: 20, mass: 0.6 }
      : { stiffness: 280, damping: 24, mass: 0.7 };

  const rotateX = useSpring(rawRotateX, springConfig);
  const rotateY = useSpring(rawRotateY, springConfig);
  const shiftX = useSpring(rawShiftX, { stiffness: 260, damping: 24 });
  const shiftY = useSpring(rawShiftY, { stiffness: 260, damping: 24 });

  const prismBackground = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(124, 227, 255, 0.18), rgba(124, 227, 255, 0.04) 45%, transparent 75%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const nx = px * 2 - 1;
    const ny = py * 2 - 1;

    const effectiveMax =
      variant === 'float-depth' ? maxTilt + 2.5 : variant === 'spring-pop' ? maxTilt + 1.5 : maxTilt;
    const { tiltX, tiltY } = computePointerTilt(nx, ny, effectiveMax);

    rawRotateX.set(tiltX);
    rawRotateY.set(tiltY);
    glareX.set(px * 100);
    glareY.set(py * 100);

    if (variant === 'magnetic-lift') {
      rawShiftX.set(nx * 5);
      rawShiftY.set(ny * 4 - 3);
    } else if (variant === 'float-depth') {
      rawShiftY.set(-5);
    } else {
      rawShiftY.set(-2.5);
    }
  };

  const handlePointerEnter = () => {
    setHovered(true);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawShiftX.set(0);
    rawShiftY.set(0);
  };

  const hoverScale =
    prefersReducedMotion
      ? 1
      : variant === 'spring-pop'
        ? 1.028
        : variant === 'float-depth'
          ? 1.02
          : 1.012;

  return (
    <motion.div
      ref={ref}
      data-tilt-variant={variant}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileHover={{ scale: hoverScale }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
      style={{
        transformPerspective: 1100,
        rotateX: prefersReducedMotion ? 0 : rotateX,
        rotateY: prefersReducedMotion ? 0 : rotateY,
        x: prefersReducedMotion ? 0 : shiftX,
        y: prefersReducedMotion ? 0 : shiftY,
        transformStyle: 'preserve-3d',
      }}
      className={`cv-surface-3d relative overflow-hidden transition-colors duration-200 ${
        hovered ? 'border-[#7CE3FF]/45' : ''
      } ${className}`}
    >
      {/* Dynamic cursor-tracking specular 3D sheen */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ background: prismBackground }}
          animate={{ opacity: hovered ? 1 : 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit]"
        />
      )}
      <div className="relative z-20 h-full w-full">{children}</div>
    </motion.div>
  );
};
