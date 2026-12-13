import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  Compass,
  Play,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import type { ModuleId, UserProfile, WorkspaceState } from '../types/careerverse.ts';
import {
  buildContinuationSummary,
  evaluateQuickStartProgress,
  type UserJourneyMeta,
} from '../utils/onboarding-billing.ts';
import { STUDIO_EASE } from './MotionPrimitives.tsx';

interface FirstRunOnboardingModalProps {
  open: boolean;
  profile: UserProfile;
  onComplete: (opts: {
    targetRole: string;
    dailyFocusGoalMin: number;
    startClean: boolean;
    firstModule: ModuleId;
  }) => void;
  onDismiss: () => void;
}

const WORKSPACE_STAGES = [
  {
    num: '01',
    title: 'Daily Execution & Job Pipeline',
    modules: 'Daily Command · Job Applications',
    summary:
      'Start every day here: queue 3–4 focused tasks, run the 25/50m timer, and track every company from Saved to Offer.',
    icon: Briefcase,
  },
  {
    num: '02',
    title: 'Study & Code Practice',
    modules: 'Study Assistant · Coding Mentor',
    summary:
      'Upload lecture notes for page-cited Q&A and SM-2 flashcards, then run static OWASP security & Big-O checks on code.',
    icon: Code2,
  },
  {
    num: '03',
    title: 'Career Proof & Interview Rehearsal',
    modules: 'Resume & GitHub · Career Roadmap · Mock Interviewer',
    summary:
      'Verify resume claims against real GitHub repos, check off weekly milestones, and practice timed voice/text interviews.',
    icon: Target,
  },
  {
    num: '04',
    title: 'Placement Forecast & Mentorship',
    modules: 'Placement Predictor · Project & Startup Mentors',
    summary:
      'Inspect your transparent 5-factor placement readiness score, fix top point drags, and review mentor feedback.',
    icon: Compass,
  },
];

const QUICK_ROLES = [
  'Backend Software Engineer',
  'Full-Stack Software Engineer',
  'Frontend Software Engineer',
  'Machine Learning Engineer',
  'Data Engineer',
  'Systems & Cloud Engineer',
];

export const FirstRunOnboardingModal: React.FC<FirstRunOnboardingModalProps> = ({
  open,
  profile,
  onComplete,
  onDismiss,
}) => {
  const reduced = useReducedMotion();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [targetRole, setTargetRole] = useState(profile.targetRole || QUICK_ROLES[0]);
  const [dailyFocusGoalMin, setDailyFocusGoalMin] = useState(profile.dailyFocusGoalMin ?? 90);
  const [startClean, setStartClean] = useState(false);

  const finishWithModule = (firstModule: ModuleId) => {
    onComplete({
      targetRole: targetRole.trim() || 'Software Engineer',
      dailyFocusGoalMin,
      startClean,
      firstModule,
    });
    setStep(1);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to CareerVerse AI Setup Guide"
          data-testid="first-run-onboarding-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1419]/55 p-4"
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.24, ease: STUDIO_EASE }}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#E2E6ED] bg-white p-6 shadow-2xl sm:p-7"
          >
            {/* Header & Step Progress */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E6ED] pb-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  Workspace Quick-Start · Step {step} of 3
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[#0F1419]">
                  {step === 1
                    ? `Welcome, ${profile.displayName || 'Engineer'}. Let’s set up your studio.`
                    : step === 2
                      ? 'How CareerVerse AI is organized'
                      : 'Choose where you want to begin'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Skip setup guide"
                onClick={onDismiss}
                className="rounded-lg p-1.5 text-[#525C6A] transition-colors hover:bg-[#F1F3F7] hover:text-[#0F1419]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-1.5 overflow-hidden rounded-full bg-[#E2E6ED]">
                  <motion.div
                    className="h-full rounded-full bg-[#1D4ED8]"
                    initial={{ width: 0 }}
                    animate={{ width: step >= idx ? '100%' : '0%' }}
                    transition={{ duration: reduced ? 0 : 0.28, ease: STUDIO_EASE }}
                  />
                </div>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -14 }}
                  transition={{ duration: reduced ? 0 : 0.2, ease: STUDIO_EASE }}
                  className="mt-5 space-y-5"
                >
                  <div>
                    <label
                      htmlFor="onboarding-role"
                      className="block text-xs font-semibold text-[#0F1419]"
                    >
                      1. Target Engineering Role
                    </label>
                    <p className="mt-0.5 text-xs text-[#525C6A]">
                      This calibrates your Personal Knowledge Graph and Placement Readiness weights.
                    </p>
                    <select
                      id="onboarding-role"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-[#CBD3DF] bg-white px-3.5 py-2.5 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                    >
                      {QUICK_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#0F1419]">
                      2. Daily Deep-Work Focus Target
                    </span>
                    <div className="mt-2 grid grid-cols-3 gap-2.5">
                      {[60, 90, 120].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDailyFocusGoalMin(mins)}
                          className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                            dailyFocusGoalMin === mins
                              ? 'border-[#1D4ED8] bg-[#EEF2FF] text-[#1D4ED8]'
                              : 'border-[#E2E6ED] bg-[#F8F9FB] text-[#0F1419] hover:border-[#CBD3DF]'
                          }`}
                        >
                          <p className="font-mono text-sm font-semibold">{mins} min</p>
                          <p className="text-[11px] text-[#525C6A]">
                            {mins === 60 ? 'Steady pace' : mins === 90 ? 'Recommended' : 'Sprint mode'}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#0F1419]">
                      3. Starting Workspace Data
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setStartClean(false)}
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          !startClean
                            ? 'border-[#1D4ED8] bg-[#EEF2FF]/70'
                            : 'border-[#E2E6ED] bg-[#F8F9FB] hover:border-[#CBD3DF]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F1419]">
                          Guided Starter Examples (Recommended)
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#525C6A]">
                          Pre-loads sample study notes, tasks, and applications so you can see how every tool works right away.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStartClean(true)}
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          startClean
                            ? 'border-[#1D4ED8] bg-[#EEF2FF]/70'
                            : 'border-[#E2E6ED] bg-[#F8F9FB] hover:border-[#CBD3DF]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F1419]">
                          Clean Empty Workspace
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#525C6A]">
                          Start completely blank with zero sample data and enter only your own tasks and roles.
                        </p>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -14 }}
                  transition={{ duration: reduced ? 0 : 0.2, ease: STUDIO_EASE }}
                  className="mt-5 space-y-3"
                >
                  <p className="text-xs leading-relaxed text-[#525C6A]">
                    The left sidebar is arranged top-to-bottom in the exact order you should prepare each week. Everything connects back to your Personal Knowledge Graph automatically.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {WORKSPACE_STAGES.map((stage) => {
                      const Icon = stage.icon;
                      return (
                        <div
                          key={stage.num}
                          className="rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-4"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                              Stage {stage.num}
                            </span>
                            <Icon className="h-4 w-4 text-[#525C6A]" />
                          </div>
                          <h3 className="mt-1.5 text-sm font-semibold text-[#0F1419]">
                            {stage.title}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-[#525C6A]">
                            {stage.modules}
                          </p>
                          <p className="mt-2 text-xs leading-relaxed text-[#525C6A]">
                            {stage.summary}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -14 }}
                  transition={{ duration: reduced ? 0 : 0.2, ease: STUDIO_EASE }}
                  className="mt-5 space-y-4"
                >
                  <p className="text-xs leading-relaxed text-[#525C6A]">
                    Pick your starting action below. After this setup, CareerVerse will remember your progress and greet you in continued mode whenever you return.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      data-testid="onboarding-finish-overview"
                      onClick={() => finishWithModule('overview')}
                      className="flex flex-col justify-between rounded-xl border border-[#1D4ED8] bg-[#EEF2FF]/60 p-4 text-left transition-colors hover:bg-[#EEF2FF]"
                    >
                      <div>
                        <SlidersHorizontal className="h-4 w-4 text-[#1D4ED8]" />
                        <p className="mt-2 text-sm font-semibold text-[#0F1419]">
                          Open Daily Command
                        </p>
                        <p className="mt-1 text-xs text-[#525C6A]">
                          Plan today’s study queue, view your Knowledge Core, and follow the 4-step checklist.
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                        Start Here <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => finishWithModule('applications')}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-4 text-left transition-colors hover:border-[#CBD3DF] hover:bg-white"
                    >
                      <div>
                        <Briefcase className="h-4 w-4 text-[#1D4ED8]" />
                        <p className="mt-2 text-sm font-semibold text-[#0F1419]">
                          Track Job Applications
                        </p>
                        <p className="mt-1 text-xs text-[#525C6A]">
                          Organize internships &amp; new-grad roles across Saved, Applied, OA, and Interview.
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0F1419]">
                        Open Pipeline <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => finishWithModule('study')}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-4 text-left transition-colors hover:border-[#CBD3DF] hover:bg-white"
                    >
                      <div>
                        <BookOpen className="h-4 w-4 text-[#1D4ED8]" />
                        <p className="mt-2 text-sm font-semibold text-[#0F1419]">
                          Study Notes &amp; SM-2 Cards
                        </p>
                        <p className="mt-1 text-xs text-[#525C6A]">
                          Upload notes for page-cited RAG Q&amp;A and spaced-repetition flashcards.
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0F1419]">
                        Open Study Lab <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => finishWithModule('coding')}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-4 text-left transition-colors hover:border-[#CBD3DF] hover:bg-white"
                    >
                      <div>
                        <Code2 className="h-4 w-4 text-[#1D4ED8]" />
                        <p className="mt-2 text-sm font-semibold text-[#0F1419]">
                          Audit Code &amp; Big-O
                        </p>
                        <p className="mt-1 text-xs text-[#525C6A]">
                          Run instant OWASP security pre-checks and progressive algorithm hints.
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0F1419]">
                        Open Coding Mentor <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Footer Controls */}
            <div className="mt-6 flex items-center justify-between border-t border-[#E2E6ED] pt-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-white px-3.5 py-2 text-xs font-medium text-[#525C6A] hover:text-[#0F1419]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="text-xs font-medium text-[#525C6A] hover:text-[#0F1419]"
                >
                  Skip tour for now
                </button>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  data-testid="onboarding-next-btn"
                  onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
                  className="cv-btn-3d inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
                >
                  Next Step
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finishWithModule('overview')}
                  className="cv-btn-3d inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
                >
                  Enter Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface WorkspaceJourneyBannerProps {
  workspace: WorkspaceState;
  journeyMeta: UserJourneyMeta;
  onNavigate: (mod: ModuleId) => void;
  onOpenProfileSetup: () => void;
  onOpenGuideModal: () => void;
  onDismissGuide: () => void;
}

/**
 * Dual-mode top banner in Daily Command:
 * - New Users: Interactive 4-step Getting Started Guide so they immediately know how to use the app.
 * - Returning Users: Clean "Continue Where You Left Off" resume strip with zero onboarding friction.
 */
export const WorkspaceJourneyBanner: React.FC<WorkspaceJourneyBannerProps> = ({
  workspace,
  journeyMeta,
  onNavigate,
  onOpenProfileSetup,
  onOpenGuideModal,
  onDismissGuide,
}) => {
  const reduced = useReducedMotion();
  const quickStart = evaluateQuickStartProgress(workspace, journeyMeta);
  const continuation = buildContinuationSummary(workspace, journeyMeta);

  const showNewUserChecklist =
    !journeyMeta.guideDismissed &&
    (journeyMeta.visitCount <= 1 || (!quickStart.allComplete && journeyMeta.visitCount <= 2));

  if (showNewUserChecklist) {
    return (
      <motion.section
        data-testid="new-user-guide-banner"
        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.34, ease: STUDIO_EASE }}
        className="rounded-2xl border border-[#1D4ED8]/25 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
              NEW USER QUICK-START · {quickStart.completedCount}/{quickStart.totalCount} COMPLETE
            </p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-[#0F1419]">
              Follow these four steps to get the most out of CareerVerse AI
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenGuideModal}
              className="rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3 py-1.5 text-xs font-medium text-[#0F1419] hover:border-[#0F1419]"
            >
              View App Map
            </button>
            <button
              type="button"
              onClick={onDismissGuide}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#525C6A] hover:text-[#0F1419]"
            >
              Switch to Continued View
            </button>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6ED]">
          <motion.div
            className="h-full rounded-full bg-[#1D4ED8]"
            initial={{ width: 0 }}
            animate={{ width: `${quickStart.percent}%` }}
            transition={{ duration: reduced ? 0 : 0.4, ease: STUDIO_EASE }}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickStart.steps.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => {
                if (step.id === 'profile') {
                  onOpenProfileSetup();
                } else {
                  onNavigate(step.targetModule);
                }
              }}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors ${
                step.completed
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-[#E2E6ED] bg-[#F8F9FB] hover:border-[#1D4ED8]/45 hover:bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                    {step.stepNumber}
                  </span>
                  {step.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 text-[#525C6A]" />
                  )}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-[#0F1419]">{step.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#525C6A]">
                  {step.description}
                </p>
              </div>
              <span className="mt-2.5 text-[11px] font-semibold text-[#1D4ED8]">
                {step.completed ? 'Completed' : step.ctaLabel}
              </span>
            </button>
          ))}
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      data-testid="returning-user-continue-banner"
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.3, ease: STUDIO_EASE }}
      className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E6ED] bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center"
    >
      <div className="min-w-0">
        <p className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
          CONTINUED WORKSPACE · SESSION #{Math.max(1, journeyMeta.visitCount)}
        </p>
        <p className="mt-0.5 truncate text-sm font-semibold text-[#0F1419]">
          {continuation.headline}
        </p>
        <p className="mt-0.5 text-xs text-[#525C6A]">{continuation.subline}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate(continuation.resumeModule)}
          className="cv-btn-3d inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5" />
          {continuation.resumeLabel}
        </button>
        <button
          type="button"
          onClick={onOpenGuideModal}
          className="rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#525C6A] hover:border-[#0F1419] hover:text-[#0F1419] whitespace-nowrap"
        >
          App Guide
        </button>
      </div>
    </motion.section>
  );
};
