import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const STUDIO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface MotionRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/** Smooth scroll-triggered reveal for editorial sections and cards */
export const MotionScrollReveal: React.FC<MotionRevealProps> = ({
  children,
  className = '',
  delay = 0,
  y = 18,
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={reduced ? { duration: 0 } : { duration: 0.48, delay, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/** Staggered entrance container for workspace cards & grids */
export const MotionStaggerGroup: React.FC<{
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}> = ({ children, className = '', stagger = 0.055 }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : 'hidden'}
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: reduced ? 0 : stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/** Child item paired with MotionStaggerGroup */
export const MotionStaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: reduced ? { opacity: 1 } : { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: reduced ? { duration: 0 } : { duration: 0.34, ease: STUDIO_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/** Tactile architectural surface card with crisp entrance + subtle spring lift */
export const MotionStudioCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  hoverLift?: boolean;
}> = ({ children, className = '', delay = 0, hoverLift = false }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={hoverLift && !reduced ? { y: -2 } : undefined}
      transition={
        reduced
          ? { duration: 0 }
          : { duration: 0.34, delay, ease: STUDIO_EASE }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
};
