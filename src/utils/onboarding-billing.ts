import type { ModuleId, WorkspaceState } from '../types/careerverse.ts';

export interface WorkspaceAccessSummary {
  label: string;
  priceDisplay: string;
  unlimited: boolean;
  maxUploadMb: number;
  summary: string;
}

export function getWorkspaceAccessSummary(): WorkspaceAccessSummary {
  return {
    label: 'Free Forever',
    priceDisplay: '$0',
    unlimited: true,
    maxUploadMb: 100,
    summary: 'All 13 AI career modules, RAG notes, code reviews, and mock interviews are 100% free with no paywalls.',
  };
}

export interface UserJourneyMeta {
  onboardingCompleted: boolean;
  guideDismissed: boolean;
  visitCount: number;
  lastModule: ModuleId;
  lastActiveAt: string;
  lastActionSummary?: string;
}

export function createDefaultJourneyMeta(isFreshSignup: boolean): UserJourneyMeta {
  return {
    onboardingCompleted: !isFreshSignup,
    guideDismissed: false,
    visitCount: 1,
    lastModule: 'overview',
    lastActiveAt: new Date().toISOString(),
  };
}

export interface QuickStartStep {
  id: 'profile' | 'task' | 'pipeline' | 'prep';
  stepNumber: string;
  title: string;
  description: string;
  completed: boolean;
  targetModule: ModuleId;
  ctaLabel: string;
}

export interface QuickStartProgress {
  steps: QuickStartStep[];
  completedCount: number;
  totalCount: number;
  percent: number;
  allComplete: boolean;
}

export function evaluateQuickStartProgress(
  workspace: WorkspaceState,
  meta: UserJourneyMeta,
): QuickStartProgress {
  const hasProfile =
    Boolean(workspace.profile.targetRole?.trim()) &&
    (meta.onboardingCompleted || Boolean(workspace.profile.githubUsername?.trim()));
  const hasTask = (workspace.dailyTasks?.length ?? 0) > 0;
  const hasApplication = (workspace.applications?.length ?? 0) > 0;
  const hasPrepActivity =
    workspace.documents.length > 0 ||
    workspace.codingSubmissions.length > 0 ||
    workspace.resumes.length > 0 ||
    workspace.interviews.length > 0;

  const steps: QuickStartStep[] = [
    {
      id: 'profile',
      stepNumber: '01',
      title: 'Set your target role & focus goal',
      description: 'Personalize your role benchmark, GitHub handle, and daily study budget.',
      completed: hasProfile,
      targetModule: 'overview',
      ctaLabel: 'Set Profile',
    },
    {
      id: 'task',
      stepNumber: '02',
      title: 'Plan today’s execution queue',
      description: 'Capture concrete study or coding tasks in Daily Command and run a focus timer.',
      completed: hasTask,
      targetModule: 'overview',
      ctaLabel: 'Add Task',
    },
    {
      id: 'pipeline',
      stepNumber: '03',
      title: 'Track a real job or internship role',
      description: 'Log target companies across Saved, Applied, OA, Interview, and Offer stages.',
      completed: hasApplication,
      targetModule: 'applications',
      ctaLabel: 'Open Pipeline',
    },
    {
      id: 'prep',
      stepNumber: '04',
      title: 'Verify code, notes, or resume proof',
      description: 'Upload study notes, run an OWASP code review, or audit your resume against GitHub.',
      completed: hasPrepActivity,
      targetModule: 'study',
      ctaLabel: 'Open Study Lab',
    },
  ];

  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  return {
    steps,
    completedCount,
    totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
    allComplete: completedCount === totalCount,
  };
}

export interface ContinuationSummary {
  headline: string;
  subline: string;
  resumeModule: ModuleId;
  resumeLabel: string;
  pendingTasksCount: number;
  activeAppsCount: number;
  dueFlashcardsCount: number;
  nextInterviewCompany?: string;
}

const MODULE_FRIENDLY_NAME: Record<ModuleId, string> = {
  overview: 'Daily Command',
  applications: 'Job Applications',
  spatial: '3D Spatial Studio',
  agents: 'Multi-Agent Chat',
  study: 'Study Assistant',
  coding: 'Coding Mentor',
  resume: 'Resume & GitHub',
  career: 'Career Roadmap',
  interview: 'Mock Interviewer',
  placement: 'Placement Predictor',
  project: 'Project Mentor',
  startup: 'Startup Builder',
  mentor: 'Mentor Portal',
};

export function buildContinuationSummary(
  workspace: WorkspaceState,
  meta: UserJourneyMeta,
  now = new Date(),
): ContinuationSummary {
  const pendingTasks = (workspace.dailyTasks ?? []).filter((t) => !t.completed);
  const activeApps = (workspace.applications ?? []).filter((a) => a.stage !== 'REJECTED');
  const nextInterview = activeApps.find((a) => a.stage === 'INTERVIEW' || a.stage === 'OA');
  const dueFlashcards = workspace.flashcards.filter(
    (f) => new Date(f.nextReviewAt).getTime() <= now.getTime(),
  );

  const resumeModule: ModuleId =
    meta.lastModule && meta.lastModule !== 'overview'
      ? meta.lastModule
      : nextInterview
        ? 'applications'
        : dueFlashcards.length > 0
          ? 'study'
          : 'coding';

  const resumeLabel = `Resume ${MODULE_FRIENDLY_NAME[resumeModule]}`;

  const headline = meta.lastActionSummary
    ? `Continue: ${meta.lastActionSummary}`
    : `Pick up right where you left off in ${MODULE_FRIENDLY_NAME[resumeModule]}`;

  const parts: string[] = [];
  if (pendingTasks.length > 0) {
    parts.push(`${pendingTasks.length} task${pendingTasks.length === 1 ? '' : 's'} remaining today`);
  }
  if (nextInterview) {
    parts.push(`${nextInterview.company} in ${nextInterview.stage === 'OA' ? 'OA' : 'Interview'} stage`);
  }
  if (dueFlashcards.length > 0) {
    parts.push(`${dueFlashcards.length} flashcard${dueFlashcards.length === 1 ? '' : 's'} due`);
  }

  return {
    headline,
    subline:
      parts.length > 0
        ? parts.join(' · ')
        : `Target track: ${workspace.profile.targetRole} · Free Forever · Unlimited Access`,
    resumeModule,
    resumeLabel,
    pendingTasksCount: pendingTasks.length,
    activeAppsCount: activeApps.length,
    dueFlashcardsCount: dueFlashcards.length,
    nextInterviewCompany: nextInterview?.company,
  };
}

export function formatPlanBadge(): string {
  return 'Free Forever';
}
