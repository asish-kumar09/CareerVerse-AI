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
import { FREE_TIER_LIMITS } from '../utils/careerverse-engine.ts';
import type { ModuleId, PlanTier, UserProfile, WorkspaceState } from '../types/careerverse.ts';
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
      label: 'Manage Plan Quota (Free vs Pro) & Privacy Controls',
      section: 'Account',
      keywords: 'billing pro plan quota upgrade privacy gdpr erase',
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
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -22, scale: 0.94, rotateX: 9 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: -14, scale: 0.96, rotateX: -5 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            style={{ transformPerspective: 1000 }}
            className="cv-surface-3d w-full max-w-lg overflow-hidden rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[#7CE3FF]" />
              <input
                type="text"
                autoFocus
                aria-label="Search modules and workspace commands"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to module or action (e.g., Applications, Profile, Kanban)..."
                className="flex-1 bg-transparent text-sm text-[#F4F4F5] placeholder:text-[#8B8F9A] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close command palette"
                onClick={onClose}
                className="rounded-md p-1 text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#8B8F9A]">
                  No matching modules or commands found.
                </p>
              ) : (
                filtered.map((cmd, idx) => (
                  <motion.button
                    key={cmd.id}
                    type="button"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(idx * 0.015, 0.16), duration: 0.16 }}
                    whileHover={{ x: 4 }}
                    onClick={() => {
                      cmd.run();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-[#7CE3FF]/10 hover:text-[#7CE3FF]"
                  >
                    <span className="font-medium text-[#F4F4F5]">{cmd.label}</span>
                    <span className="font-mono text-[11px] text-[#8B8F9A]">{cmd.section}</span>
                  </motion.button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 bg-[#0E1016] px-4 py-2 text-[11px] text-[#8B8F9A]">
              <span className="inline-flex items-center gap-1">
                <Command className="h-3 w-3 text-[#7CE3FF]" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.95, rotateX: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            style={{ transformPerspective: 1000 }}
            className="cv-surface-3d w-full max-w-lg space-y-5 rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#F4F4F5]">
                  Personalize Your Workspace
                </h2>
                <p className="mt-0.5 text-xs text-[#8B8F9A]">
                  Set your real name, target role, GitHub handle, and daily deep-work goal.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close profile settings"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#C5C9D3]" htmlFor="prof-name">
                    Your Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Asish Kumar"
                    className="mt-1 w-full rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C5C9D3]" htmlFor="prof-github">
                    GitHub Username
                  </label>
                  <input
                    id="prof-github"
                    type="text"
                    value={githubUsername}
                    onChange={(e) => setGithubUsername(e.target.value)}
                    placeholder="e.g., octocat"
                    className="mt-1 w-full rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#C5C9D3]" htmlFor="prof-role">
                    Target Role
                  </label>
                  <input
                    id="prof-role"
                    type="text"
                    required
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g., Full-Stack Software Engineer"
                    className="mt-1 w-full rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C5C9D3]" htmlFor="prof-goal">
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
                    className="mt-1 w-full rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-2 font-mono text-sm text-[#F4F4F5] tabular-nums focus:border-[#7CE3FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-[#8B8F9A] hover:text-[#F4F4F5]"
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

            {/* Workspace Data Mode Switcher: Start Clean vs Sample Reference */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <p className="text-xs font-semibold text-[#F4F4F5]">Workspace Data Mode</p>
              <p className="text-xs text-[#8B8F9A]">
                Clear pre-loaded sample tasks, resumes, and applications to run your own clean personal workspace from scratch.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {!confirmClean ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClean(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#7CE3FF]/35 bg-[#7CE3FF]/10 px-3.5 py-2 text-xs font-medium text-[#7CE3FF] hover:bg-[#7CE3FF]/20"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Start Clean Personal Workspace
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClean(false)}
                      className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#8B8F9A]"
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
                      className="rounded-lg bg-[#7CE3FF] px-3 py-1.5 text-xs font-semibold text-[#0B0C10]"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#141821] px-3 py-2 text-xs font-medium text-[#8B8F9A] hover:text-[#F4F4F5]"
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
  onUpdatePlanTier: (tier: PlanTier) => void;
  onExportGDPR: () => void;
  onEraseWorkspace: () => Promise<void>;
}

export const PlanAndPrivacyModal: React.FC<PlanAndPrivacyModalProps> = ({
  open,
  onClose,
  workspace,
  isSignedIn,
  onUpdatePlanTier,
  onExportGDPR,
  onEraseWorkspace,
}) => {
  const [confirmErase, setConfirmErase] = useState(false);
  const [erasing, setErasing] = useState(false);

  const isPro = workspace.profile.planTier === 'PRO';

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
          aria-label="Plan, Quota & Privacy Controls"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94, rotateX: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 12, scale: 0.96, rotateX: 4 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            style={{ transformPerspective: 1000 }}
            className="cv-surface-3d w-full max-w-xl space-y-6 rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#F4F4F5]">
                  Plan Quota &amp; GDPR Privacy Controls
                </h2>
                <p className="mt-0.5 text-xs text-[#8B8F9A]">
                  Manage your CareerVerse tier, inspect live quotas, or exercise GDPR data rights.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close plan and privacy dialog"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Plan Comparison with unique 3D hover cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TiltCard3D
                variant="float-depth"
                maxTilt={7}
                className={`rounded-xl p-4 ${
                  !isPro ? '!border-[#7CE3FF]/50 !bg-[#7CE3FF]/8' : ''
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-semibold text-[#F4F4F5]">Free Tier</p>
                  <span className="font-mono text-sm font-bold text-[#F4F4F5]">$0/mo</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#8B8F9A]">
                  <li>{FREE_TIER_LIMITS.aiQueries} AI queries/day</li>
                  <li>{FREE_TIER_LIMITS.resumeScans} Resume audits/week</li>
                  <li>{FREE_TIER_LIMITS.mockInterviews} Mock interviews/week</li>
                  <li>25MB document quarantine cap</li>
                </ul>
                <button
                  type="button"
                  onClick={() => onUpdatePlanTier('FREE')}
                  disabled={!isPro}
                  className="mt-4 w-full rounded-lg border border-white/12 bg-[#161A23] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:border-white/25 disabled:opacity-50"
                >
                  {!isPro ? 'Current Plan' : 'Switch to Free'}
                </button>
              </TiltCard3D>

              <TiltCard3D
                variant="prism-glare"
                maxTilt={8}
                className={`rounded-xl p-4 ${
                  isPro ? '!border-[#7CE3FF]/60 !bg-[#7CE3FF]/10' : ''
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-semibold text-[#F4F4F5]">CareerVerse Pro</p>
                  <span className="font-mono text-sm font-bold text-[#7CE3FF]">$12/mo</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#8B8F9A]">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7CE3FF]" />
                    Unlimited AI &amp; Voice Mock rounds
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7CE3FF]" />
                    Unlimited Resume &amp; GitHub cross-audits
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7CE3FF]" />
                    100MB document upload cap
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7CE3FF]" />
                    Priority frontier reasoning
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => onUpdatePlanTier('PRO')}
                  disabled={isPro}
                  className="cv-btn-3d mt-4 w-full rounded-lg px-3 py-1.5 text-xs disabled:opacity-55"
                >
                  {isPro ? 'Active Pro Plan' : 'Activate Pro'}
                </button>
              </TiltCard3D>
            </div>

            {/* Live Reset Info + GDPR Controls */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8B8F9A]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F5]">
                  <ShieldCheck className="h-4 w-4 text-[#7CE3FF]" />
                  GDPR Data Portability &amp; Erasure
                </span>
                <span className="font-mono text-[11px] text-[#8B8F9A]">
                  Quota resets {new Date(workspace.quota.resetAt).toUTCString().slice(0, 22)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onExportGDPR}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#161A23] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] hover:border-[#7CE3FF]/45 hover:text-[#7CE3FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Full Archive (JSON)
                </button>

                {!confirmErase ? (
                  <button
                    type="button"
                    onClick={() => setConfirmErase(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isSignedIn ? 'Erase Cloud Account Data' : 'Reset Local Workspace'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmErase(false)}
                      className="rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-[#8B8F9A]"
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
