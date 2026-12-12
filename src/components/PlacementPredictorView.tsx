import React, { useMemo, useState } from 'react';
import { ArrowRight, Loader2, Sliders } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { authFetch } from '../lib/firebase.ts';
import {
  calculateHeuristicPlacementScore,
  type PlacementCalculationInput,
} from '../utils/careerverse-engine.ts';
import type { PlacementReport, WorkspaceState } from '../types/careerverse.ts';

interface PlacementPredictorViewProps {
  workspace: WorkspaceState;
  placementReport: PlacementReport;
  calculationInput: PlacementCalculationInput;
}

export const PlacementPredictorView: React.FC<PlacementPredictorViewProps> = ({
  workspace,
  placementReport,
  calculationInput,
}) => {
  // Interactive What-If Simulator overrides
  const [simResume, setSimResume] = useState(placementReport.breakdown.resumeScore);
  const [simSkills, setSimSkills] = useState(placementReport.breakdown.skillScore);
  const [simInterview, setSimInterview] = useState(placementReport.breakdown.interviewScore);
  const [simCoding, setSimCoding] = useState(placementReport.breakdown.codingScore);
  const [simProjects, setSimProjects] = useState(placementReport.breakdown.projectScore);

  const [sprintLoading, setSprintLoading] = useState(false);
  const [sprint, setSprint] = useState<{
    sprintTitle: string;
    bottleneckExplanation: string;
    days: { dayRange: string; focus: string; deliverable: string }[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const simulatedScore = useMemo(() => {
    const val =
      0.25 * simResume +
      0.25 * simSkills +
      0.2 * simInterview +
      0.15 * simCoding +
      0.15 * simProjects;
    return Math.round(val * 10) / 10;
  }, [simResume, simSkills, simInterview, simCoding, simProjects]);

  const chartData = [
    { name: 'Resume (25%)', score: placementReport.breakdown.resumeScore },
    { name: 'Skills (25%)', score: placementReport.breakdown.skillScore },
    { name: 'Interview (20%)', score: placementReport.breakdown.interviewScore },
    { name: 'Coding (15%)', score: placementReport.breakdown.codingScore },
    { name: 'Projects (15%)', score: placementReport.breakdown.projectScore },
  ];

  const handleGenerateSprint = async () => {
    setSprintLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/placement/sprint', {
        method: 'POST',
        body: JSON.stringify({
          targetRole: workspace.profile.targetRole,
          calculationInput,
          skills: workspace.skills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate recovery sprint.');
      setSprint(data.sprint);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate recovery sprint.');
    } finally {
      setSprintLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F4F4F5]">
            Deterministic Placement Predictor
          </h1>
          <p className="mt-1 text-sm text-[#C5C9D3]">
            Auditable weighted heuristic engine: 0.25(Resume) + 0.25(Skills) + 0.20(Interviews) + 0.15(Coding) + 0.15(Projects).
          </p>
        </div>
        <button
          type="button"
          disabled={sprintLoading}
          onClick={handleGenerateSprint}
          className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-sm font-medium  hover:bg-[#9CEBFF] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {sprintLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          Generate 14-Day Recovery Sprint
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}

      {/* Headline Score + Company Tier Match */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="cv-surface-3d rounded-xl p-6 lg:col-span-5">
          <p className="text-xs font-medium text-[#8B8F9A]">
            Overall Readiness · {workspace.profile.targetRole}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-5xl font-bold text-[#F4F4F5] tabular-nums">
              {placementReport.overallPlacementScore}
            </span>
            <span className="text-sm text-[#8B8F9A]">/ 100</span>
          </div>
          {placementReport.staleResumePenaltyApplied && (
            <p className="mt-2 text-xs font-medium text-amber-300">
              Stale resume penalty active (-10% on R for resumes older than 60 days).
            </p>
          )}

          <div className="mt-6 space-y-3 border-t border-white/8 pt-5">
            <h2 className="text-xs font-semibold text-[#C5C9D3]">Company-Tier Match</h2>
            {(
              [
                ['Enterprise & Service Tier', placementReport.companyMatch.enterpriseService],
                ['Early-Stage Startup', placementReport.companyMatch.earlyStageStartup],
                ['Mid-Market Product', placementReport.companyMatch.midMarketProduct],
                ['FAANG / Hyper-Scale', placementReport.companyMatch.faangTier],
              ] as const
            ).map(([tier, val]) => (
              <div key={tier} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#C5C9D3]">{tier}</span>
                  <span className="font-mono font-semibold text-[#F4F4F5] tabular-nums">
                    {val}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#171B24]">
                  <div
                    className="h-full rounded-full bg-[#7CE3FF] text-[#0B0C10]"
                    style={{ width: `${val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Component Breakdown Chart */}
        <section className="cv-surface-3d rounded-xl p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Weighted Component Breakdown
          </h2>
          <p className="text-xs text-[#8B8F9A]">
            Every score derives directly from verified PKG &amp; assessment records
          </p>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,244,245,0.12)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#8B8F9A', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  formatter={(v) => [`${v}/100`, 'Score']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid rgba(124,227,255,0.28)', backgroundColor: '#12151C', color: '#F4F4F5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" fill="#7CE3FF" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Risk Areas + Interactive What-If Simulator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="cv-surface-3d rounded-xl p-6 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F4F4F5]">Detected Risk Areas</h2>
          <p className="text-xs text-[#8B8F9A]">
            Exact point drag computed against an 80+ placement readiness benchmark
          </p>
          <div className="mt-4 divide-y divide-white/8">
            {placementReport.riskAreas.map((risk, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium text-[#F4F4F5]">{risk.area}</p>
                  <p
                    className={`mt-0.5 text-xs font-medium ${
                      risk.severity === 'HIGH' ? 'text-rose-300' : 'text-amber-300'
                    }`}
                  >
                    {risk.severity} Priority
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-rose-300 tabular-nums shrink-0">
                  {risk.impact}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="cv-surface-3d rounded-xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-white/8 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#7CE3FF]" />
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                What-If Score Simulator
              </h2>
            </div>
            <span className="font-mono text-lg font-bold text-[#7CE3FF] tabular-nums">
              Projected {simulatedScore}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {[
              { label: 'Resume ATS (25%)', val: simResume, set: setSimResume },
              { label: 'PKG Skill Mastery (25%)', val: simSkills, set: setSimSkills },
              { label: 'Mock Interview EWMA (20%)', val: simInterview, set: setSimInterview },
              { label: 'Coding Quality & Streak (15%)', val: simCoding, set: setSimCoding },
              { label: 'Top 2 Projects (15%)', val: simProjects, set: setSimProjects },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <label className="text-[#C5C9D3]">{row.label}</label>
                  <span className="font-mono font-semibold text-[#F4F4F5] tabular-nums">
                    {row.val}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={row.label}
                  min={0}
                  max={100}
                  value={row.val}
                  onChange={(e) => row.set(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* AI Generated 14-Day Recovery Sprint */}
      {sprint && (
        <section className="cv-surface-3d rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#F4F4F5]">{sprint.sprintTitle}</h2>
          <p className="mt-1 text-sm text-[#C5C9D3]">{sprint.bottleneckExplanation}</p>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {sprint.days.map((block, idx) => (
              <div key={idx} className="rounded-lg border border-white/10 bg-[#0F1218] p-4">
                <p className="font-mono text-xs font-semibold text-[#7CE3FF]">{block.dayRange}</p>
                <p className="mt-1 text-sm font-semibold text-[#F4F4F5]">{block.focus}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#C5C9D3]">
                  {block.deliverable}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
