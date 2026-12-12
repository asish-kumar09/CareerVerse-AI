import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Columns3,
  Compass,
  List,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { computeSkillGapMatrix } from '../utils/careerverse-engine.ts';
import type { RoadmapMilestone, WorkspaceState } from '../types/careerverse.ts';
import type { TiltVariant } from '../utils/motion-presets.ts';
import { TiltCard3D } from './TiltCard3D.tsx';

interface CareerRoadmapViewProps {
  workspace: WorkspaceState;
  onUpdateMilestoneStatus: (id: string, status: RoadmapMilestone['status']) => void;
  onAddMilestones: (items: RoadmapMilestone[]) => void;
  onDeleteMilestone?: (id: string) => void;
}

export const CareerRoadmapView: React.FC<CareerRoadmapViewProps> = ({
  workspace,
  onUpdateMilestoneStatus,
  onAddMilestones,
  onDeleteMilestone,
}) => {
  const [targetRole, setTargetRole] = useState(workspace.profile.targetRole);
  const [horizon, setHorizon] = useState<'30d' | '90d' | '180d' | '365d'>('90d');
  const [weeklyHours, setWeeklyHours] = useState(14);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'TODO' | 'IN_PROGRESS' | 'DONE'>('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [loading, setLoading] = useState(false);

  // Manual Custom Milestone Composer
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customSkill, setCustomSkill] = useState(workspace.skills[0]?.skillName || 'System Design');
  const [customWeek, setCustomWeek] = useState(1);
  const [customType, setCustomType] = useState<RoadmapMilestone['taskType']>('BUILD');
  const [customDesc, setCustomDesc] = useState('');

  const handleAddCustomMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    onAddMilestones([
      {
        id: `ms-custom-${Date.now()}`,
        targetRole: targetRole.trim() || workspace.profile.targetRole,
        horizon,
        weekNumber: Math.max(1, customWeek),
        taskType: customType,
        title: customTitle.trim(),
        description: customDesc.trim() || 'Custom milestone added to your personal roadmap.',
        skillTag: customSkill.trim() || 'Engineering',
        status: 'TODO',
      },
    ]);
    setCustomTitle('');
    setCustomDesc('');
    setShowCustomForm(false);
  };

  const skillGapRows = useMemo(
    () => computeSkillGapMatrix(workspace.skills, targetRole),
    [workspace.skills, targetRole],
  );
  const [recommendedPaths, setRecommendedPaths] = useState<
    { role: string; fitScore: number; reason: string }[]
  >([
    {
      role: 'Backend Software Engineer',
      fitScore: 84,
      reason: 'Strong PostgreSQL (81%) and REST Security (79%) foundations; close DP & Caching gaps.',
    },
    {
      role: 'Platform & API Engineer',
      fitScore: 78,
      reason: 'Verified ledger architecture aligns with FinTech infrastructure teams.',
    },
    {
      role: 'Full-Stack Product Engineer',
      fitScore: 73,
      reason: 'TypeScript & React versatility plus end-to-end shipping velocity.',
    },
  ]);
  const [error, setError] = useState<string | null>(null);

  const filtered = workspace.milestones.filter((m) =>
    filterStatus === 'ALL' ? true : m.status === filterStatus,
  );

  const handleGenerateRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRole.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/career/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          targetRole: targetRole.trim(),
          horizon,
          weeklyHours,
          skills: workspace.skills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Roadmap generation failed.');
      if (data.recommendedPaths?.length) {
        setRecommendedPaths(data.recommendedPaths);
      }
      if (data.milestones?.length) {
        onAddMilestones(
          data.milestones.map(
            (
              m: Omit<RoadmapMilestone, 'id' | 'targetRole' | 'horizon' | 'status'>,
              idx: number,
            ) => ({
              ...m,
              id: `ms-${Date.now()}-${idx}`,
              targetRole: targetRole.trim(),
              horizon,
              status: 'TODO' as const,
            }),
          ),
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F4F4F5]">
          Career Coach &amp; Adaptive Roadmap
        </h1>
        <p className="mt-1 text-sm text-[#C5C9D3]">
          Time-boxed weekly Theory, Hands-on Build, and Assessment Checkpoints synced with your Personal Knowledge Graph.
        </p>
      </div>

      {/* Generator Bar */}
      <form
        onSubmit={handleGenerateRoadmap}
        className="grid grid-cols-1 gap-4 cv-surface-3d rounded-xl p-5 sm:grid-cols-12 sm:items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#C5C9D3]">Target Role</label>
          <input
            type="text"
            required
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#C5C9D3]">Horizon</label>
          <select
            value={horizon}
            onChange={(e) => setHorizon(e.target.value as typeof horizon)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#12151C] px-3 py-2 text-sm text-[#F4F4F5]"
          >
            <option value="30d">30 Days</option>
            <option value="90d">90 Days</option>
            <option value="180d">180 Days</option>
            <option value="365d">365 Days</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#C5C9D3]">Hours / Week</label>
          <input
            type="number"
            min={4}
            max={45}
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 font-mono text-sm text-[#F4F4F5] tabular-nums"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-sm font-medium  hover:bg-[#9CEBFF] disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Compass className="h-4 w-4" />}
            Generate Plan
          </button>
        </div>
      </form>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}

      {/* Recommended Career Paths with unique 3D hover physics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {recommendedPaths.map((p, idx) => {
          const variants: TiltVariant[] = ['prism-glare', 'float-depth', 'magnetic-lift'];
          return (
            <motion.div
              key={p.role}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24, delay: idx * 0.06 }}
            >
              <TiltCard3D variant={variants[idx % variants.length]} maxTilt={8} className="h-full rounded-xl p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#F4F4F5]">{p.role}</h2>
                  <span className="font-mono text-sm font-semibold text-[#7CE3FF] tabular-nums">
                    {p.fitScore}% fit
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#C5C9D3]">{p.reason}</p>
              </TiltCard3D>
            </motion.div>
          );
        })}
      </div>

      {/* Skill Gap Matrix (FR-04) */}
      <section className="cv-surface-3d rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Role Skill Gap Matrix
            </h2>
            <p className="text-xs text-[#8B8F9A]">
              Compares your Personal Knowledge Graph mastery against {targetRole} hiring benchmarks
            </p>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8B8F9A]">
                <th className="py-2 pr-4 font-medium">Skill</th>
                <th className="py-2 px-3 font-medium">Category</th>
                <th className="py-2 px-3 font-medium text-right">Current</th>
                <th className="py-2 px-3 font-medium text-right">Benchmark</th>
                <th className="py-2 px-3 font-medium text-right">Gap</th>
                <th className="py-2 pl-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {skillGapRows.map((row) => (
                <tr key={row.skillName}>
                  <td className="py-2.5 pr-4 font-medium text-[#F4F4F5]">{row.skillName}</td>
                  <td className="py-2.5 px-3 text-[#8B8F9A]">{row.category}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F4F4F5]">
                    {row.currentMastery}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#8B8F9A]">
                    {row.targetBenchmark}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-rose-300">
                    {row.gap > 0 ? `-${row.gap}%` : '0%'}
                  </td>
                  <td
                    className={`py-2.5 pl-3 font-medium ${
                      row.status === 'Priority Gap'
                        ? 'text-rose-300'
                        : row.status === 'Close Gap'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Milestone Filter + List / Kanban Board */}
      <section className="cv-surface-3d rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Actionable Milestones
            </h2>
            <p className="text-xs text-[#8B8F9A]">
              Marking a milestone Done immediately boosts the linked skill in your PKG (+4% mastery)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#7CE3FF]/35 bg-[#7CE3FF]/10 px-2.5 py-1.5 text-xs font-medium text-[#7CE3FF] hover:bg-[#7CE3FF]/20 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {showCustomForm ? 'Close' : 'Add Milestone'}
            </button>
            <div className="flex items-center gap-1 rounded-lg bg-[#171B24] p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'list' ? 'bg-[#12151C] text-[#F4F4F5] shadow-xs' : 'text-[#C5C9D3]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'kanban' ? 'bg-[#12151C] text-[#F4F4F5] shadow-xs' : 'text-[#C5C9D3]'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Kanban
              </button>
            </div>
            {viewMode === 'list' && (
              <div className="flex items-center gap-1 rounded-lg bg-[#171B24] p-1">
                {(
                  [
                    ['ALL', 'All'],
                    ['TODO', 'To Do'],
                    ['IN_PROGRESS', 'In Progress'],
                    ['DONE', 'Completed'],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      filterStatus === st
                        ? 'bg-[#12151C] text-[#F4F4F5] shadow-xs'
                        : 'text-[#C5C9D3] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {showCustomForm && (
          <form
            onSubmit={handleAddCustomMilestone}
            className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#7CE3FF]/25 bg-[#0B0C10] p-4 sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-medium text-[#8B8F9A]" htmlFor="ms-title">
                Milestone Title
              </label>
              <input
                id="ms-title"
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., Implement JWT refresh rotation & unit tests"
                className="mt-1 w-full rounded-lg border border-white/12 bg-[#12151C] px-3 py-1.5 text-xs text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-[#8B8F9A]" htmlFor="ms-skill">
                Linked Skill
              </label>
              <input
                id="ms-skill"
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/12 bg-[#12151C] px-3 py-1.5 text-xs text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#8B8F9A]" htmlFor="ms-type">
                Type
              </label>
              <select
                id="ms-type"
                value={customType}
                onChange={(e) => setCustomType(e.target.value as RoadmapMilestone['taskType'])}
                className="mt-1 w-full rounded-lg border border-white/12 bg-[#12151C] px-2.5 py-1.5 text-xs text-[#F4F4F5]"
              >
                <option value="THEORY">Theory</option>
                <option value="BUILD">Build</option>
                <option value="CHECKPOINT">Checkpoint</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#8B8F9A]" htmlFor="ms-week">
                Week #
              </label>
              <input
                id="ms-week"
                type="number"
                min={1}
                max={52}
                value={customWeek}
                onChange={(e) => setCustomWeek(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/12 bg-[#12151C] px-2.5 py-1.5 font-mono text-xs text-[#F4F4F5] tabular-nums"
              />
            </div>
            <div className="sm:col-span-10">
              <input
                type="text"
                aria-label="Milestone description"
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Success criteria or deliverable link (optional)..."
                className="w-full rounded-lg border border-white/12 bg-[#12151C] px-3 py-1.5 text-xs text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="cv-btn-3d w-full rounded-lg px-3 py-1.5 text-xs">
                Save Task
              </button>
            </div>
          </form>
        )}

        {viewMode === 'list' ? (
          <div className="mt-4 divide-y divide-white/8">
            {filtered.map((m, idx) => (
              <motion.div
                key={m.id}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26, delay: Math.min(idx * 0.03, 0.2) }}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#8B8F9A]">
                    Week {m.weekNumber} · {m.taskType} · {m.skillTag}
                  </p>
                  <h3
                    className={`mt-1 text-sm font-semibold ${
                      m.status === 'DONE' ? 'text-[#8B8F9A] line-through' : 'text-[#F4F4F5]'
                    }`}
                  >
                    {m.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#C5C9D3]">{m.description}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Mark ${m.title} as To Do`}
                    onClick={() => onUpdateMilestoneStatus(m.id, 'TODO')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      m.status === 'TODO'
                        ? 'border-white/25 bg-slate-900 text-white'
                        : 'border-white/10 text-[#C5C9D3] hover:border-white/25'
                    }`}
                  >
                    <Circle className="h-3 w-3" />
                    To Do
                  </button>
                  <button
                    type="button"
                    aria-label={`Mark ${m.title} as Active`}
                    onClick={() => onUpdateMilestoneStatus(m.id, 'IN_PROGRESS')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      m.status === 'IN_PROGRESS'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-white/10 text-[#C5C9D3] hover:border-white/25'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    Active
                  </button>
                  <button
                    type="button"
                    aria-label={`Mark ${m.title} as Done`}
                    onClick={() => onUpdateMilestoneStatus(m.id, 'DONE')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      m.status === 'DONE'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-white/10 text-[#C5C9D3] hover:border-white/25'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Done
                  </button>
                  {onDeleteMilestone && (
                    <button
                      type="button"
                      aria-label={`Delete milestone ${m.title}`}
                      onClick={() => onDeleteMilestone(m.id)}
                      className="rounded-lg border border-white/10 p-1.5 text-[#8B8F9A] hover:border-rose-500/35 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(
              [
                ['TODO', 'To Do'],
                ['IN_PROGRESS', 'In Progress'],
                ['DONE', 'Completed'],
              ] as const
            ).map(([colStatus, colTitle]) => {
              const colItems = workspace.milestones.filter((m) => m.status === colStatus);
              return (
                <div key={colStatus} className="rounded-xl border border-white/10 bg-[#0F1218] p-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <h3 className="text-xs font-semibold text-[#F4F4F5]">{colTitle}</h3>
                    <span className="font-mono text-xs text-[#8B8F9A] tabular-nums">
                      {colItems.length}
                    </span>
                  </div>
                  <div className="mt-3 space-y-3">
                    {colItems.map((m) => (
                      <div key={m.id} className="rounded-lg border border-white/10 bg-[#12151C] p-3.5 space-y-2">
                        <p className="text-[11px] text-[#8B8F9A]">
                          W{m.weekNumber} · {m.taskType} · {m.skillTag}
                        </p>
                        <p className="text-xs font-semibold text-[#F4F4F5]">{m.title}</p>
                        <p className="text-xs text-[#C5C9D3]">{m.description}</p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {colStatus !== 'TODO' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMilestoneStatus(m.id, 'TODO')}
                              className="rounded border border-white/10 px-2 py-0.5 text-[11px] font-medium text-[#C5C9D3] hover:border-white/25"
                            >
                              Move to To Do
                            </button>
                          )}
                          {colStatus !== 'IN_PROGRESS' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMilestoneStatus(m.id, 'IN_PROGRESS')}
                              className="rounded border border-white/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 hover:border-amber-400/45"
                            >
                              Start
                            </button>
                          )}
                          {colStatus !== 'DONE' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMilestoneStatus(m.id, 'DONE')}
                              className="rounded border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                            >
                              Complete (+4%)
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {colItems.length === 0 && (
                      <p className="py-4 text-center text-xs text-[#8B8F9A]">No milestones</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
