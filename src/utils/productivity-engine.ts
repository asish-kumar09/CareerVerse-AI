import type {
  ApplicationStage,
  DailyTask,
  FocusSession,
  JobApplication,
  TaskCategory,
  TaskPriority,
  WorkspaceState,
} from '../types/careerverse.ts';

export const APPLICATION_STAGES: { id: ApplicationStage; label: string }[] = [
  { id: 'SAVED', label: 'Saved' },
  { id: 'APPLIED', label: 'Applied' },
  { id: 'OA', label: 'Online Assessment' },
  { id: 'INTERVIEW', label: 'Interview' },
  { id: 'OFFER', label: 'Offer' },
  { id: 'REJECTED', label: 'Closed' },
];

export function createDailyTask(params: {
  title: string;
  priority?: TaskPriority;
  category?: TaskCategory;
  dueDate?: string;
}): DailyTask {
  const cleaned = params.title.trim();
  if (!cleaned) {
    throw new Error('Task title is required.');
  }
  return {
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleaned,
    priority: params.priority ?? 'MEDIUM',
    category: params.category ?? 'Career',
    dueDate: params.dueDate || undefined,
    completed: false,
    createdAt: new Date().toISOString(),
  };
}

export function computeDailyTaskStats(tasks: DailyTask[]): {
  total: number;
  completed: number;
  remaining: number;
  highPriorityOpen: number;
  completionPct: number;
} {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const remaining = total - completed;
  const highPriorityOpen = tasks.filter((t) => !t.completed && t.priority === 'HIGH').length;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, remaining, highPriorityOpen, completionPct };
}

export function computePipelineMetrics(apps: JobApplication[]): {
  total: number;
  active: number;
  interviews: number;
  offers: number;
  responseRatePct: number;
  byStage: Record<ApplicationStage, number>;
} {
  const byStage: Record<ApplicationStage, number> = {
    SAVED: 0,
    APPLIED: 0,
    OA: 0,
    INTERVIEW: 0,
    OFFER: 0,
    REJECTED: 0,
  };
  for (const app of apps) {
    byStage[app.stage] = (byStage[app.stage] || 0) + 1;
  }
  const submitted = byStage.APPLIED + byStage.OA + byStage.INTERVIEW + byStage.OFFER + byStage.REJECTED;
  const progressed = byStage.OA + byStage.INTERVIEW + byStage.OFFER;
  const active = byStage.SAVED + byStage.APPLIED + byStage.OA + byStage.INTERVIEW;
  const responseRatePct = submitted > 0 ? Math.round((progressed / submitted) * 100) : 0;

  return {
    total: apps.length,
    active,
    interviews: byStage.INTERVIEW,
    offers: byStage.OFFER,
    responseRatePct,
    byStage,
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\n]/.test(safe) ? `"${safe}"` : safe;
}

export function buildApplicationsCsv(apps: JobApplication[]): string {
  const header = [
    'Company',
    'Role',
    'Stage',
    'Location',
    'Compensation',
    'Next Action Date',
    'Job URL',
    'Notes',
  ];
  const rows = apps.map((a) =>
    [
      a.company,
      a.role,
      a.stage,
      a.location,
      a.compensation,
      a.nextActionDate || '',
      a.jobUrl || '',
      a.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function computeTodayFocusMinutes(
  sessions: FocusSession[],
  referenceDate: Date = new Date(),
): number {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth();
  const d = referenceDate.getDate();
  return sessions.reduce((acc, s) => {
    const dt = new Date(s.completedAt);
    if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
      return acc + Math.max(0, s.durationMinutes);
    }
    return acc;
  }, 0);
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createDefaultDailyTasks(): DailyTask[] {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  return [
    {
      id: 'task-dp-drill',
      title: 'Solve 2 Dynamic Programming state-transition problems (Knapsack & LIS)',
      priority: 'HIGH',
      category: 'Coding',
      dueDate: today,
      completed: false,
      createdAt: now,
    },
    {
      id: 'task-redis-pr',
      title: 'Benchmark Token-Bucket rate limiter p99 latency under 500 concurrent RPS',
      priority: 'HIGH',
      category: 'Career',
      dueDate: today,
      completed: false,
      createdAt: now,
    },
    {
      id: 'task-app-followup',
      title: 'Send tailored backend resume & GitHub link for 2 target roles',
      priority: 'MEDIUM',
      category: 'Applications',
      dueDate: today,
      completed: false,
      createdAt: now,
    },
    {
      id: 'task-sm2-review',
      title: 'Clear 3 due SM-2 Operating Systems & DBMS flashcards',
      priority: 'LOW',
      category: 'Study',
      dueDate: today,
      completed: true,
      createdAt: now,
    },
  ];
}

export function createDefaultApplications(): JobApplication[] {
  const now = new Date().toISOString();
  const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const inSixDays = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return [
    {
      id: 'app-stripe-be',
      company: 'Stripe',
      role: 'Backend Software Engineer (New Grad)',
      location: 'Remote / Seattle',
      compensation: '$145k + equity',
      stage: 'INTERVIEW',
      nextActionDate: inThreeDays,
      jobUrl: 'https://stripe.com/jobs',
      notes: 'System design round focusing on idempotent payment ledger & webhook retries.',
      updatedAt: now,
    },
    {
      id: 'app-linear-fs',
      company: 'Linear',
      role: 'Product Engineer',
      location: 'Remote',
      compensation: '$140k',
      stage: 'OA',
      nextActionDate: inSixDays,
      jobUrl: 'https://linear.app/careers',
      notes: 'Complete timed TypeScript sync-engine coding assessment.',
      updatedAt: now,
    },
    {
      id: 'app-datadog-sys',
      company: 'Datadog',
      role: 'Software Engineer — Distributed Systems',
      location: 'New York, NY',
      compensation: '$138k',
      stage: 'APPLIED',
      nextActionDate: inSixDays,
      jobUrl: 'https://careers.datadoghq.com',
      notes: 'Referred via alumni network; highlighted PostgreSQL indexing project.',
      updatedAt: now,
    },
    {
      id: 'app-vercel-dx',
      company: 'Vercel',
      role: 'Full-Stack Infrastructure Engineer',
      location: 'Remote',
      compensation: '$142k',
      stage: 'SAVED',
      jobUrl: 'https://vercel.com/careers',
      notes: 'Tailor resume bullets to edge caching & build pipeline telemetry before submitting.',
      updatedAt: now,
    },
  ];
}

export function createDefaultFocusSessions(): FocusSession[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'focus-morning-1',
      label: 'PostgreSQL EXPLAIN ANALYZE & Indexing Practice',
      durationMinutes: 25,
      module: 'coding',
      completedAt: now,
    },
  ];
}

/**
 * Ensures any loaded WorkspaceState (from localStorage or Cloud SQL) has
 * initialized productivity collections and daily focus targets.
 */
export function ensureProductivityDefaults(state: WorkspaceState): WorkspaceState {
  return {
    ...state,
    profile: {
      ...state.profile,
      dailyFocusGoalMin: state.profile.dailyFocusGoalMin ?? 90,
    },
    dailyTasks: Array.isArray(state.dailyTasks) ? state.dailyTasks : createDefaultDailyTasks(),
    applications: Array.isArray(state.applications)
      ? state.applications
      : createDefaultApplications(),
    focusSessions: Array.isArray(state.focusSessions)
      ? state.focusSessions
      : createDefaultFocusSessions(),
  };
}

/**
 * Creates a clean, empty personal workspace with zero sample persona clutter
 * so a user can immediately run their real workflow from scratch.
 */
export function createBlankPersonalWorkspace(params: {
  displayName: string;
  targetRole: string;
  githubUsername?: string;
  email?: string;
  dailyFocusGoalMin?: number;
}): WorkspaceState {
  const now = new Date().toISOString();
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const cleanName = params.displayName.trim() || 'My Workspace';
  const cleanRole = params.targetRole.trim() || 'Software Engineer';

  return {
    profile: {
      id: Date.now(),
      uid: `personal-${Date.now()}`,
      email: params.email?.trim() || '',
      displayName: cleanName,
      role: 'STUDENT',
      targetRole: cleanRole,
      planTier: 'FREE',
      githubUsername: params.githubUsername?.trim() || '',
      streakDays: 1,
      activeCodingDays30d: 1,
      dailyFocusGoalMin: params.dailyFocusGoalMin ?? 90,
    },
    quota: {
      aiQueriesUsed: 0,
      resumeScansUsed: 0,
      mockInterviewsUsed: 0,
      quizGenerationsUsed: 0,
      resetAt: tomorrow,
    },
    skills: [
      {
        id: 'sk-core-1',
        skillName: 'Data Structures & Algorithms',
        category: 'Core CS',
        masteryScore: 50,
        isRoleRequired: true,
        lastEvidence: 'Baseline self-assessment — adjust slider or log practice',
        updatedAt: now,
      },
      {
        id: 'sk-core-2',
        skillName: 'System Design',
        category: 'Architecture',
        masteryScore: 45,
        isRoleRequired: true,
        lastEvidence: 'Baseline self-assessment — adjust slider or log practice',
        updatedAt: now,
      },
      {
        id: 'sk-core-3',
        skillName: 'Core Stack Engineering',
        category: 'Engineering',
        masteryScore: 60,
        isRoleRequired: true,
        lastEvidence: 'Baseline self-assessment — adjust slider or log practice',
        updatedAt: now,
      },
    ],
    documents: [],
    flashcards: [],
    resumes: [],
    milestones: [],
    interviews: [],
    codingSubmissions: [],
    projects: [],
    startups: [],
    mentorFeedback: [],
    agentMessages: [],
    cohortStudents: [],
    dailyTasks: [],
    applications: [],
    focusSessions: [],
  };
}
