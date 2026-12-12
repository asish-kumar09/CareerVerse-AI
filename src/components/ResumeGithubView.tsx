import React, { useState } from 'react';
import { ExternalLink, FileCheck2, GitBranch, Loader2 } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  GitHubAudit,
  KnowledgeDelta,
  ResumeVersion,
  WorkspaceState,
} from '../types/careerverse.ts';

interface ResumeGithubViewProps {
  workspace: WorkspaceState;
  onAddResumeVersion: (version: ResumeVersion) => void;
  onApplyDeltas: (deltas: KnowledgeDelta[]) => void;
}

export const ResumeGithubView: React.FC<ResumeGithubViewProps> = ({
  workspace,
  onAddResumeVersion,
  onApplyDeltas,
}) => {
  const latest = workspace.resumes[0];
  const [selectedVersionId, setSelectedVersionId] = useState(latest?.id || '');
  const [resumeText, setResumeText] = useState(latest?.resumeText || '');
  const [targetRole, setTargetRole] = useState(
    latest?.targetRole || workspace.profile.targetRole,
  );
  const [jobDescription, setJobDescription] = useState(latest?.jobDescription || '');
  const [githubUsername, setGithubUsername] = useState(
    workspace.profile.githubUsername || latest?.githubAudit?.username || '',
  );
  const [githubAudit, setGithubAudit] = useState<GitHubAudit | null>(
    latest?.githubAudit || null,
  );
  const [syncingGh, setSyncingGh] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applyNotice, setApplyNotice] = useState<string | null>(null);

  const activeVersion =
    workspace.resumes.find((r) => r.id === selectedVersionId) || latest;

  const handleImportResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const cleaned = raw.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ').replace(/\s{3,}/g, ' ').trim();
    setResumeText(cleaned.slice(0, 12000));
    setApplyNotice(`Imported "${file.name}" into resume draft. Click Run ATS & XYZ Audit to score.`);
  };

  const handleApplyRewrite = (original: string, rewritten: string) => {
    const cleanOrig = original.replace(/^[-•*\s]+/, '').trim();
    if (resumeText.includes(cleanOrig)) {
      setResumeText((prev) => prev.replace(cleanOrig, rewritten));
    } else {
      setResumeText((prev) => `${prev.trim()}\n- ${rewritten}`);
    }
    setApplyNotice('Applied XYZ rewrite to your resume draft.');
  };

  const handleSyncGitHub = async () => {
    if (!githubUsername.trim() || syncingGh) return;
    setSyncingGh(true);
    setError(null);
    try {
      const res = await authFetch('/api/integrations/github/sync', {
        method: 'POST',
        body: JSON.stringify({
          githubUsername: githubUsername.trim(),
          resumeText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'GitHub sync failed.');
      setGithubAudit(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to inspect GitHub profile.');
    } finally {
      setSyncingGh(false);
    }
  };

  const handleAnalyzeResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeText.trim() || analyzing) return;
    setAnalyzing(true);
    setError(null);
    try {
      const versionLabel = `v${workspace.resumes.length + 2}.0 — ${targetRole}`;
      const res = await authFetch('/api/ai/resume/analyze', {
        method: 'POST',
        body: JSON.stringify({
          resumeText,
          targetRole,
          jobDescription,
          versionLabel,
          githubAudit,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Resume analysis failed.');

      const newVer: ResumeVersion = {
        id: `res-${Date.now()}`,
        versionLabel,
        targetRole,
        atsScore: data.atsScore,
        resumeText,
        jobDescription,
        missingSkills: data.missingSkills || [],
        rewrites: data.rewrites || [],
        githubAudit,
        createdAt: new Date().toISOString(),
      };
      onAddResumeVersion(newVer);
      setSelectedVersionId(newVer.id);
      if (data.knowledgeDeltas?.length) {
        onApplyDeltas(data.knowledgeDeltas);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to analyze resume.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F4F4F5]">
            Resume Analyzer &amp; GitHub Cross-Audit
          </h1>
          <p className="mt-1 text-sm text-[#C5C9D3]">
            Verify claimed skills against real public GitHub repositories and rewrite weak bullets using Google XYZ metrics.
          </p>
        </div>
        {workspace.resumes.length > 0 && (
          <select
            aria-label="Resume Version History"
            value={activeVersion?.id || ''}
            onChange={(e) => {
              const found = workspace.resumes.find((r) => r.id === e.target.value);
              if (found) {
                setSelectedVersionId(found.id);
                setResumeText(found.resumeText);
                setTargetRole(found.targetRole);
                setJobDescription(found.jobDescription);
                setGithubAudit(found.githubAudit || null);
              }
            }}
            className="rounded-lg border border-white/10 bg-[#12151C] px-3 py-2 text-xs font-medium text-[#F4F4F5]"
          >
            {workspace.resumes.map((v) => (
              <option key={v.id} value={v.id}>
                {v.versionLabel} (ATS {v.atsScore})
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-300" role="alert">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input + GitHub Inspector */}
        <form
          onSubmit={handleAnalyzeResume}
          className="space-y-5 cv-surface-3d rounded-xl p-6 lg:col-span-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#C5C9D3]">
                Target Role
              </label>
              <input
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C5C9D3]">
                GitHub Username (Live Repo Sync)
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="e.g., torvalds"
                  className="min-w-0 flex-1 rounded-lg border border-white/10 px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSyncGitHub}
                  disabled={syncingGh || !githubUsername.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#C5C9D3] hover:border-[#7CE3FF]/45 hover:text-[#7CE3FF] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {syncingGh ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitBranch className="h-3.5 w-3.5" />}
                  Sync
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C5C9D3]">
              Target Job Description (Optional)
            </label>
            <textarea
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste target JD keywords or requirements..."
              className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[#C5C9D3]">
                Resume Content
              </label>
              <label className="cursor-pointer text-xs font-medium text-[#7CE3FF] hover:text-[#7CE3FF]">
                Import Resume / LinkedIn (.txt/.md/.json)
                <input
                  type="file"
                  accept=".txt,.md,.json,.pdf"
                  onChange={handleImportResumeFile}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={11}
              required
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 px-3 py-2 font-mono text-xs leading-relaxed text-[#F4F4F5] focus:border-[#7CE3FF] focus:outline-none"
            />
          </div>

          {applyNotice && (
            <p className="text-xs font-medium text-emerald-300">{applyNotice}</p>
          )}

          <button
            type="submit"
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2.5 text-sm font-medium  hover:bg-[#9CEBFF] disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
            Run ATS &amp; XYZ Audit
          </button>
        </form>

        {/* Right: Audit Results + GitHub Verification */}
        <div className="space-y-6 lg:col-span-6">
          {activeVersion && (
            <section className="cv-surface-3d rounded-xl p-6">
              <div className="flex items-start justify-between border-b border-white/8 pb-4">
                <div>
                  <p className="text-xs text-[#8B8F9A]">{activeVersion.versionLabel}</p>
                  <h2 className="mt-0.5 text-base font-semibold text-[#F4F4F5]">
                    ATS Score &amp; Missing Role Keywords
                  </h2>
                </div>
                <div className="text-right">
                  <span className="font-mono text-3xl font-bold text-[#7CE3FF] tabular-nums">
                    {activeVersion.atsScore}
                  </span>
                  <span className="text-xs text-[#8B8F9A]"> / 100</span>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold text-[#C5C9D3]">Missing Keywords</p>
                <p className="mt-1.5 text-sm text-[#C5C9D3]">
                  {activeVersion.missingSkills.length > 0
                    ? activeVersion.missingSkills.join(' · ')
                    : 'No major missing keywords detected.'}
                </p>
              </div>

              <div className="mt-5 space-y-4 border-t border-white/8 pt-4">
                <p className="text-xs font-semibold text-[#C5C9D3]">
                  Google XYZ Formula Rewrites
                </p>
                {activeVersion.rewrites.map((rw, idx) => (
                  <div key={idx} className="space-y-1.5 border-b border-white/8 pb-3 last:border-b-0 last:pb-0">
                    <p className="text-xs text-[#8B8F9A] line-through">{rw.original}</p>
                    <p className="text-sm font-medium text-[#F4F4F5]">{rw.rewritten}</p>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-[#8B8F9A]">{rw.rationale}</p>
                      <button
                        type="button"
                        onClick={() => handleApplyRewrite(rw.original, rw.rewritten)}
                        className="rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-[#7CE3FF] hover:border-[#7CE3FF]/45 hover:bg-[#7CE3FF]/12 whitespace-nowrap shrink-0"
                      >
                        Apply to Draft
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* GitHub Cross-Verification Panel */}
          {githubAudit && (
            <section className="cv-surface-3d rounded-xl p-6">
              <div className="flex items-center justify-between border-b border-white/8 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#F4F4F5]">
                    GitHub Repository Verification
                  </h2>
                  <p className="text-xs text-[#8B8F9A]">
                    @{githubAudit.username} · {githubAudit.repoCount} repos inspected
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                  Code Signal {githubAudit.codeQualityEstimate}/100
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-emerald-300">Verified in Code</p>
                  <p className="mt-1 text-xs text-[#C5C9D3]">
                    {githubAudit.verifiedSkills.join(' · ') || 'None detected'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-300">Unverified Resume Claims</p>
                  <p className="mt-1 text-xs text-[#C5C9D3]">
                    {githubAudit.unverifiedResumeClaims.join(' · ') || 'All claimed stack items verified'}
                  </p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-white/8 border-t border-white/8">
                {githubAudit.topRepos.map((repo) => (
                  <div key={repo.name} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#7CE3FF] hover:underline"
                      >
                        {repo.name}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <p className="truncate text-xs text-[#8B8F9A]">{repo.description}</p>
                    </div>
                    <span className="font-mono text-xs text-[#8B8F9A] shrink-0 tabular-nums">
                      {repo.language} · ★ {repo.stars}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
