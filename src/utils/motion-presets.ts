import type { ModuleId } from '../types/careerverse.ts';

export type TiltVariant =
  | 'tilt'
  | 'prism-glare'
  | 'magnetic-lift'
  | 'float-depth'
  | 'spring-pop';

export interface ModuleMotionPreset {
  id: ModuleId;
  label: string;
  initial: Record<string, number | string>;
  animate: Record<string, number | string>;
  exit: Record<string, number | string>;
  transition: {
    duration?: number;
    type?: 'spring' | 'tween';
    stiffness?: number;
    damping?: number;
    ease?: [number, number, number, number];
  };
}

/**
 * Determines whether a clicked DOM target represents an interactive UI control
 * that opens, navigates, or activates something.
 */
export function isInteractiveControlMeta(meta: {
  tagName: string;
  role?: string | null;
  hasClickAncestor?: boolean;
}): boolean {
  const tag = meta.tagName.toUpperCase();
  if (tag === 'BUTTON' || tag === 'A' || tag === 'SELECT' || tag === 'SUMMARY') {
    return true;
  }
  const role = (meta.role || '').toLowerCase();
  if (role === 'button' || role === 'tab' || role === 'menuitem' || role === 'link') {
    return true;
  }
  return Boolean(meta.hasClickAncestor);
}

/**
 * Distinct Framer Motion entrance choreography preset for each workspace module.
 */
export function getModuleMotionPreset(moduleId: ModuleId): ModuleMotionPreset {
  const presets: Record<ModuleId, ModuleMotionPreset> = {
    overview: {
      id: 'overview',
      label: '3D Depth Rise',
      initial: { opacity: 0, y: 24, rotateX: 6, scale: 0.985 },
      animate: { opacity: 1, y: 0, rotateX: 0, scale: 1 },
      exit: { opacity: 0, y: -14, scale: 0.99 },
      transition: { type: 'spring', stiffness: 260, damping: 26 },
    },
    applications: {
      id: 'applications',
      label: 'Pipeline Deck Slide',
      initial: { opacity: 0, x: 28, rotateY: -5, scale: 0.98 },
      animate: { opacity: 1, x: 0, rotateY: 0, scale: 1 },
      exit: { opacity: 0, x: -18 },
      transition: { type: 'spring', stiffness: 275, damping: 26 },
    },
    spatial: {
      id: 'spatial',
      label: 'Orbital Zoom',
      initial: { opacity: 0, scale: 0.93, rotateY: -6 },
      animate: { opacity: 1, scale: 1, rotateY: 0 },
      exit: { opacity: 0, scale: 0.96 },
      transition: { type: 'spring', stiffness: 210, damping: 24 },
    },
    agents: {
      id: 'agents',
      label: 'Panel Slide Up',
      initial: { opacity: 0, y: 30, scale: 0.97 },
      animate: { opacity: 1, y: 0, scale: 1 },
      exit: { opacity: 0, y: -18 },
      transition: { type: 'spring', stiffness: 300, damping: 28 },
    },
    study: {
      id: 'study',
      label: 'Page 3D Unfold',
      initial: { opacity: 0, rotateY: 10, x: 24 },
      animate: { opacity: 1, rotateY: 0, x: 0 },
      exit: { opacity: 0, rotateY: -6, x: -16 },
      transition: { type: 'spring', stiffness: 230, damping: 25 },
    },
    coding: {
      id: 'coding',
      label: 'Compiler Snap',
      initial: { opacity: 0, x: -28, skewX: -1.5 },
      animate: { opacity: 1, x: 0, skewX: 0 },
      exit: { opacity: 0, x: 18 },
      transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
    },
    resume: {
      id: 'resume',
      label: 'Dossier Sheet Drop',
      initial: { opacity: 0, y: -22, rotateX: -8, scale: 0.97 },
      animate: { opacity: 1, y: 0, rotateX: 0, scale: 1 },
      exit: { opacity: 0, y: 14 },
      transition: { type: 'spring', stiffness: 270, damping: 26 },
    },
    career: {
      id: 'career',
      label: 'Horizon Roadmap Glide',
      initial: { opacity: 0, x: 36, scale: 0.98 },
      animate: { opacity: 1, x: 0, scale: 1 },
      exit: { opacity: 0, x: -24 },
      transition: { type: 'spring', stiffness: 240, damping: 26 },
    },
    interview: {
      id: 'interview',
      label: 'Acoustic Pulse Pop',
      initial: { opacity: 0, scale: 0.94, y: 18 },
      animate: { opacity: 1, scale: 1, y: 0 },
      exit: { opacity: 0, scale: 0.97 },
      transition: { type: 'spring', stiffness: 320, damping: 24 },
    },
    placement: {
      id: 'placement',
      label: 'Metrics Ascent',
      initial: { opacity: 0, y: 28, rotateX: 8 },
      animate: { opacity: 1, y: 0, rotateX: 0 },
      exit: { opacity: 0, y: -16 },
      transition: { type: 'spring', stiffness: 250, damping: 24 },
    },
    project: {
      id: 'project',
      label: 'Blueprint Isometric Tilt',
      initial: { opacity: 0, rotateX: 7, rotateY: -5, y: 20 },
      animate: { opacity: 1, rotateX: 0, rotateY: 0, y: 0 },
      exit: { opacity: 0, y: -14 },
      transition: { type: 'spring', stiffness: 240, damping: 25 },
    },
    startup: {
      id: 'startup',
      label: 'Venture Thrust',
      initial: { opacity: 0, y: 40, scale: 0.95 },
      animate: { opacity: 1, y: 0, scale: 1 },
      exit: { opacity: 0, y: -24, scale: 0.98 },
      transition: { type: 'spring', stiffness: 290, damping: 25 },
    },
    mentor: {
      id: 'mentor',
      label: 'Cohort Reveal',
      initial: { opacity: 0, y: 16, scale: 0.985 },
      animate: { opacity: 1, y: 0, scale: 1 },
      exit: { opacity: 0, y: -10 },
      transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
    },
  };
  return presets[moduleId];
}
