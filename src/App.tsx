import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Box,
  Briefcase,
  CircleDot,
  Code2,
  Compass,
  Download,
  FileText,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Rocket,
  Search,
  Settings2,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { createSeedWorkspace, STUDENT_AVATAR_URL } from './data/seedWorkspace.ts';
import {
  applyKnowledgeDeltas,
  calculateHeuristicPlacementScore,
  computeSM2Review,
  FREE_TIER_LIMITS,
  type PlacementCalculationInput,
} from './utils/careerverse-engine.ts';
import {
  computeTodayFocusMinutes,
  createBlankPersonalWorkspace,
  createDailyTask,
  ensureProductivityDefaults,
} from './utils/productivity-engine.ts';
import type {
  AgentChatMessage,
  ApplicationStage,
  CodingSubmission,
  CohortStudent,
  FlashcardItem,
  JobApplication,
  KnowledgeDelta,
  MentorFeedbackItem,
  MockInterviewRecord,
  ModuleId,
  ResumeVersion,
  RoadmapMilestone,
  StartupVenture,
  StudentProject,
  StudyDocument,
  TaskCategory,
  TaskPriority,
  WorkspaceState,
} from './types/careerverse.ts';
import { OverviewHub } from './components/OverviewHub.tsx';
import { ApplicationTrackerView } from './components/ApplicationTrackerView.tsx';
import { SpatialShowcaseView } from './components/SpatialShowcaseView.tsx';
import { MultiAgentHub } from './components/MultiAgentHub.tsx';
import { StudyAssistantView } from './components/StudyAssistantView.tsx';
import { ResumeGithubView } from './components/ResumeGithubView.tsx';
import { CareerRoadmapView } from './components/CareerRoadmapView.tsx';
import { CodingMentorView } from './components/CodingMentorView.tsx';
import { MockInterviewView } from './components/MockInterviewView.tsx';
import { PlacementPredictorView } from './components/PlacementPredictorView.tsx';
import { ProjectMentorView, StartupBuilderView } from './components/ProjectStartupView.tsx';
import { MentorPortalView } from './components/MentorPortalView.tsx';
import {
  CommandPaletteModal,
  PlanAndPrivacyModal,
  ProfileSetupModal,
} from './components/WorkspaceModals.tsx';
import { GlobalFocusBar } from './components/GlobalFocusBar.tsx';
import { PinkParticleOrb } from './components/PinkParticleOrb.tsx';
import { getModuleMotionPreset } from './utils/motion-presets.ts';

const LOCAL_STORAGE_KEY = 'careerverse_ai_workspace_v1';

const NAV_GROUPS: {
  group: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Core Workspace',
    items: [
      { id: 'overview', label: 'Daily Command', icon: LayoutDashboard },
      { id: 'applications', label: 'Job Applications', icon: Briefcase },
      { id: 'agents', label: 'Multi-Agent Chat', icon: MessageSquare },
      { id: 'spatial', label: '3D Spatial Studio', icon: Box },
    ],
  },
  {
    group: 'Study & Code',
    items: [
      { id: 'study', label: 'Study Assistant', icon: BookOpen },
      { id: 'coding', label: 'Coding Mentor', icon: Code2 },
    ],
  },
  {
    group: 'Career & Placement',
    items: [
      { id: 'resume', label: 'Resume & GitHub', icon: FileText },
      { id: 'career', label: 'Career Roadmap', icon: Compass },
      { id: 'interview', label: 'Mock Interviewer', icon: Mic },
      { id: 'placement', label: 'Placement Predictor', icon: TrendingUp },
    ],
  },
  {
    group: 'Builders & Cohort',
    items: [
      { id: 'project', label: 'Project Mentor', icon: Layers },
      { id: 'startup', label: 'Startup Builder', icon: Rocket },
      { id: 'mentor', label: 'Mentor Portal', icon: Users },
    ],
  },
];

const MODULE_LABELS: Record<ModuleId, string> = {
  overview: 'Daily Command',
  applications: 'Job Applications',
  spatial: '3D Spatial Studio',
  agents: 'Multi-Agent Chat',
  study: 'Study Assistant',
  resume: 'Resume & GitHub',
  career: 'Career Roadmap',
  coding: 'Coding Mentor',
  interview: 'Mock Interviewer',
  placement: 'Placement Predictor',
  project: 'Project Mentor',
  startup: 'Startup Builder',
  mentor: 'Mentor Portal',
};

function loadInitialWorkspace(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed?.profile && Array.isArray(parsed.skills)) {
        return ensureProductivityDefaults(parsed);
      }
    }
  } catch {
    // fallback to clean seed
  }
  return ensureProductivityDefaults(createSeedWorkspace());
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadInitialWorkspace());
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [orbEnabled, setOrbEnabled] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setPlanModalOpen(false);
        setProfileModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Dynamic SPA SEO: keep document title, canonical URL, and og:url synced
  useEffect(() => {
    const label = MODULE_LABELS[activeModule];
    document.title =
      activeModule === 'overview'
        ? 'CareerVerse AI – Student Career & Placement Workspace'
        : `${label} | CareerVerse AI`;

    const currentUrl = `${window.location.origin}${window.location.pathname}`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = currentUrl;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = currentUrl;
  }, [activeModule]);

  // Sync Firebase Authentication & Cloud SQL PostgreSQL workspace
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (user) {
        try {
          const res = await authFetch('/api/workspace');
          if (res.ok) {
            const cloudData = (await res.json()) as WorkspaceState;
            setWorkspace((prev) => {
              const hydrated = ensureProductivityDefaults(cloudData);
              return {
                ...hydrated,
                dailyTasks: prev.dailyTasks?.length ? prev.dailyTasks : hydrated.dailyTasks,
                applications: prev.applications?.length ? prev.applications : hydrated.applications,
                focusSessions: prev.focusSessions?.length
                  ? prev.focusSessions
                  : hydrated.focusSessions,
              };
            });
          }
        } catch (err) {
          console.error('Failed to hydrate Cloud SQL workspace:', err);
        }
      }
    });
    return () => unsub();
  }, []);

  // Persist workspace to localStorage continuously
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  const calculationInput = useMemo<PlacementCalculationInput>(() => {
    const latestResume = workspace.resumes[0];
    const resumeAgeDays = latestResume
      ? Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(latestResume.createdAt).getTime()) / (1000 * 60 * 60 * 24),
          ),
        )
      : 90;

    return {
      latestResumeAtsScore: latestResume?.atsScore ?? 0,
      resumeAgeDays,
      skills: workspace.skills,
      recentInterviewScores: [...workspace.interviews]
        .reverse()
        .map((i) => i.overallScore),
      codingQualityScores: workspace.codingSubmissions.map((c) => c.qualityScore),
      activeCodingDays30d: workspace.profile.activeCodingDays30d,
      projectQualityScores: workspace.projects.map((p) => p.qualityScore),
    };
  }, [workspace]);

  const placementReport = useMemo(
    () => calculateHeuristicPlacementScore(calculationInput),
    [calculationInput],
  );

  // Handlers wired end-to-end across Demo localStorage & Cloud SQL
  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing. You can continue locally or try again.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the Google Sign-In popup. Allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('This domain is not yet authorized in Firebase Authentication settings. Your workspace still saves locally.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In could not be completed.');
      }
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setWorkspace(loadInitialWorkspace());
  };

  const todayFocusMinutes = useMemo(
    () => computeTodayFocusMinutes(workspace.focusSessions ?? []),
    [workspace.focusSessions],
  );

  // Productivity CRUD handlers (Tasks, Applications, Focus Sessions, PKG Skills, Profile)
  const handleAddDailyTask = (title: string, priority: TaskPriority, category: TaskCategory) => {
    const next = createDailyTask({ title, priority, category });
    setWorkspace((prev) => ({
      ...prev,
      dailyTasks: [next, ...(prev.dailyTasks ?? [])],
    }));
  };

  const handleToggleDailyTask = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      dailyTasks: (prev.dailyTasks ?? []).map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t,
      ),
    }));
  };

  const handleDeleteDailyTask = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      dailyTasks: (prev.dailyTasks ?? []).filter((t) => t.id !== id),
    }));
  };

  const handleAddApplication = (app: JobApplication) => {
    setWorkspace((prev) => ({
      ...prev,
      applications: [app, ...(prev.applications ?? [])],
    }));
  };

  const handleUpdateApplicationStage = (id: string, stage: ApplicationStage) => {
    setWorkspace((prev) => ({
      ...prev,
      applications: (prev.applications ?? []).map((a) =>
        a.id === id ? { ...a, stage, updatedAt: new Date().toISOString() } : a,
      ),
    }));
  };

  const handleUpdateApplicationNotes = (id: string, notes: string) => {
    setWorkspace((prev) => ({
      ...prev,
      applications: (prev.applications ?? []).map((a) =>
        a.id === id ? { ...a, notes, updatedAt: new Date().toISOString() } : a,
      ),
    }));
  };

  const handleDeleteApplication = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      applications: (prev.applications ?? []).filter((a) => a.id !== id),
    }));
  };

  const handleCompleteFocusSession = useCallback(
    (durationMinutes: number, label: string) => {
      setWorkspace((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          activeCodingDays30d: Math.min(30, prev.profile.activeCodingDays30d + (durationMinutes >= 25 ? 1 : 0)),
        },
        focusSessions: [
          {
            id: `focus-${Date.now()}`,
            label,
            durationMinutes,
            module: activeModule,
            completedAt: new Date().toISOString(),
          },
          ...(prev.focusSessions ?? []),
        ],
      }));
    },
    [activeModule],
  );

  const handleAddSkill = (skillName: string, category: string, masteryScore: number) => {
    const score = Math.max(0, Math.min(100, Math.round(masteryScore)));
    setWorkspace((prev) => ({
      ...prev,
      skills: [
        ...prev.skills,
        {
          id: `sk-${Date.now()}`,
          skillName,
          category,
          masteryScore: score,
          isRoleRequired: true,
          lastEvidence: 'Added directly to Personal Knowledge Graph',
          updatedAt: new Date().toISOString(),
        },
      ],
    }));
  };

  const handleAdjustSkillMastery = (skillId: string, delta: number) => {
    setWorkspace((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === skillId
          ? {
              ...s,
              masteryScore: Math.max(0, Math.min(100, s.masteryScore + delta)),
              lastEvidence: `Manual skill check-in (${delta > 0 ? `+${delta}` : delta}%)`,
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    }));
  };

  const handleDeleteSkill = (skillId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.id !== skillId),
    }));
  };

  const handleDeleteMilestone = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m.id !== id),
    }));
  };

  const handleSaveProfile = (patch: {
    displayName: string;
    targetRole: string;
    githubUsername: string;
    dailyFocusGoalMin: number;
  }) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        displayName: patch.displayName,
        targetRole: patch.targetRole,
        githubUsername: patch.githubUsername,
        dailyFocusGoalMin: patch.dailyFocusGoalMin,
      },
    }));
    if (firebaseUser) {
      authFetch('/api/workspace/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: patch.displayName,
          targetRole: patch.targetRole,
          githubUsername: patch.githubUsername,
        }),
      }).catch(() => {});
    }
  };

  const handleStartCleanWorkspace = (params: {
    displayName: string;
    targetRole: string;
    githubUsername: string;
    dailyFocusGoalMin: number;
  }) => {
    const clean = createBlankPersonalWorkspace({
      ...params,
      email: firebaseUser?.email || workspace.profile.email,
    });
    setWorkspace(clean);
    setActiveModule('overview');
  };

  const handleRestoreSampleWorkspace = () => {
    setWorkspace(ensureProductivityDefaults(createSeedWorkspace()));
  };

  const handleApplyDeltas = (deltas: KnowledgeDelta[]) => {
    setWorkspace((prev) => ({
      ...prev,
      skills: applyKnowledgeDeltas(prev.skills, deltas),
    }));
  };

  const handleUpdateTargetRole = (targetRole: string) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: { ...prev.profile, targetRole },
    }));
    if (firebaseUser) {
      authFetch('/api/workspace/profile', {
        method: 'PATCH',
        body: JSON.stringify({ targetRole }),
      }).catch(() => {});
    }
  };

  const handleToggleMilestone = (id: string) => {
    const target = workspace.milestones.find((m) => m.id === id);
    if (!target) return;
    const nextStatus = target.status === 'DONE' ? 'TODO' : 'DONE';
    handleUpdateMilestoneStatus(id, nextStatus);
  };

  const handleUpdateMilestoneStatus = (id: string, status: RoadmapMilestone['status']) => {
    const target = workspace.milestones.find((m) => m.id === id);
    setWorkspace((prev) => {
      const milestones = prev.milestones.map((m) =>
        m.id === id ? { ...m, status } : m,
      );
      const skills =
        status === 'DONE' && target && target.status !== 'DONE'
          ? applyKnowledgeDeltas(prev.skills, [
              {
                skill: target.skillTag,
                delta: 4,
                evidence: `Completed roadmap milestone: ${target.title}`,
              },
            ])
          : prev.skills;
      return { ...prev, milestones, skills };
    });

    if (firebaseUser && !Number.isNaN(Number(id))) {
      authFetch(`/api/workspace/milestones/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }).catch(() => {});
    }
  };

  const handleAddDocument = (doc: StudyDocument) => {
    setWorkspace((prev) => ({
      ...prev,
      documents: [doc, ...prev.documents],
    }));
    if (firebaseUser) {
      authFetch('/api/workspace/documents', {
        method: 'POST',
        body: JSON.stringify({
          title: doc.title,
          fileType: doc.fileType,
          content: doc.content,
        }),
      }).catch(() => {});
    }
  };

  const handleAddFlashcards = (cards: Omit<FlashcardItem, 'id'>[]) => {
    setWorkspace((prev) => ({
      ...prev,
      flashcards: [
        ...prev.flashcards,
        ...cards.map((c, i) => ({ ...c, id: `fc-${Date.now()}-${i}` })),
      ],
    }));
  };

  const handleReviewFlashcard = (cardId: string, quality: number) => {
    setWorkspace((prev) => {
      const target = prev.flashcards.find((c) => c.id === cardId);
      if (!target) return prev;
      const nextSm2 = computeSM2Review(target, quality);
      const updatedCards = prev.flashcards.map((c) =>
        c.id === cardId ? { ...c, ...nextSm2 } : c,
      );
      const skillDelta = quality >= 4 ? 2 : quality < 3 ? -2 : 0;
      const updatedSkills =
        skillDelta !== 0
          ? applyKnowledgeDeltas(prev.skills, [
              {
                skill: target.topic,
                delta: skillDelta,
                evidence: `SM-2 Flashcard review rated ${quality}/5`,
              },
            ])
          : prev.skills;
      return { ...prev, flashcards: updatedCards, skills: updatedSkills };
    });

    if (firebaseUser && !Number.isNaN(Number(cardId))) {
      authFetch(`/api/workspace/flashcards/${cardId}/review`, {
        method: 'POST',
        body: JSON.stringify({ quality }),
      }).catch(() => {});
    }
  };

  const handleAddResumeVersion = (version: ResumeVersion) => {
    setWorkspace((prev) => ({
      ...prev,
      resumes: [version, ...prev.resumes],
      quota: { ...prev.quota, resumeScansUsed: prev.quota.resumeScansUsed + 1 },
    }));
  };

  const handleAddMilestones = (items: RoadmapMilestone[]) => {
    setWorkspace((prev) => ({
      ...prev,
      milestones: [...items, ...prev.milestones],
    }));
  };

  const handleAddSubmission = (sub: CodingSubmission) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        activeCodingDays30d: Math.min(30, prev.profile.activeCodingDays30d + 1),
      },
      codingSubmissions: [sub, ...prev.codingSubmissions],
    }));
  };

  const handleSaveInterview = (record: MockInterviewRecord) => {
    setWorkspace((prev) => ({
      ...prev,
      interviews: [record, ...prev.interviews],
      quota: { ...prev.quota, mockInterviewsUsed: prev.quota.mockInterviewsUsed + 1 },
    }));
  };

  const handleAddProject = (project: StudentProject) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
    }));
  };

  const handleAddStartup = (venture: StartupVenture) => {
    setWorkspace((prev) => ({
      ...prev,
      startups: [venture, ...prev.startups],
    }));
  };

  const handleAddMentorFeedback = (item: MentorFeedbackItem) => {
    setWorkspace((prev) => ({
      ...prev,
      mentorFeedback: [item, ...prev.mentorFeedback],
    }));
    if (firebaseUser) {
      authFetch('/api/workspace/mentor-feedback', {
        method: 'POST',
        body: JSON.stringify({
          mentorName: item.mentorName,
          studentName: item.studentName,
          note: item.note,
          assignedTask: item.assignedTask,
        }),
      }).catch(() => {});
    }
  };

  const handleAddCohortStudent = (student: CohortStudent) => {
    setWorkspace((prev) => ({
      ...prev,
      cohortStudents: [student, ...prev.cohortStudents],
    }));
  };

  const handleDeleteCohortStudent = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      cohortStudents: prev.cohortStudents.filter((s) => s.id !== id),
    }));
  };

  const handleUpdatePlanTier = (planTier: WorkspaceState['profile']['planTier']) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: { ...prev.profile, planTier },
    }));
    if (firebaseUser) {
      authFetch('/api/workspace/profile', {
        method: 'PATCH',
        body: JSON.stringify({ planTier }),
      }).catch(() => {});
    }
  };

  const handleEraseWorkspace = async () => {
    if (firebaseUser) {
      const res = await authFetch('/api/privacy/account', { method: 'DELETE' });
      if (res.ok) {
        await logOut();
      }
    }
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    setWorkspace(ensureProductivityDefaults(createSeedWorkspace()));
    setActiveModule('overview');
  };

  const handleExportGDPR = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), ...workspace }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'careerverse-ai-gdpr-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const navigateTo = (mod: ModuleId) => {
    setActiveModule(mod);
    setMobileNavOpen(false);
  };

  const isPro = workspace.profile.planTier === 'PRO';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0E1016]">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-5">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="font-display text-base font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0"
          >
            CareerVerse AI
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-5 px-3 py-4">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.group}>
              <p className="px-2.5 text-[11px] font-semibold tracking-wide text-[#8B8F9A]">
                {grp.group}
              </p>
              <div className="mt-1.5 space-y-0.5">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileHover={prefersReducedMotion ? undefined : { x: 4 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      onClick={() => navigateTo(item.id)}
                      className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'text-[#7CE3FF]'
                          : 'text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeSidebarIndicator"
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-[#7CE3FF]/12 ring-1 ring-[#7CE3FF]/25"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 shrink-0 ${
                          active ? 'text-[#7CE3FF]' : 'text-[#8B8F9A]'
                        }`}
                      />
                      <span className="relative z-10 truncate">{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Quota, Pink Motion Orb Toggle & GDPR Export */}
      <div className="border-t border-white/10 p-4 space-y-3">
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#F4F4F5]">
              {isPro ? 'Pro Plan' : 'Free Tier Quota'}
            </span>
            <span className="font-mono text-[#7CE3FF] tabular-nums">
              {isPro
                ? 'Unlimited'
                : `${workspace.quota.aiQueriesUsed}/${FREE_TIER_LIMITS.aiQueries} AI`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-[#7CE3FF]"
              initial={{ width: 0 }}
              animate={{
                width: isPro
                  ? '100%'
                  : `${Math.min(
                      100,
                      (workspace.quota.aiQueriesUsed / FREE_TIER_LIMITS.aiQueries) * 100,
                    )}%`,
              }}
              transition={{ type: 'spring', stiffness: 200, damping: 26 }}
            />
          </div>
          <p className="font-mono text-[11px] text-[#8B8F9A] tabular-nums">
            {isPro
              ? 'Unlimited Resumes · Unlimited Mocks'
              : `Resumes ${workspace.quota.resumeScansUsed}/${FREE_TIER_LIMITS.resumeScans} · Mocks ${workspace.quota.mockInterviewsUsed}/${FREE_TIER_LIMITS.mockInterviews}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOrbEnabled((prev) => !prev)}
          aria-pressed={orbEnabled}
          className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            orbEnabled
              ? 'border-[#FF6BB5]/40 bg-[#FF6BB5]/12 text-[#FF9AD5]'
              : 'border-white/10 bg-[#141821] text-[#8B8F9A] hover:text-[#F4F4F5]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <CircleDot className="h-3.5 w-3.5" />
            Pink Motion Orb
          </span>
          <span className="font-mono text-[11px]">{orbEnabled ? 'ON' : 'OFF'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPlanModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#7CE3FF]/40 hover:text-[#7CE3FF]"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Plan &amp; Privacy
          </button>
          <button
            type="button"
            onClick={handleExportGDPR}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-xs font-medium text-[#8B8F9A] transition-colors hover:border-white/25 hover:text-[#F4F4F5]"
          >
            <Download className="h-3.5 w-3.5" />
            GDPR JSON
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0C10] text-[#F4F4F5]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#0E1016] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 h-full w-64 max-w-[82vw] overflow-y-auto border-r border-white/10 bg-[#0E1016]">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb Left, Account / Primary Action Right */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/10 bg-[#0B0C10] px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden font-medium text-[#8B8F9A] sm:inline">CareerVerse AI</span>
              <span className="hidden text-white/20 sm:inline">/</span>
              <span className="truncate font-semibold text-[#F4F4F5]">
                {MODULE_LABELS[activeModule]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <GlobalFocusBar
              todayMinutes={todayFocusMinutes}
              dailyGoalMinutes={workspace.profile.dailyFocusGoalMin ?? 90}
              activeModuleLabel={MODULE_LABELS[activeModule]}
              onCompleteSession={handleCompleteFocusSession}
            />
            <button
              type="button"
              aria-label="Open command palette"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-white/10 bg-[#12151C] px-3 py-1.5 text-xs text-[#8B8F9A] transition-colors hover:border-[#7CE3FF]/45 hover:text-[#F4F4F5] sm:inline-flex whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5 text-[#7CE3FF]" />
              <span>Quick Jump</span>
              <span className="font-mono text-[11px] text-[#8B8F9A]">⌘K</span>
            </button>
            <button
              type="button"
              aria-label="Edit workspace profile"
              onClick={() => setProfileModalOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-white/10 bg-[#12151C] px-2.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#7CE3FF]/45 hover:text-[#7CE3FF] xl:inline-flex whitespace-nowrap shrink-0"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#7CE3FF]" />
              <span className="max-w-[120px] truncate">{workspace.profile.displayName}</span>
            </button>
            {!authLoading && firebaseUser ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#12151C] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:border-[#7CE3FF]/40 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Open profile settings"
                  onClick={() => setProfileModalOpen(true)}
                  className="hidden rounded-full ring-1 ring-white/15 hover:ring-[#7CE3FF]/60 sm:block xl:hidden"
                >
                  <img
                    src={STUDENT_AVATAR_URL}
                    alt={workspace.profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="cv-btn-3d inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              </div>
            )}
          </div>
        </header>

        {authError && (
          <div className="flex items-center justify-between gap-4 border-b border-rose-500/30 bg-rose-950/50 px-6 py-2 text-xs text-rose-200">
            <span>{authError}</span>
            <button
              type="button"
              aria-label="Dismiss sign-in notice"
              onClick={() => setAuthError(null)}
              className="rounded p-1 text-rose-200/80 hover:bg-rose-500/20 hover:text-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="cv-stage-3d mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {(() => {
            const preset = getModuleMotionPreset(activeModule);
            return (
              <motion.div
                key={activeModule}
                data-motion-preset={preset.label}
                initial={prefersReducedMotion ? { opacity: 1 } : preset.initial}
                animate={prefersReducedMotion ? { opacity: 1 } : preset.animate}
                transition={prefersReducedMotion ? { duration: 0 } : preset.transition}
                style={{ transformPerspective: 1200 }}
              >
                  {activeModule === 'overview' && (
                    <OverviewHub
                      workspace={workspace}
                      placementReport={placementReport}
                      onNavigate={navigateTo}
                      onToggleMilestone={handleToggleMilestone}
                      onOpenProfileSetup={() => setProfileModalOpen(true)}
                      onAddDailyTask={handleAddDailyTask}
                      onToggleDailyTask={handleToggleDailyTask}
                      onDeleteDailyTask={handleDeleteDailyTask}
                      onAddSkill={handleAddSkill}
                      onAdjustSkillMastery={handleAdjustSkillMastery}
                      onDeleteSkill={handleDeleteSkill}
                    />
                  )}

                  {activeModule === 'applications' && (
                    <ApplicationTrackerView
                      applications={workspace.applications ?? []}
                      onAddApplication={handleAddApplication}
                      onUpdateStage={handleUpdateApplicationStage}
                      onUpdateNotes={handleUpdateApplicationNotes}
                      onDeleteApplication={handleDeleteApplication}
                    />
                  )}

                  {activeModule === 'spatial' && (
                    <SpatialShowcaseView
                      workspace={workspace}
                      placementReport={placementReport}
                      onNavigate={navigateTo}
                    />
                  )}

                  {activeModule === 'agents' && (
                    <MultiAgentHub
                      workspace={workspace}
                      placementReport={placementReport}
                      onAppendMessage={(msg: AgentChatMessage) =>
                        setWorkspace((prev) => ({
                          ...prev,
                          agentMessages: [...prev.agentMessages, msg],
                        }))
                      }
                      onApplyDeltas={handleApplyDeltas}
                      onConsumeQuota={(key) =>
                        setWorkspace((prev) => ({
                          ...prev,
                          quota: { ...prev.quota, [key]: prev.quota[key] + 1 },
                        }))
                      }
                    />
                  )}

                  {activeModule === 'study' && (
                    <StudyAssistantView
                      workspace={workspace}
                      onAddDocument={handleAddDocument}
                      onAddFlashcards={handleAddFlashcards}
                      onReviewFlashcard={handleReviewFlashcard}
                      onApplyDeltas={handleApplyDeltas}
                    />
                  )}

                  {activeModule === 'resume' && (
                    <ResumeGithubView
                      workspace={workspace}
                      onAddResumeVersion={handleAddResumeVersion}
                      onApplyDeltas={handleApplyDeltas}
                    />
                  )}

                  {activeModule === 'career' && (
                    <CareerRoadmapView
                      workspace={workspace}
                      onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
                      onAddMilestones={handleAddMilestones}
                      onDeleteMilestone={handleDeleteMilestone}
                    />
                  )}

                  {activeModule === 'coding' && (
                    <CodingMentorView
                      workspace={workspace}
                      onAddSubmission={handleAddSubmission}
                      onApplyDeltas={handleApplyDeltas}
                    />
                  )}

                  {activeModule === 'interview' && (
                    <MockInterviewView
                      workspace={workspace}
                      onSaveInterview={handleSaveInterview}
                      onApplyDeltas={handleApplyDeltas}
                    />
                  )}

                  {activeModule === 'placement' && (
                    <PlacementPredictorView
                      workspace={workspace}
                      placementReport={placementReport}
                      calculationInput={calculationInput}
                    />
                  )}

                  {activeModule === 'project' && (
                    <ProjectMentorView
                      workspace={workspace}
                      onAddProject={handleAddProject}
                    />
                  )}

                  {activeModule === 'startup' && (
                    <StartupBuilderView
                      workspace={workspace}
                      onAddStartup={handleAddStartup}
                    />
                  )}

                  {activeModule === 'mentor' && (
                    <MentorPortalView
                      workspace={workspace}
                      onAddFeedback={handleAddMentorFeedback}
                      onAddCohortStudent={handleAddCohortStudent}
                      onDeleteCohortStudent={handleDeleteCohortStudent}
                    />
                  )}
                </motion.div>
              );
            })()}
        </main>
      </div>

      <CommandPaletteModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigateTo}
        onExportGDPR={handleExportGDPR}
        onOpenPlanModal={() => setPlanModalOpen(true)}
        onOpenProfileModal={() => setProfileModalOpen(true)}
      />

      <ProfileSetupModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={workspace.profile}
        onSaveProfile={handleSaveProfile}
        onStartCleanWorkspace={handleStartCleanWorkspace}
        onRestoreSampleWorkspace={handleRestoreSampleWorkspace}
      />

      <PlanAndPrivacyModal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        workspace={workspace}
        isSignedIn={Boolean(firebaseUser)}
        onUpdatePlanTier={handleUpdatePlanTier}
        onExportGDPR={handleExportGDPR}
        onEraseWorkspace={handleEraseWorkspace}
      />

      <PinkParticleOrb enabled={orbEnabled} />
    </div>
  );
}
