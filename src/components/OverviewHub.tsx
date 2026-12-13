import React, { Suspense, lazy, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  Compass,
  Loader2,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { TiltCard3D } from './TiltCard3D.tsx';
import {
  computeDailyTaskStats,
  computePipelineMetrics,
  computeTodayFocusMinutes,
} from '../utils/productivity-engine.ts';
import type {
  DailyTask,
  ExecutiveDigest,
  ModuleId,
  PlacementReport,
  SkillNode,
  TaskCategory,
  TaskPriority,
  WorkspaceState,
} from '../types/careerverse.ts';

import { WorkspaceJourneyBanner } from './WorkspaceOnboardingExperience.tsx';
import type { UserJourneyMeta } from '../utils/onboarding-billing.ts';

const LazyInteractive3DCore = lazy(() => import('./Interactive3DCore.tsx'));

interface OverviewHubProps {
  workspace: WorkspaceState;
  placementReport: PlacementReport;
  journeyMeta: UserJourneyMeta;
  onNavigate: (module: ModuleId) => void;
  onToggleMilestone: (id: string) => void;
  onOpenProfileSetup: () => void;
  onOpenGuideModal: () => void;
  onDismissGuide: () => void;
  onAddDailyTask: (title: string, priority: TaskPriority, category: TaskCategory) => void;
  onToggleDailyTask: (id: string) => void;
  onDeleteDailyTask: (id: string) => void;
  onAddSkill: (skillName: string, category: string, masteryScore: number) => void;
  onAdjustSkillMastery: (skillId: string, delta: number) => void;
  onDeleteSkill: (skillId: string) => void;
}

export const OverviewHub: React.FC<OverviewHubProps> = ({
  workspace,
  placementReport,
  journeyMeta,
  onNavigate,
  onToggleMilestone,
  onOpenProfileSetup,
  onOpenGuideModal,
  onDismissGuide,
  onAddDailyTask,
  onToggleDailyTask,
  onDeleteDailyTask,
  onAddSkill,
  onAdjustSkillMastery,
  onDeleteSkill,
}) => {
  const [digest, setDigest] = useState<ExecutiveDigest | null>(null);
  const [digestLoading, setDigestLoading] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);

  // Quick Task Capture State
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('HIGH');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('Coding');

  // Inline PKG Skill Manager State
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Engineering');
  const [newSkillMastery, setNewSkillMastery] = useState(65);

  const tasks: DailyTask[] = workspace.dailyTasks ?? [];
  const applications = workspace.applications ?? [];
  const focusSessions = workspace.focusSessions ?? [];

  const taskStats = useMemo(() => computeDailyTaskStats(tasks), [tasks]);
  const appMetrics = useMemo(() => computePipelineMetrics(applications), [applications]);
  const todayFocusMin = useMemo(() => computeTodayFocusMinutes(focusSessions), [focusSessions]);
  const dailyFocusGoal = workspace.profile.dailyFocusGoalMin ?? 90;

  const now = Date.now();
  const dueFlashcards = workspace.flashcards.filter(
    (fc) => new Date(fc.nextReviewAt).getTime() <= now,
  );
  const completedMilestones = workspace.milestones.filter(
    (m) => m.status === 'DONE',
  ).length;

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddDailyTask(taskTitle.trim(), taskPriority, taskCategory);
    setTaskTitle('');
  };

  const handleCreateSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    onAddSkill(newSkillName.trim(), newSkillCategory.trim() || 'Core CS', newSkillMastery);
    setNewSkillName('');
    setNewSkillMastery(65);
    setShowAddSkill(false);
  };

  const handleGenerateDigest = async () => {
    if (digestLoading) return;
    setDigestLoading(true);
    setDigestError(null);
    try {
      const res = await authFetch('/api/ai/analytics/digest', {
        method: 'POST',
        body: JSON.stringify({
          studentName: workspace.profile.displayName,
          targetRole: workspace.profile.targetRole,
          placementScore: placementReport.overallPlacementScore,
          streakDays: workspace.profile.streakDays,
          skills: workspace.skills,
          completedMilestones,
          totalMilestones: workspace.milestones.length,
          interviewCount: workspace.interviews.length,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Digest generation failed.');
      setDigest(data);
    } catch (err: unknown) {
      setDigestError(err instanceof Error ? err.message : 'Unable to generate weekly digest.');
    } finally {
      setDigestLoading(false);
    }
  };

  const shortenRadarLabel = (name: string) => {
    const map: Record<string, string> = {
      'Data Structures & Algorithms': 'DSA',
      'Dynamic Programming': 'Dynamic Prog',
      'System Design & Caching': 'System Design',
      'PostgreSQL & Indexing': 'PostgreSQL',
      'REST APIs & Auth Security': 'REST & Auth',
      'Operating Systems': 'OS',
    };
    return map[name] || (name.length > 14 ? `${name.slice(0, 13)}…` : name);
  };

  const radarData = workspace.skills.slice(0, 7).map((s) => ({
    skill: shortenRadarLabel(s.skillName),
    fullSkill: s.skillName,
    mastery: s.masteryScore,
  }));

  const sortedSkills: SkillNode[] = [...workspace.skills].sort(
    (a, b) => a.masteryScore - b.masteryScore,
  );

  return (
    <div className="space-y-6">
      <WorkspaceJourneyBanner
        workspace={workspace}
        journeyMeta={journeyMeta}
        onNavigate={onNavigate}
        onOpenProfileSetup={onOpenProfileSetup}
        onOpenGuideModal={onOpenGuideModal}
        onDismissGuide={onDismissGuide}
      />

      {/* Daily Command Center Hero: Actionable Task Queue beside Live 3D Knowledge Core */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="cv-surface-3d flex flex-col justify-between rounded-2xl p-6 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs text-[#1D4ED8]">
                {workspace.profile.targetRole} · {workspace.profile.streakDays}-day streak ·{' '}
                {todayFocusMin}/{dailyFocusGoal}m focused
              </p>
              <button
                type="button"
                onClick={onOpenProfileSetup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#334155] transition-colors hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="h-3 w-3" />
                Personalize
              </button>
            </div>

            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#0F1419] sm:text-3xl">
              {workspace.profile.displayName}&apos;s Daily Workspace
            </h1>

            {/* Quick-Capture Daily Task Input */}
            <form onSubmit={handleQuickAddTask} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                aria-label="Add a priority task for today"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Capture a task for today (e.g., Finish DP drill, Submit Stripe app)..."
                className="min-w-0 flex-1 rounded-xl border border-[#CBD3DF] bg-[#F8F9FB] px-3.5 py-2 text-xs text-[#0F1419] placeholder:text-[#525C6A] focus:border-[#1D4ED8] focus:outline-none"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  aria-label="Task priority"
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="rounded-xl border border-[#CBD3DF] bg-[#F8F9FB] px-2.5 py-2 text-xs text-[#334155] focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Med</option>
                  <option value="LOW">Low</option>
                </select>
                <select
                  aria-label="Task category"
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                  className="rounded-xl border border-[#CBD3DF] bg-[#F8F9FB] px-2.5 py-2 text-xs text-[#334155] focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="Coding">Coding</option>
                  <option value="Study">Study</option>
                  <option value="Career">Career</option>
                  <option value="Applications">Apps</option>
                </select>
                <button
                  type="submit"
                  aria-label="Add daily task"
                  className="cv-btn-3d inline-flex min-h-[36px] items-center gap-1 rounded-xl px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>

            {/* Live Today's Priority Queue */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-[#525C6A]">
                <span className="font-medium text-[#0F1419]">Today&apos;s Execution Queue</span>
                <span className="font-mono tabular-nums">
                  {taskStats.completed}/{taskStats.total} done ({taskStats.completionPct}%)
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6ED]">
                <motion.div
                  className="h-full rounded-full bg-[#1D4ED8]"
                  initial={{ width: 0 }}
                  animate={{ width: `${taskStats.completionPct}%` }}
                  transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                />
              </div>

              <div className="mt-2.5 max-h-[264px] divide-y divide-[#E2E6ED] overflow-y-auto pr-1">
                {tasks.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#525C6A]">
                    Your daily queue is clear — type a task above and press Enter to plan your next block.
                  </p>
                ) : (
                  tasks.map((t) => (
                    <div
                      key={t.id}
                      className="group flex items-center justify-between gap-2.5 py-2"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleDailyTask(t.id)}
                          aria-label={`Toggle task ${t.title}`}
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            t.completed
                              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                              : 'border-[#94A3B8] bg-[#F8F9FB] text-transparent hover:border-[#1D4ED8]'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate text-xs font-medium ${
                              t.completed ? 'text-[#525C6A] line-through' : 'text-[#0F1419]'
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-[11px] text-[#525C6A]">
                            {t.category} ·{' '}
                            <span
                              className={
                                t.priority === 'HIGH'
                                  ? 'text-rose-700'
                                  : t.priority === 'MEDIUM'
                                    ? 'text-amber-700'
                                    : 'text-[#525C6A]'
                              }
                            >
                              {t.priority.toLowerCase()} priority
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete task ${t.title}`}
                        onClick={() => onDeleteDailyTask(t.id)}
                        className="rounded p-1 text-[#525C6A] opacity-60 transition-opacity hover:bg-rose-50 hover:text-rose-700 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E2E6ED] pt-4">
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="cv-btn-3d inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs whitespace-nowrap shrink-0"
            >
              <Briefcase className="h-3.5 w-3.5" />
              Job Pipeline ({appMetrics.active})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#CBD3DF] bg-[#F8F9FB] px-4 py-2 text-xs font-medium text-[#0F1419] transition-colors hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#1D4ED8]" />
              Ask AI Agents
            </button>
          </div>
        </div>

        {/* Reserved-height 3D Canvas Container (zero CLS; sits above text on mobile) */}
        <div className="order-first h-[330px] sm:h-[380px] lg:order-last lg:col-span-6 lg:h-full lg:min-h-[395px]">
          <Suspense
            fallback={
              <div className="cv-canvas-shell flex h-full w-full items-center justify-center rounded-2xl">
                <span className="font-mono text-xs text-[#525C6A]">
                  Loading 3D Knowledge Core…
                </span>
              </div>
            }
          >
            <LazyInteractive3DCore
              skills={workspace.skills}
              placementScore={placementReport.overallPlacementScore}
              mode="embedded"
              showControls
              className="h-full w-full"
            />
          </Suspense>
        </div>
      </section>

      {/* Primary KPI Strip with Unique 3D Hover Variants */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.04 }}
        >
          <TiltCard3D variant="prism-glare" maxTilt={9} className="h-full rounded-xl">
            <button
              type="button"
              onClick={() => onNavigate('placement')}
              className="group flex h-full w-full flex-col justify-between p-5 text-left"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-medium text-[#525C6A]">Placement Readiness</span>
                <TrendingUp className="h-4 w-4 text-[#1D4ED8]" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-[#0F1419] tabular-nums">
                  {placementReport.overallPlacementScore}
                </span>
                <span className="text-xs text-[#525C6A]">/ 100</span>
              </div>
              <p className="mt-2 text-xs text-[#525C6A]">
                Startup {placementReport.companyMatch.earlyStageStartup}% · FAANG{' '}
                {placementReport.companyMatch.faangTier}%
              </p>
            </button>
          </TiltCard3D>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.09 }}
        >
          <TiltCard3D variant="magnetic-lift" maxTilt={8} className="h-full rounded-xl">
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="group flex h-full w-full flex-col justify-between p-5 text-left"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-medium text-[#525C6A]">Active Applications</span>
                <Briefcase className="h-4 w-4 text-[#525C6A] transition-colors group-hover:text-[#1D4ED8]" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-[#0F1419] tabular-nums">
                  {appMetrics.active}
                </span>
                <span className="text-xs text-[#525C6A]">
                  {appMetrics.interviews} interviews
                </span>
              </div>
              <p className="mt-2 text-xs text-[#525C6A]">
                {appMetrics.responseRatePct}% callback rate · {appMetrics.offers} offers
              </p>
            </button>
          </TiltCard3D>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.14 }}
        >
          <TiltCard3D variant="float-depth" maxTilt={9} className="h-full rounded-xl">
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="group flex h-full w-full flex-col justify-between p-5 text-left"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-medium text-[#525C6A]">Roadmap Milestones</span>
                <Compass className="h-4 w-4 text-[#525C6A] transition-colors group-hover:text-[#1D4ED8]" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-[#0F1419] tabular-nums">
                  {completedMilestones}/{workspace.milestones.length}
                </span>
                <span className="text-xs text-[#525C6A]">completed</span>
              </div>
              <p className="mt-2 text-xs text-[#525C6A]">
                Coding streak: {workspace.profile.activeCodingDays30d} / 30 active days
              </p>
            </button>
          </TiltCard3D>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.19 }}
        >
          <TiltCard3D variant="spring-pop" maxTilt={8} className="h-full rounded-xl">
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="group flex h-full w-full flex-col justify-between p-5 text-left"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-medium text-[#525C6A]">SM-2 Flashcards Due</span>
                <BookOpen className="h-4 w-4 text-[#525C6A] transition-colors group-hover:text-[#1D4ED8]" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-[#0F1419] tabular-nums">
                  {dueFlashcards.length}
                </span>
                <span className="text-xs text-[#525C6A]">
                  of {workspace.flashcards.length} cards
                </span>
              </div>
              <p className="mt-2 text-xs text-[#525C6A]">
                {workspace.documents.length} docs indexed · {todayFocusMin}m focused today
              </p>
            </button>
          </TiltCard3D>
        </motion.div>
      </div>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Editable Personal Knowledge Graph Radar + Skill Manager */}
        <section className="cv-surface-3d rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6ED] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F1419]">
                Personal Knowledge Graph
              </h2>
              <p className="text-xs text-[#525C6A]">
                Add skills or adjust mastery scores — updates your 3D core &amp; placement model live
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddSkill((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:border-[#1D4ED8]/45 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                {showAddSkill ? 'Cancel' : 'Add Skill'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('placement')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#525C6A] hover:text-[#0F1419] whitespace-nowrap shrink-0"
              >
                Breakdown
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showAddSkill && (
            <form
              onSubmit={handleCreateSkill}
              className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-[#1D4ED8]/25 bg-[#F8F9FB] p-3.5 sm:grid-cols-12 sm:items-end"
            >
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-medium text-[#525C6A]" htmlFor="new-skill-name">
                  Skill Name
                </label>
                <input
                  id="new-skill-name"
                  type="text"
                  required
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="e.g., Kubernetes, GraphQL, PyTorch"
                  className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-2.5 py-1.5 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-[#525C6A]" htmlFor="new-skill-cat">
                  Category
                </label>
                <input
                  id="new-skill-cat"
                  type="text"
                  value={newSkillCategory}
                  onChange={(e) => setNewSkillCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-2.5 py-1.5 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#525C6A]" htmlFor="new-skill-score">
                  Mastery %
                </label>
                <input
                  id="new-skill-score"
                  type="number"
                  min={0}
                  max={100}
                  value={newSkillMastery}
                  onChange={(e) => setNewSkillMastery(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#CBD3DF] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F1419] tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="cv-btn-3d w-full rounded-lg px-3 py-1.5 text-xs"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                <PolarGrid stroke="#E2E6ED" />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fill: '#525C6A', fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#64748B', fontSize: 10 }}
                />
                <Radar
                  name="Mastery"
                  dataKey="mastery"
                  stroke="#1D4ED8"
                  fill="#1D4ED8"
                  fillOpacity={0.18}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Mastery']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #CBD3DF',
                    backgroundColor: '#FFFFFF',
                    color: '#0F1419',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 divide-y divide-[#E2E6ED] border-t border-[#E2E6ED]">
            {sortedSkills.map((skill) => {
              const statusLabel =
                skill.masteryScore < 55
                  ? 'Priority Gap'
                  : skill.masteryScore < 75
                    ? 'Developing'
                    : 'Strong';
              const barColor =
                skill.masteryScore < 55
                  ? 'bg-rose-400'
                  : skill.masteryScore < 75
                    ? 'bg-amber-400'
                    : 'bg-[#1D4ED8]';

              return (
                <div
                  key={skill.id}
                  className="group flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-medium text-[#0F1419]">
                      <span className="truncate">{skill.skillName}</span>
                      <span className="text-xs font-normal text-[#CBD3DF]">·</span>
                      <span className="text-xs font-normal text-[#525C6A]">
                        {skill.category}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#525C6A]">
                      {skill.lastEvidence}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden text-xs text-[#525C6A] xl:inline">{statusLabel}</span>
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E2E6ED]">
                      <motion.div
                        className={`h-full rounded-full ${barColor}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${skill.masteryScore}%` }}
                        transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Decrease ${skill.skillName} mastery`}
                      onClick={() => onAdjustSkillMastery(skill.id, -5)}
                      className="rounded border border-[#E2E6ED] p-1 text-[#525C6A] hover:border-[#94A3B8] hover:text-[#0F1419]"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-9 text-center font-mono text-xs font-semibold text-[#0F1419] tabular-nums">
                      {skill.masteryScore}%
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${skill.skillName} mastery`}
                      onClick={() => onAdjustSkillMastery(skill.id, 5)}
                      className="rounded border border-[#E2E6ED] p-1 text-[#525C6A] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    {workspace.skills.length > 3 && (
                      <button
                        type="button"
                        aria-label={`Delete skill ${skill.skillName}`}
                        onClick={() => onDeleteSkill(skill.id)}
                        className="rounded p-1 text-[#525C6A] opacity-50 hover:bg-rose-50 hover:text-rose-700 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column: Actionable Priorities, Daily Micro-Roadmap, Digest & Launchers */}
        <div className="space-y-6 lg:col-span-5">
          {/* Top 3 High-ROI Actions */}
          <section className="cv-surface-3d rounded-2xl p-6">
            <h2 className="text-base font-semibold text-[#0F1419]">
              High-ROI Readiness Actions
            </h2>
            <p className="mt-0.5 text-xs text-[#525C6A]">
              Ranked by heuristic score impact on your target role
            </p>
            <div className="mt-4 divide-y divide-[#E2E6ED]">
              {placementReport.improvementPriorities.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm text-[#0F1419]">{item.action}</p>
                    <p className="mt-1 font-mono text-xs font-medium text-[#1D4ED8] tabular-nums">
                      {item.estimatedLift}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.module)}
                    className="rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3 py-1.5 text-xs font-medium text-[#0F1419] transition-colors hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Daily Micro-Roadmap */}
          <section className="cv-surface-3d rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#0F1419]">
                  This Week&apos;s Micro-Roadmap
                </h2>
                <p className="text-xs text-[#525C6A]">
                  Completing tasks updates your PKG mastery live
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('career')}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
              >
                Full Plan
              </button>
            </div>
            <div className="mt-4 divide-y divide-[#E2E6ED]">
              {workspace.milestones.length === 0 ? (
                <p className="py-4 text-xs text-[#525C6A]">
                  No roadmap milestones yet — open Career Roadmap to add custom milestones or generate an AI plan.
                </p>
              ) : (
                workspace.milestones.slice(0, 4).map((m) => {
                  const isDone = m.status === 'DONE';
                  return (
                    <div key={m.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onToggleMilestone(m.id)}
                        aria-label={`Toggle milestone ${m.title}`}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isDone
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-[#94A3B8] bg-[#F8F9FB] text-transparent hover:border-[#1D4ED8]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium ${
                            isDone ? 'text-[#525C6A] line-through' : 'text-[#0F1419]'
                          }`}
                        >
                          {m.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#525C6A]">
                          Week {m.weekNumber} · {m.taskType} · {m.skillTag}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Weekly AnalyticsAgent Executive Digest */}
          <section className="cv-surface-3d rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#0F1419]">
                  Weekly Learning Digest
                </h2>
                <p className="text-xs text-[#525C6A]">
                  Synthesized from your PKG, roadmap, and mock interviews
                </p>
              </div>
              <button
                type="button"
                disabled={digestLoading}
                onClick={handleGenerateDigest}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3 py-1.5 text-xs font-medium text-[#1D4ED8] transition-colors hover:border-[#1D4ED8]/45 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {digestLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {digest ? 'Refresh' : 'Generate'}
              </button>
            </div>
            {digestError && (
              <p className="mt-2 text-xs text-rose-700">{digestError}</p>
            )}
            {digest ? (
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-semibold text-[#0F1419]">{digest.headline}</p>
                  <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums shrink-0">
                    Velocity {digest.velocityScore}/100
                  </span>
                </div>
                <p className="leading-relaxed text-[#525C6A]">{digest.summary}</p>
                {digest.focusAreas.length > 0 && (
                  <p className="border-t border-[#E2E6ED] pt-2 text-[#525C6A]">
                    <strong className="text-[#0F1419]">Next 7 Days: </strong>
                    {digest.focusAreas.join(' · ')}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#525C6A]">
                Generate a cross-module weekly velocity report from your live activity.
              </p>
            )}
          </section>

          {/* Quick Module Launchers */}
          <div className="grid grid-cols-2 gap-3">
            <TiltCard3D variant="magnetic-lift" className="rounded-xl">
              <button
                type="button"
                onClick={() => onNavigate('coding')}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-[#0F1419]"
              >
                <span className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[#1D4ED8]" />
                  Coding Mentor
                </span>
                <ArrowRight className="h-4 w-4 text-[#525C6A]" />
              </button>
            </TiltCard3D>
            <TiltCard3D variant="prism-glare" className="rounded-xl">
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-[#0F1419]"
              >
                <span>Resume Audit</span>
                <ArrowRight className="h-4 w-4 text-[#525C6A]" />
              </button>
            </TiltCard3D>
          </div>
        </div>
      </div>
    </div>
  );
};
