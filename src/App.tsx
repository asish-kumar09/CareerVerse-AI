import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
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
  Loader2,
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
import {
  auth,
  authFetch,
  fetchServerSession,
  logOut,
  type AppAuthUser,
} from './lib/firebase.ts';
import { createSeedWorkspace } from './data/seedWorkspace.ts';
import {
  applyKnowledgeDeltas,
  calculateHeuristicPlacementScore,
  computeSM2Review,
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
import { LandingHomePage } from './components/LandingHomePage.tsx';
import { AuthGateModal } from './components/AuthGateModal.tsx';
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
import { FirstRunOnboardingModal } from './components/WorkspaceOnboardingExperience.tsx';
import { getModuleMotionPreset } from './utils/motion-presets.ts';
import {
  createDefaultJourneyMeta,
  type UserJourneyMeta,
} from './utils/onboarding-billing.ts';

const STORAGE_PREFIX = 'careerverse_ai_ws_v2_';
const JOURNEY_PREFIX = 'careerverse_ai_journey_v1_';

const NAV_GROUPS: {
  group: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: '01 · Daily Execution',
    items: [
      { id: 'overview', label: 'Daily Command', icon: LayoutDashboard },
      { id: 'applications', label: 'Job Applications', icon: Briefcase },
      { id: 'agents', label: 'Multi-Agent Chat', icon: MessageSquare },
      { id: 'spatial', label: '3D Spatial Studio', icon: Box },
    ],
  },
  {
    group: '02 · Learn & Practice',
    items: [
      { id: 'study', label: 'Study Assistant', icon: BookOpen },
      { id: 'coding', label: 'Coding Mentor', icon: Code2 },
    ],
  },
  {
    group: '03 · Career Proof',
    items: [
      { id: 'resume', label: 'Resume & GitHub', icon: FileText },
      { id: 'career', label: 'Career Roadmap', icon: Compass },
      { id: 'interview', label: 'Mock Interviewer', icon: Mic },
      { id: 'placement', label: 'Placement Predictor', icon: TrendingUp },
    ],
  },
  {
    group: '04 · Builders & Cohort',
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

function readUserLocalCache(uid: string): WorkspaceState | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceState;
    if (parsed?.profile && Array.isArray(parsed.skills)) {
      return ensureProductivityDefaults(parsed);
    }
  } catch {
    // ignore corrupted cache
  }
  return null;
}

function readUserJourneyMeta(uid: string): UserJourneyMeta | null {
  try {
    const raw = window.localStorage.getItem(`${JOURNEY_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserJourneyMeta;
    if (typeof parsed?.visitCount === 'number' && parsed?.lastModule) {
      return parsed;
    }
  } catch {
    // ignore corrupted journey meta
  }
  return null;
}

function saveUserJourneyMeta(uid: string, meta: UserJourneyMeta) {
  try {
    window.localStorage.setItem(`${JOURNEY_PREFIX}${uid}`, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<AppAuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('signup');

  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    ensureProductivityDefaults(createSeedWorkspace()),
  );
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [journeyMeta, setJourneyMeta] = useState<UserJourneyMeta>(() =>
    createDefaultJourneyMeta(false),
  );
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [orbEnabled, setOrbEnabled] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const hydrateUserWorkspace = useCallback(async (user: AppAuthUser) => {
    setWorkspaceLoading(true);
    const localCached = readUserLocalCache(user.uid);
    try {
      const res = await authFetch('/api/workspace');
      if (res.ok) {
        const cloudData = (await res.json()) as WorkspaceState;
        const hydrated = ensureProductivityDefaults(cloudData);
        setWorkspace({
          ...hydrated,
          profile: {
            ...hydrated.profile,
            displayName: hydrated.profile.displayName || user.displayName,
            email: hydrated.profile.email || user.email,
            targetRole: hydrated.profile.targetRole || user.targetRole || 'Backend Software Engineer',
          },
          dailyTasks: localCached?.dailyTasks?.length ? localCached.dailyTasks : hydrated.dailyTasks,
          applications: localCached?.applications?.length
            ? localCached.applications
            : hydrated.applications,
          focusSessions: localCached?.focusSessions?.length
            ? localCached.focusSessions
            : hydrated.focusSessions,
        });
      } else if (localCached) {
        setWorkspace(localCached);
      }
    } catch (err) {
      console.error('Failed to load Cloud SQL workspace:', err);
      if (localCached) setWorkspace(localCached);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  // Resolve initial authentication state (Firebase Google OR CareerVerse HttpOnly session)
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        const mapped: AppAuthUser = {
          uid: fbUser.uid,
          email: fbUser.email || 'student@careerverse.ai',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
          provider: 'firebase',
        };
        setCurrentUser(mapped);
        setAuthLoading(false);
        await hydrateUserWorkspace(mapped);
        return;
      }

      // Check server session cookie (for email/password accounts)
      const sessionUser = await fetchServerSession();
      if (!active) return;
      if (sessionUser) {
        setCurrentUser(sessionUser);
        setAuthLoading(false);
        const existingJourney = readUserJourneyMeta(sessionUser.uid);
        if (existingJourney) {
          const continued: UserJourneyMeta = {
            ...existingJourney,
            visitCount: existingJourney.visitCount + 1,
            lastActiveAt: new Date().toISOString(),
          };
          setJourneyMeta(continued);
          saveUserJourneyMeta(sessionUser.uid, continued);
        } else {
          const returningDefault = createDefaultJourneyMeta(false);
          setJourneyMeta(returningDefault);
          saveUserJourneyMeta(sessionUser.uid, returningDefault);
        }
        await hydrateUserWorkspace(sessionUser);
      } else {
        setCurrentUser(null);
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [hydrateUserWorkspace]);

  // Persist user-scoped workspace cache only while authenticated
  useEffect(() => {
    if (!currentUser) return;
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${currentUser.uid}`, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace, currentUser]);

  // Global Cmd+K / Ctrl+K shortcut only when authenticated
  useEffect(() => {
    if (!currentUser) return;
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
  }, [currentUser]);

  // Dynamic SPA SEO title sync
  useEffect(() => {
    if (!currentUser) {
      document.title = 'CareerVerse AI – Student Career & Placement Workspace';
      return;
    }
    const label = MODULE_LABELS[activeModule];
    document.title = `${label} | CareerVerse AI`;
  }, [activeModule, currentUser]);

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
      recentInterviewScores: [...workspace.interviews].reverse().map((i) => i.overallScore),
      codingQualityScores: workspace.codingSubmissions.map((c) => c.qualityScore),
      activeCodingDays30d: workspace.profile.activeCodingDays30d,
      projectQualityScores: workspace.projects.map((p) => p.qualityScore),
    };
  }, [workspace]);

  const placementReport = useMemo(
    () => calculateHeuristicPlacementScore(calculationInput),
    [calculationInput],
  );

  const todayFocusMinutes = useMemo(
    () => computeTodayFocusMinutes(workspace.focusSessions ?? []),
    [workspace.focusSessions],
  );

  const handleOpenAuth = (mode: 'login' | 'signup') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = async (user: AppAuthUser, isNewSignup: boolean) => {
    setAuthModalOpen(false);
    setCurrentUser(user);
    const existingJourney = readUserJourneyMeta(user.uid);
    if (isNewSignup && !existingJourney) {
      const freshMeta = createDefaultJourneyMeta(true);
      setJourneyMeta(freshMeta);
      saveUserJourneyMeta(user.uid, freshMeta);
      setActiveModule('overview');
      await hydrateUserWorkspace(user);
      setOnboardingModalOpen(true);
      return;
    }

    const continuedMeta: UserJourneyMeta = existingJourney
      ? {
          ...existingJourney,
          onboardingCompleted: true,
          visitCount: existingJourney.visitCount + 1,
          lastActiveAt: new Date().toISOString(),
        }
      : {
          ...createDefaultJourneyMeta(false),
          visitCount: 2,
        };
    setJourneyMeta(continuedMeta);
    saveUserJourneyMeta(user.uid, continuedMeta);
    setActiveModule('overview');
    setOnboardingModalOpen(false);
    await hydrateUserWorkspace(user);
  };

  const handleCompleteOnboarding = (opts: {
    targetRole: string;
    dailyFocusGoalMin: number;
    startClean: boolean;
    firstModule: ModuleId;
  }) => {
    if (opts.startClean) {
      handleStartCleanWorkspace({
        displayName: workspace.profile.displayName || currentUser?.displayName || 'My Workspace',
        targetRole: opts.targetRole,
        githubUsername: workspace.profile.githubUsername || '',
        dailyFocusGoalMin: opts.dailyFocusGoalMin,
      });
    } else {
      handleSaveProfile({
        displayName: workspace.profile.displayName || currentUser?.displayName || 'My Workspace',
        targetRole: opts.targetRole,
        githubUsername: workspace.profile.githubUsername || '',
        dailyFocusGoalMin: opts.dailyFocusGoalMin,
      });
    }
    const nextMeta: UserJourneyMeta = {
      ...journeyMeta,
      onboardingCompleted: true,
      lastModule: opts.firstModule,
      lastActiveAt: new Date().toISOString(),
    };
    setJourneyMeta(nextMeta);
    if (currentUser) saveUserJourneyMeta(currentUser.uid, nextMeta);
    setOnboardingModalOpen(false);
    setActiveModule(opts.firstModule);
  };

  const handleDismissOnboarding = () => {
    const nextMeta: UserJourneyMeta = {
      ...journeyMeta,
      onboardingCompleted: true,
      lastActiveAt: new Date().toISOString(),
    };
    setJourneyMeta(nextMeta);
    if (currentUser) saveUserJourneyMeta(currentUser.uid, nextMeta);
    setOnboardingModalOpen(false);
  };

  const handleDismissGuideBanner = () => {
    const nextMeta: UserJourneyMeta = {
      ...journeyMeta,
      guideDismissed: true,
      visitCount: Math.max(2, journeyMeta.visitCount),
      lastActiveAt: new Date().toISOString(),
    };
    setJourneyMeta(nextMeta);
    if (currentUser) saveUserJourneyMeta(currentUser.uid, nextMeta);
  };

  const handleSignOut = async () => {
    await logOut();
    setCurrentUser(null);
    setActiveModule('overview');
    setOnboardingModalOpen(false);
    setMobileNavOpen(false);
    setCommandOpen(false);
    setPlanModalOpen(false);
    setProfileModalOpen(false);
    setWorkspace(ensureProductivityDefaults(createSeedWorkspace()));
  };

  // ---- Workspace Productivity & Cloud SQL Handlers ----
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
          activeCodingDays30d: Math.min(
            30,
            prev.profile.activeCodingDays30d + (durationMinutes >= 25 ? 1 : 0),
          ),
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
    if (currentUser) {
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
      email: currentUser?.email || workspace.profile.email,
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

  const handleToggleMilestone = (id: string) => {
    const target = workspace.milestones.find((m) => m.id === id);
    if (!target) return;
    handleUpdateMilestoneStatus(id, target.status === 'DONE' ? 'TODO' : 'DONE');
  };

  const handleUpdateMilestoneStatus = (id: string, status: RoadmapMilestone['status']) => {
    const target = workspace.milestones.find((m) => m.id === id);
    setWorkspace((prev) => {
      const milestones = prev.milestones.map((m) => (m.id === id ? { ...m, status } : m));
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

    if (currentUser && !Number.isNaN(Number(id))) {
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
    if (currentUser) {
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

    if (currentUser && !Number.isNaN(Number(cardId))) {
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
    if (currentUser) {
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

  const handleEraseWorkspace = async () => {
    if (currentUser) {
      const res = await authFetch('/api/privacy/account', { method: 'DELETE' });
      if (res.ok) {
        window.localStorage.removeItem(`${STORAGE_PREFIX}${currentUser.uid}`);
        await handleSignOut();
      }
    }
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
    if (currentUser) {
      const nextMeta: UserJourneyMeta = {
        ...journeyMeta,
        lastModule: mod,
        lastActiveAt: new Date().toISOString(),
      };
      setJourneyMeta(nextMeta);
      saveUserJourneyMeta(currentUser.uid, nextMeta);
    }
  };

  // ---- STRICT AUTH GATE: Unauthenticated visitors see ONLY the Public Home Page + Auth Modal ----
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB] text-[#0F1419]">
        <div className="flex items-center gap-3 text-sm font-medium text-[#525C6A]">
          <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
          <span>Loading CareerVerse AI</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LandingHomePage onOpenAuth={handleOpenAuth} />
        <AuthGateModal
          open={authModalOpen}
          mode={authModalMode}
          onModeChange={setAuthModalMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      </>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-[#E2E6ED] px-5">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="font-display text-lg font-semibold tracking-tight text-[#0F1419] whitespace-nowrap shrink-0"
          >
            CareerVerse AI
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-[#525C6A] hover:bg-[#F1F3F7] hover:text-[#0F1419] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-3 px-3 py-2.5">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.group}>
              <p className="px-2.5 text-[11px] font-semibold text-[#525C6A]">{grp.group}</p>
              <div className="mt-1 space-y-0.5">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#EEF2FF] text-[#1D4ED8]'
                          : 'text-[#525C6A] hover:bg-[#F1F3F7] hover:text-[#0F1419]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#1D4ED8]' : 'text-[#738092]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Free Forever Status, Pink Motion Orb Toggle & GDPR Privacy/Export */}
      <div className="space-y-2 border-t border-[#E2E6ED] p-3">
        <div
          data-testid="sidebar-free-status"
          className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-2.5 py-2 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#0F1419]">Free Forever</span>
            <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
              Unlimited · $0
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-[#525C6A] tabular-nums">
            AI {workspace.quota.aiQueriesUsed} · Resumes {workspace.quota.resumeScansUsed} · Mocks{' '}
            {workspace.quota.mockInterviewsUsed}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOrbEnabled((prev) => !prev)}
          aria-pressed={orbEnabled}
          className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            orbEnabled
              ? 'border-pink-300 bg-pink-50 text-pink-800'
              : 'border-[#E2E6ED] bg-[#F8F9FB] text-[#525C6A] hover:border-[#CBD3DF] hover:text-[#0F1419]'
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
            data-testid="sidebar-privacy-btn"
            onClick={() => setPlanModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#0F1419] transition-colors hover:border-[#CBD3DF] hover:bg-[#F1F3F7] whitespace-nowrap"
          >
            <Settings2 className="h-3.5 w-3.5 shrink-0" />
            Privacy
          </button>
          <button
            type="button"
            onClick={handleExportGDPR}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#525C6A] transition-colors hover:border-[#CBD3DF] hover:text-[#0F1419] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            Export
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-testid="authenticated-workspace"
      className="flex min-h-screen bg-[#F8F9FB] text-[#0F1419]"
    >
      {/* Desktop Architectural Rail */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E2E6ED] bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F1419]/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 h-full w-64 max-w-[82vw] overflow-y-auto border-r border-[#E2E6ED] bg-white">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Crisp Architectural Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E2E6ED] bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-[#525C6A] hover:bg-[#F1F3F7] hover:text-[#0F1419] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden font-medium text-[#525C6A] sm:inline">CareerVerse AI</span>
              <span className="hidden text-[#CBD3DF] sm:inline">/</span>
              <span className="truncate font-semibold text-[#0F1419]">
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
              className="hidden items-center gap-2 rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-1.5 text-xs text-[#525C6A] transition-colors hover:border-[#CBD3DF] hover:text-[#0F1419] sm:inline-flex whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>Quick Jump</span>
              <span className="font-mono text-[11px] text-[#738092]">⌘K</span>
            </button>
            <button
              type="button"
              aria-label="Edit workspace profile"
              onClick={() => setProfileModalOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-[#E2E6ED] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F1419] transition-colors hover:border-[#CBD3DF] hover:bg-[#F8F9FB] xl:inline-flex whitespace-nowrap shrink-0"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span className="max-w-[130px] truncate">
                {workspace.profile.displayName || currentUser.displayName}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F1419] transition-colors hover:border-[#0F1419] hover:bg-[#F8F9FB] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {workspaceLoading ? (
            <div className="flex items-center justify-center py-24 text-sm text-[#525C6A]">
              <Loader2 className="mr-2.5 h-4 w-4 animate-spin text-[#1D4ED8]" />
              Syncing your workspace from PostgreSQL...
            </div>
          ) : (
            (() => {
              const preset = getModuleMotionPreset(activeModule);
              return (
                <motion.div
                  key={activeModule}
                  data-motion-preset={preset.label}
                  initial={prefersReducedMotion ? { opacity: 1 } : preset.initial}
                  animate={prefersReducedMotion ? { opacity: 1 } : preset.animate}
                  transition={prefersReducedMotion ? { duration: 0 } : preset.transition}
                >
                  {activeModule === 'overview' && (
                    <OverviewHub
                      workspace={workspace}
                      placementReport={placementReport}
                      journeyMeta={journeyMeta}
                      onNavigate={navigateTo}
                      onToggleMilestone={handleToggleMilestone}
                      onOpenProfileSetup={() => setProfileModalOpen(true)}
                      onOpenGuideModal={() => setOnboardingModalOpen(true)}
                      onDismissGuide={handleDismissGuideBanner}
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
            })()
          )}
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
        isSignedIn={Boolean(currentUser)}
        onExportGDPR={handleExportGDPR}
        onEraseWorkspace={handleEraseWorkspace}
      />

      <FirstRunOnboardingModal
        open={onboardingModalOpen}
        profile={workspace.profile}
        onComplete={handleCompleteOnboarding}
        onDismiss={handleDismissOnboarding}
      />

      <PinkParticleOrb enabled={orbEnabled} />
    </div>
  );
}
