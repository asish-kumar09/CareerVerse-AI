import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Command,
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { getWorkspaceAccessSummary } from '../utils/onboarding-billing.ts';
import type { ModuleId, UserProfile, WorkspaceState } from '../types/careerverse.ts';
import { TiltCard3D } from './TiltCard3D.tsx';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  keywords: string;
  run: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (mod: ModuleId) => void;
  onExportGDPR: () => void;
  onOpenPlanModal: () => void;
  onOpenProfileModal: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onNavigate,
  onExportGDPR,
  onOpenPlanModal,
  onOpenProfileModal,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const commands: CommandItem[] = [
    {
      id: 'nav-overview',
      label: 'Daily Command Center & Knowledge Graph',
      section: 'Workspace',
      keywords: 'home dashboard pkg skills tasks focus',
      run: () => onNavigate('overview'),
    },
    {
      id: 'nav-applications',
      label: 'Job & Internship Application Pipeline (Kanban + CSV)',
      section: 'Career',
      keywords: 'jobs applications tracker internship interviews offers kanban csv',
      run: () => onNavigate('applications'),
    },
    {
      id: 'nav-spatial',
      label: '3D Spatial Studio & Knowledge Explorer',
      section: '3D View',
      keywords: '3d threejs webgl scroll orbital studio',
      run: () => onNavigate('spatial'),
    },
    {
      id: 'nav-agents',
      label: 'Multi-Agent Hub (Auto-Routed AI Chat)',
      section: 'Agents',
      keywords: 'chat multi-agent orchestrator study coding career',
      run: () => onNavigate('agents'),
    },
    {
      id: 'nav-study',
      label: 'Study Assistant — PDF/DOCX RAG, Concept Map & SM-2 Flashcards',
      section: 'Learning',
      keywords: 'rag pdf notes flashcards quiz concept map mindmap',
      run: () => onNavigate('study'),
    },
    {
      id: 'nav-coding',
      label: 'Coding Mentor — Static Analysis & Socratic Hints',
      section: 'Engineering',
      keywords: 'code review algorithm complexity debugging big o',
      run: () => onNavigate('coding'),
    },
    {
      id: 'nav-resume',
      label: 'Resume & GitHub Cross-Verification ATS Analyzer',
      section: 'Career',
      keywords: 'ats resume github audit star bullets cv',
      run: () => onNavigate('resume'),
    },
    {
      id: 'nav-career',
      label: 'Career Coach — Skill Gap Matrix & Kanban Roadmap',
      section: 'Career',
      keywords: 'roadmap milestones kanban skill gap coach',
      run: () => onNavigate('career'),
    },
    {
      id: 'nav-interview',
      label: 'Voice & Text Mock Interviewer (STAR & Rubric)',
      section: 'Practice',
      keywords: 'interview voice microphone star rubric',
      run: () => onNavigate('interview'),
    },
    {
      id: 'nav-placement',
      label: 'Placement Readiness Predictor & Weekly Action Plan',
      section: 'Analytics',
      keywords: 'placement readiness faang startup score probability',
      run: () => onNavigate('placement'),
    },
    {
      id: 'nav-project',
      label: 'Project Mentor — Market Gap, ERD, SQL DDL & README',
      section: 'Portfolio',
      keywords: 'project erd sql schema readme blueprint',
      run: () => onNavigate('project'),
    },
    {
      id: 'nav-startup',
      label: 'Startup Builder — Tarpit, CAC/LTV, MoSCoW & Pitch Deck',
      section: 'Venture',
      keywords: 'startup pitch deck saas pricing cac ltv moscow',
      run: () => onNavigate('startup'),
    },
    {
      id: 'nav-mentor',
      label: 'Mentor Portal & Weekly Focus Check-in',
      section: 'Wellbeing',
      keywords: 'mentor burnout pomodoro habit energy',
      run: () => onNavigate('mentor'),
    },
    {
      id: 'act-profile',
      label: 'Personalize Profile & Workspace Setup (Start Fresh)',
      section: 'Account',
      keywords: 'profile name github setup clean blank personal workspace',
      run: () => onOpenProfileModal(),
    },
    {
      id: 'act-plan',
      label: 'Free Forever Access, Usage Activity & GDPR Privacy',
      section: 'Account',
      keywords: 'free unlimited access privacy gdpr export erase usage',
      run: () => onOpenPlanModal(),
    },
    {
      id: 'act-gdpr',
      label: 'Export Full Workspace Backup (JSON)',
      section: 'Privacy',
      keywords: 'gdpr export download backup json',
      run: () => onExportGDPR(),
    },
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? commands.filter(
        (c) =>
          c.label.toLowerCase().includes(q) ||
          c.section.toLowerCase().includes(q) ||
          c.keywords.toLowerCase().includes(q),
      )
    : commands;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0F1419]/55 px-4 pt-20"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E6ED] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[#E2E6ED] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <input
                type="text"
                autoFocus
                aria-label="Search modules and workspace commands"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to module or action (e.g., Applications, Profile, Kanban)..."
                className="flex-1 bg-transparent text-sm text-[#0F1419] placeholder:text-[#8A94A6] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close command palette"
                onClick={onClose}
                className="rounded-md p-1 text-[#525C6A] hover:bg-[#F1F3F7] hover:text-[#0F1419]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#525C6A]">
                  No matching modules or commands found.
                </p>
              ) : (
                filtered.map((cmd) => (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => {
                      cmd.run();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-[#EEF2FF] hover:text-[#1D4ED8]"
                  >
                    <span className="font-medium text-[#0F1419]">{cmd.label}</span>
                    <span className="font-mono text-[11px] text-[#525C6A]">{cmd.section}</span>
                  </button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E6ED] bg-[#F8F9FB] px-4 py-2 text-[11px] text-[#525C6A]">
              <span className="inline-flex items-center gap-1">
                <Command className="h-3 w-3 text-[#1D4ED8]" />
                Press Cmd+K / Ctrl+K anytime
              </span>
              <span>Esc to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface ProfileSetupModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onSaveProfile: (patch: {
    displayName: string;
    targetRole: string;
    githubUsername: string;
    dailyFocusGoalMin: number;
  }) => void;
  onStartCleanWorkspace: (params: {
    displayName: string;
    targetRole: string;
    githubUsername: string;
    dailyFocusGoalMin: number;
  }) => void;
  onRestoreSampleWorkspace: () => void;
}

export const ProfileSetupModal: React.FC<ProfileSetupModalProps> = ({
  open,
  onClose,
  profile,
  onSaveProfile,
  onStartCleanWorkspace,
  onRestoreSampleWorkspace,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [targetRole, setTargetRole] = useState(profile.targetRole);
  const [githubUsername, setGithubUsername] = useState(profile.githubUsername);
  const [dailyFocusGoalMin, setDailyFocusGoalMin] = useState(profile.dailyFocusGoalMin ?? 90);
  const [confirmClean, setConfirmClean] = useState(false);

  useEffect(() => {
    if (open) {
      setDisplayName(profile.displayName);
      setTargetRole(profile.targetRole);
      setGithubUsername(profile.githubUsername);
      setDailyFocusGoalMin(profile.dailyFocusGoalMin ?? 90);
      setConfirmClean(false);
    }
  }, [open, profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    onSaveProfile({
      displayName: displayName.trim(),
      targetRole: targetRole.trim() || 'Software Engineer',
      githubUsername: githubUsername.trim(),
      dailyFocusGoalMin: Math.max(15, Math.min(480, Number(dailyFocusGoalMin) || 90)),
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Personalize Workspace Profile"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1419]/55 p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-lg space-y-5 rounded-xl border border-[#E2E6ED] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E2E6ED] pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F1419]">
                  Personalize Your Workspace
                </h2>
                <p className="mt-0.5 text-xs text-[#525C6A]">
                  Set your real name, target role, GitHub handle, and daily deep-work goal.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close profile settings"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#525C6A] hover:bg-[#F1F3F7] hover:text-[#0F1419]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1419]" htmlFor="prof-name">
                    Your Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Asish Kumar"
                    className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F1419]" htmlFor="prof-github">
                    GitHub Username
                  </label>
                  <input
                    id="prof-github"
                    type="text"
                    value={githubUsername}
                    onChange={(e) => setGithubUsername(e.target.value)}
                    placeholder="e.g., octocat"
                    className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0F1419]" htmlFor="prof-role">
                    Target Role
                  </label>
                  <input
                    id="prof-role"
                    type="text"
                    required
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g., Full-Stack Software Engineer"
                    className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F1419]" htmlFor="prof-goal">
                    Daily Focus Goal (min)
                  </label>
                  <input
                    id="prof-goal"
                    type="number"
                    min={15}
                    max={480}
                    step={15}
                    value={dailyFocusGoalMin}
                    onChange={(e) => setDailyFocusGoalMin(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-3 py-2 font-mono text-sm text-[#0F1419] tabular-nums focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#CBD3DF] bg-white px-3.5 py-2 text-xs font-medium text-[#525C6A] hover:text-[#0F1419]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cv-btn-3d inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Save Profile
                </button>
              </div>
            </form>

            <div className="space-y-3 border-t border-[#E2E6ED] pt-4">
              <p className="text-xs font-semibold text-[#0F1419]">Workspace Data Mode</p>
              <p className="text-xs text-[#525C6A]">
                Clear pre-loaded sample tasks, resumes, and applications to run your own clean personal workspace from scratch.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {!confirmClean ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClean(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-[#EEF2FF] px-3.5 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#E0E7FF]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Start Clean Personal Workspace
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClean(false)}
                      className="rounded-lg border border-[#CBD3DF] px-3 py-1.5 text-xs text-[#525C6A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onStartCleanWorkspace({
                          displayName: displayName.trim() || 'My Workspace',
                          targetRole: targetRole.trim() || 'Software Engineer',
                          githubUsername: githubUsername.trim(),
                          dailyFocusGoalMin: Math.max(15, Number(dailyFocusGoalMin) || 90),
                        });
                        onClose();
                      }}
                      className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Confirm Clean Start
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onRestoreSampleWorkspace();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#525C6A] hover:text-[#0F1419]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Load Starter Examples
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface PlanAndPrivacyModalProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceState;
  isSignedIn: boolean;
  onExportGDPR: () => void;
  onEraseWorkspace: () => Promise<void>;
}

export const PlanAndPrivacyModal: React.FC<PlanAndPrivacyModalProps> = ({
  open,
  onClose,
  workspace,
  isSignedIn,
  onExportGDPR,
  onEraseWorkspace,
}) => {
  const [confirmErase, setConfirmErase] = useState(false);
  const [erasing, setErasing] = useState(false);
  const access = getWorkspaceAccessSummary();

  useEffect(() => {
    if (!open) {
      setConfirmErase(false);
    }
  }, [open]);

  const handleConfirmErase = async () => {
    setErasing(true);
    try {
      await onEraseWorkspace();
      setConfirmErase(false);
      onClose();
    } finally {
      setErasing(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Account Access & Privacy Controls"
          data-testid="account-privacy-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1419]/55 p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-xl border border-[#E2E6ED] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E2E6ED] pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F1419]">
                  Account Access &amp; Privacy
                </h2>
                <p className="mt-0.5 text-xs text-[#525C6A]">
                  CareerVerse AI is 100% free with unlimited access and full GDPR data portability.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close account and privacy dialog"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#525C6A] hover:bg-[#F1F3F7] hover:text-[#0F1419]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <TiltCard3D
              variant="float-depth"
              maxTilt={3}
              className="rounded-xl !border-[#1D4ED8]/30 !bg-[#F8FAFF] p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-[#0F1419]">
                  {access.label} · Unlimited Access
                </h3>
                <span className="font-mono text-base font-bold text-[#1D4ED8]">
                  {access.priceDisplay} / forever
                </span>
              </div>
              <p className="mt-1 text-xs text-[#525C6A]">{access.summary}</p>
              <ul className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#0F1419] sm:grid-cols-2">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                  Unlimited AI &amp; Voice Mock rounds
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                  Unlimited Resume &amp; GitHub audits
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                  {access.maxUploadMb}MB study document uploads
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                  No credit card or paywall lockouts
                </li>
              </ul>
            </TiltCard3D>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F1419]">
                Your Workspace Activity (Unlimited · No Caps)
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-3">
                  <p className="text-[11px] text-[#525C6A]">AI Queries</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#0F1419] tabular-nums">
                    {workspace.quota.aiQueriesUsed}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-3">
                  <p className="text-[11px] text-[#525C6A]">Resume Audits</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#0F1419] tabular-nums">
                    {workspace.quota.resumeScansUsed}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-3">
                  <p className="text-[11px] text-[#525C6A]">Mock Interviews</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#0F1419] tabular-nums">
                    {workspace.quota.mockInterviewsUsed}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-3">
                  <p className="text-[11px] text-[#525C6A]">Quizzes Built</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#0F1419] tabular-nums">
                    {workspace.quota.quizGenerationsUsed}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-[#E2E6ED] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525C6A]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0F1419]">
                  <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
                  GDPR Data Portability &amp; Erasure
                </span>
                <span className="font-mono text-[11px] text-[#525C6A]">
                  Private PostgreSQL account
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onExportGDPR}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3.5 py-2 text-xs font-medium text-[#0F1419] hover:border-[#0F1419]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Full Archive (JSON)
                </button>

                {!confirmErase ? (
                  <button
                    type="button"
                    onClick={() => setConfirmErase(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isSignedIn ? 'Erase Cloud Account Data' : 'Reset Local Workspace'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmErase(false)}
                      className="rounded-lg border border-[#CBD3DF] px-3 py-1.5 text-xs font-medium text-[#525C6A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={erasing}
                      onClick={handleConfirmErase}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {erasing ? 'Erasing...' : 'Confirm Permanent Erase'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
