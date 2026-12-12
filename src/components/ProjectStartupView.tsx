import React, { useState } from 'react';
import { Check, Copy, Download, Layers, Loader2, Rocket } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  buildProjectReadmeMarkdown,
  buildStartupPitchMarkdown,
} from '../utils/careerverse-engine.ts';
import type {
  StartupVenture,
  StudentProject,
  WorkspaceState,
} from '../types/careerverse.ts';
import { TiltCard3D } from './TiltCard3D.tsx';

interface ProjectMentorViewProps {
  workspace: WorkspaceState;
  onAddProject: (project: StudentProject) => void;
}

export const ProjectMentorView: React.FC<ProjectMentorViewProps> = ({
  workspace,
  onAddProject,
}) => {
  const [selectedId, setSelectedId] = useState(workspace.projects[0]?.id || '');
  const [domain, setDomain] = useState('');
  const [stackPrefs, setStackPrefs] = useState('TypeScript · Express · PostgreSQL · React');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const active =
    workspace.projects.find((p) => p.id === selectedId) || workspace.projects[0];

  const handleCopySql = async () => {
    if (!active?.blueprint.sqlDdl) return;
    try {
      await navigator.clipboard.writeText(active.blueprint.sqlDdl);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleDownloadReadme = () => {
    if (!active) return;
    const md = buildProjectReadmeMarkdown(active);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-README.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateBlueprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domain.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/projects/blueprint', {
        method: 'POST',
        body: JSON.stringify({
          domain: domain.trim(),
          stackPrefs,
          targetRole: workspace.profile.targetRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Project blueprint generation failed.');
      const newProj: StudentProject = {
        id: `proj-${Date.now()}`,
        title: data.title,
        domain: domain.trim(),
        stack: stackPrefs,
        qualityScore: 82,
        githubUrl: '',
        blueprint: data.blueprint,
        createdAt: new Date().toISOString(),
      };
      onAddProject(newProj);
      setSelectedId(newProj.id);
      setDomain('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate project blueprint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F4F4F5]">
          AI Project Mentor &amp; System Architect
        </h1>
        <p className="mt-1 text-sm text-[#C5C9D3]">
          Generate portfolio-grade project blueprints with market gap analysis, visual ERDs, PostgreSQL DDL, REST contracts, and weekly plans.
        </p>
      </div>

      <form
        onSubmit={handleGenerateBlueprint}
        className="grid grid-cols-1 gap-4 cv-surface-3d rounded-xl p-5 sm:grid-cols-12 sm:items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#C5C9D3]">Problem Domain</label>
          <input
            type="text"
            required
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="e.g., Supply Chain Cold-Storage Telemetry"
            className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-[#C5C9D3]">Preferred Stack</label>
          <input
            type="text"
            value={stackPrefs}
            onChange={(e) => setStackPrefs(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-sm font-medium  hover:bg-[#9CEBFF] disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
            Architect Project
          </button>
        </div>
      </form>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}

      {/* Portfolio Selector */}
      <div className="flex flex-wrap gap-2">
        {workspace.projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedId(p.id)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              active?.id === p.id
                ? 'border-[#7CE3FF] cv-btn-3d '
                : 'border-white/10 bg-[#12151C] text-[#C5C9D3] hover:border-white/25'
            }`}
          >
            {p.title} ({p.qualityScore}/100)
          </button>
        ))}
      </div>

      {active && (
        <div className="space-y-6">
          <section className="cv-surface-3d rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
              <div>
                <p className="text-xs text-[#8B8F9A]">{active.domain} · {active.stack}</p>
                <h2 className="mt-1 text-lg font-bold text-[#F4F4F5]">{active.title}</h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold text-[#7CE3FF] tabular-nums">
                  Portfolio Score {active.qualityScore}/100
                </span>
                <button
                  type="button"
                  onClick={handleDownloadReadme}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-[#C5C9D3] hover:border-[#7CE3FF]/45 hover:text-[#7CE3FF] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export README.md
                </button>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#C5C9D3]">
              <strong className="text-[#F4F4F5]">Market Gap: </strong>
              {active.blueprint.marketGap}
            </p>

            {/* Competitor Matrix (FR-05) */}
            {active.blueprint.competitors.length > 0 && (
              <div className="mt-5 overflow-x-auto">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Competitor Gap Matrix</h3>
                <table className="mt-2 w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8B8F9A]">
                      <th className="py-2 pr-4 font-medium">Competitor</th>
                      <th className="py-2 px-3 font-medium">Limitation</th>
                      <th className="py-2 pl-3 font-medium">Your Differentiation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {active.blueprint.competitors.map((c, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-4 font-semibold text-[#F4F4F5]">{c.name}</td>
                        <td className="py-2 px-3 text-[#C5C9D3]">{c.limitation}</td>
                        <td className="py-2 pl-3 font-medium text-[#7CE3FF]">{c.differentiation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Visual Entity-Relationship Diagram Grid */}
            <div className="mt-6">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">
                Relational Entity-Relationship Blueprint
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
                {active.blueprint.entities.map((ent) => (
                  <TiltCard3D
                    key={ent.name}
                    variant="float-depth"
                    maxTilt={8}
                    className="rounded-lg p-4"
                  >
                    <p className="font-mono text-xs font-bold text-[#7CE3FF]">{ent.name}</p>
                    <ul className="mt-2 space-y-1 font-mono text-xs text-[#C5C9D3]">
                      {ent.fields.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                    {ent.relations.length > 0 && (
                      <p className="mt-2 border-t border-white/10 pt-2 text-xs text-[#8B8F9A]">
                        {ent.relations.join(' · ')}
                      </p>
                    )}
                  </TiltCard3D>
                ))}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="cv-surface-3d rounded-xl p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4F4F5]">PostgreSQL DDL Schema</h3>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-[#C5C9D3] hover:border-[#7CE3FF]/45"
                >
                  {copiedSql ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSql ? 'Copied' : 'Copy SQL'}
                </button>
              </div>
              <pre className="mt-3 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                {active.blueprint.sqlDdl}
              </pre>
            </section>

            <section className="cv-surface-3d rounded-xl p-6">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                REST API Contract &amp; Folder Tree
              </h3>
              <div className="mt-3 divide-y divide-white/8">
                {active.blueprint.apiEndpoints.map((ep, idx) => (
                  <div key={idx} className="py-2 text-xs">
                    <span className="font-mono font-semibold text-[#7CE3FF]">{ep.method}</span>{' '}
                    <span className="font-mono text-[#F4F4F5]">{ep.path}</span>
                    <p className="mt-0.5 text-[#8B8F9A]">{ep.description}</p>
                  </div>
                ))}
              </div>
              <pre className="mt-4 overflow-auto rounded-lg bg-[#0F1218] p-3 font-mono text-xs text-[#C5C9D3]">
                {active.blueprint.folderTree}
              </pre>
            </section>
          </div>

          {/* 4-Week Execution Plan (UC-04) */}
          {active.blueprint.weeklyPlan.length > 0 && (
            <section className="cv-surface-3d rounded-xl p-6">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                Week-by-Week Execution Plan
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {active.blueprint.weeklyPlan.map((wp) => (
                  <TiltCard3D
                    key={wp.week}
                    variant="magnetic-lift"
                    maxTilt={7}
                    className="rounded-lg p-4"
                  >
                    <p className="font-mono text-xs font-semibold text-[#7CE3FF]">Week {wp.week}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#C5C9D3]">{wp.deliverable}</p>
                  </TiltCard3D>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

interface StartupBuilderViewProps {
  workspace: WorkspaceState;
  onAddStartup: (venture: StartupVenture) => void;
}

export const StartupBuilderView: React.FC<StartupBuilderViewProps> = ({
  workspace,
  onAddStartup,
}) => {
  const [selectedId, setSelectedId] = useState(workspace.startups[0]?.id || '');
  const [ideaOrDomain, setIdeaOrDomain] = useState('');
  const [targetMarket, setTargetMarket] = useState('University Students & Early-Stage Teams');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active =
    workspace.startups.find((s) => s.id === selectedId) || workspace.startups[0];

  const handleDownloadPitch = () => {
    if (!active) return;
    const md = buildStartupPitchMarkdown(active);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-pitch-deck.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateStartup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaOrDomain.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/startup/generate', {
        method: 'POST',
        body: JSON.stringify({
          ideaOrDomain: ideaOrDomain.trim(),
          targetMarket: targetMarket.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Startup canvas generation failed.');
      const newVenture: StartupVenture = {
        id: `st-${Date.now()}`,
        name: data.name,
        domain: ideaOrDomain.trim(),
        targetMarket: targetMarket.trim(),
        canvas: data.canvas,
        createdAt: new Date().toISOString(),
      };
      onAddStartup(newVenture);
      setSelectedId(newVenture.id);
      setIdeaOrDomain('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate startup canvas.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F4F4F5]">
          AI Startup Builder &amp; Venture Stress-Test
        </h1>
        <p className="mt-1 text-sm text-[#C5C9D3]">
          Validate student micro-SaaS ideas with tarpit warnings, unit economics (CAC/LTV), MoSCoW 4-week MVP scoping, and a 10-slide pitch deck.
        </p>
      </div>

      <form
        onSubmit={handleGenerateStartup}
        className="grid grid-cols-1 gap-4 cv-surface-3d rounded-xl p-5 sm:grid-cols-12 sm:items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-[#C5C9D3]">Startup Idea or Problem</label>
          <input
            type="text"
            required
            value={ideaOrDomain}
            onChange={(e) => setIdeaOrDomain(e.target.value)}
            placeholder="e.g., Automated Compliance Auditing for Small Clinics"
            className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-[#C5C9D3]">Target Market / ICP</label>
          <input
            type="text"
            value={targetMarket}
            onChange={(e) => setTargetMarket(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-sm font-medium  hover:bg-[#9CEBFF] disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            Stress-Test Idea
          </button>
        </div>
      </form>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}

      {/* Saved Ventures Selector */}
      {workspace.startups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {workspace.startups.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedId(st.id)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                active?.id === st.id
                  ? 'border-[#7CE3FF] cv-btn-3d '
                  : 'border-white/10 bg-[#12151C] text-[#C5C9D3] hover:border-white/25'
              }`}
            >
              {st.name} (LTV:CAC {st.canvas.unitEconomics.ltvCacRatio}x)
            </button>
          ))}
        </div>
      )}

      {active && (
        <div className="space-y-6">
          <section className="cv-surface-3d rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
              <div>
                <p className="text-xs text-[#8B8F9A]">{active.domain} · {active.targetMarket}</p>
                <h2 className="mt-1 text-lg font-bold text-[#F4F4F5]">{active.name}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                <span>CAC ${active.canvas.unitEconomics.estimatedCac}</span>
                <span>ARPU ${active.canvas.unitEconomics.monthlyArpu}/mo</span>
                <span>LTV ${active.canvas.unitEconomics.ltv}</span>
                <span className="font-semibold text-emerald-300">
                  LTV:CAC {active.canvas.unitEconomics.ltvCacRatio}x
                </span>
                <button
                  type="button"
                  onClick={handleDownloadPitch}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 font-sans text-xs font-medium text-[#C5C9D3] hover:border-[#7CE3FF]/45 hover:text-[#7CE3FF] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Pitch Deck
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-semibold text-amber-300">Tarpit Risk Warning</h3>
                <p className="mt-1 text-sm text-[#C5C9D3]">{active.canvas.tarpitWarning}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Problem &amp; USP</h3>
                <p className="mt-1 text-sm text-[#C5C9D3]">{active.canvas.problem}</p>
                <p className="mt-2 text-xs font-medium text-[#7CE3FF]">{active.canvas.usp}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Ideal Customer Profile</h3>
                <p className="mt-1 text-sm text-[#C5C9D3]">{active.canvas.icp}</p>
              </div>
            </div>
          </section>

          {/* Competitor Table & SaaS Pricing Model (FR-09) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="cv-surface-3d rounded-xl p-6 lg:col-span-6">
              <h3 className="text-base font-semibold text-[#F4F4F5]">Competitive Landscape</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8B8F9A]">
                      <th className="py-2 pr-3 font-medium">Competitor</th>
                      <th className="py-2 px-3 font-medium">Weakness</th>
                      <th className="py-2 pl-3 font-medium">Your Edge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {active.canvas.competitors.map((c, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-3 font-semibold text-[#F4F4F5]">{c.name}</td>
                        <td className="py-2.5 px-3 text-[#C5C9D3]">{c.weakness}</td>
                        <td className="py-2.5 pl-3 font-medium text-[#7CE3FF]">{c.edge}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="cv-surface-3d rounded-xl p-6 lg:col-span-6">
              <h3 className="text-base font-semibold text-[#F4F4F5]">SaaS Pricing &amp; Revenue Tiers</h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {active.canvas.pricingTiers.map((tier, idx) => (
                  <TiltCard3D
                    key={idx}
                    variant="spring-pop"
                    maxTilt={8}
                    className="rounded-lg p-4"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F4F4F5]">{tier.tier}</p>
                      <span className="font-mono text-sm font-bold text-[#7CE3FF]">{tier.price}</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#C5C9D3]">{tier.target}</p>
                    <p className="mt-1.5 text-xs text-[#8B8F9A]">{tier.limits}</p>
                  </TiltCard3D>
                ))}
              </div>
            </section>
          </div>

          {/* MoSCoW 4-Week MVP Scope + 10-Slide Pitch Deck */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="cv-surface-3d rounded-xl p-6 lg:col-span-5">
              <h3 className="text-base font-semibold text-[#F4F4F5]">
                MoSCoW 4-Week MVP Prioritization
              </h3>
              <div className="mt-4 space-y-4 text-xs">
                {(
                  [
                    ['Must Have (Launch Blockers)', active.canvas.moscowMvp.must],
                    ['Should Have (Week 3–4)', active.canvas.moscowMvp.should],
                    ['Could Have (Post-Pilot)', active.canvas.moscowMvp.could],
                    ['Won’t Have in v1', active.canvas.moscowMvp.wont],
                  ] as const
                ).map(([heading, items]) => (
                  <div key={heading} className="border-b border-white/8 pb-3 last:border-b-0 last:pb-0">
                    <p className="font-semibold text-[#F4F4F5]">{heading}</p>
                    <p className="mt-1 text-[#C5C9D3]">{items.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="cv-surface-3d rounded-xl p-6 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#F4F4F5]">
                  10-Slide Investor Pitch Structure
                </h3>
              </div>
              <div className="mt-4 divide-y divide-white/8">
                {active.canvas.pitchSlides.map((s) => (
                  <div key={s.slide} className="flex items-baseline gap-3 py-2 text-xs">
                    <span className="w-7 font-mono font-semibold text-[#7CE3FF] tabular-nums shrink-0">
                      {String(s.slide).padStart(2, '0')}.
                    </span>
                    <span className="w-36 font-semibold text-[#F4F4F5] shrink-0">{s.title}</span>
                    <span className="text-[#C5C9D3]">{s.keyPoint}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
