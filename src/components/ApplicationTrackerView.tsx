import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Briefcase,
  Calendar,
  Columns3,
  Download,
  ExternalLink,
  List,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  APPLICATION_STAGES,
  buildApplicationsCsv,
  computePipelineMetrics,
} from '../utils/productivity-engine.ts';
import type { ApplicationStage, JobApplication } from '../types/careerverse.ts';
import { TiltCard3D } from './TiltCard3D.tsx';

interface ApplicationTrackerViewProps {
  applications: JobApplication[];
  onAddApplication: (app: JobApplication) => void;
  onUpdateStage: (id: string, stage: ApplicationStage) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDeleteApplication: (id: string) => void;
}

const STAGE_ORDER: ApplicationStage[] = [
  'SAVED',
  'APPLIED',
  'OA',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
];

function getNextStage(current: ApplicationStage): ApplicationStage | null {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx < 0 || idx >= 4) return null; // Stop advancing after OFFER
  return STAGE_ORDER[idx + 1];
}

export const ApplicationTrackerView: React.FC<ApplicationTrackerViewProps> = ({
  applications,
  onAddApplication,
  onUpdateStage,
  onUpdateNotes,
  onDeleteApplication,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | ApplicationStage>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Form State
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('Remote');
  const [compensation, setCompensation] = useState('');
  const [stage, setStage] = useState<ApplicationStage>('APPLIED');
  const [nextActionDate, setNextActionDate] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const metrics = useMemo(() => computePipelineMetrics(applications), [applications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (stageFilter !== 'ALL' && a.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        a.company.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q)
      );
    });
  }, [applications, search, stageFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) {
      setFormError('Company name and role title are required.');
      return;
    }
    setFormError(null);
    onAddApplication({
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      company: company.trim(),
      role: role.trim(),
      location: location.trim() || 'Not specified',
      compensation: compensation.trim() || 'TBD',
      stage,
      nextActionDate: nextActionDate || undefined,
      jobUrl: jobUrl.trim() || undefined,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setCompany('');
    setRole('');
    setLocation('Remote');
    setCompensation('');
    setStage('APPLIED');
    setNextActionDate('');
    setJobUrl('');
    setNotes('');
    setShowAddForm(false);
  };

  const handleExportCsv = () => {
    const csv = buildApplicationsCsv(applications);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerverse-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F1419]">
            Job &amp; Internship Application Pipeline
          </h1>
          <p className="mt-1 text-sm text-[#525C6A]">
            Track every real role, assessment deadline, interview loop, and offer in one workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={applications.length === 0}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CBD3DF] bg-[#F8F9FB] px-3.5 py-2 text-xs font-medium text-[#0F1419] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="cv-btn-3d inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {showAddForm ? 'Close Form' : 'Add Application'}
          </button>
        </div>
      </div>

      {/* Pipeline Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <TiltCard3D variant="prism-glare" maxTilt={7} className="rounded-xl p-4">
          <p className="text-xs text-[#525C6A]">Active Opportunities</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0F1419] tabular-nums">
            {metrics.active}
          </p>
          <p className="mt-1 text-xs text-[#525C6A]">{metrics.total} total tracked</p>
        </TiltCard3D>
        <TiltCard3D variant="magnetic-lift" maxTilt={7} className="rounded-xl p-4">
          <p className="text-xs text-[#525C6A]">Interview Loops</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
            {metrics.interviews}
          </p>
          <p className="mt-1 text-xs text-[#525C6A]">{metrics.byStage.OA} in OA stage</p>
        </TiltCard3D>
        <TiltCard3D variant="float-depth" maxTilt={7} className="rounded-xl p-4">
          <p className="text-xs text-[#525C6A]">Callback Rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0F1419] tabular-nums">
            {metrics.responseRatePct}%
          </p>
          <p className="mt-1 text-xs text-[#525C6A]">Submitted to OA/Interview</p>
        </TiltCard3D>
        <TiltCard3D variant="spring-pop" maxTilt={7} className="rounded-xl p-4">
          <p className="text-xs text-[#525C6A]">Offers Received</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {metrics.offers}
          </p>
          <p className="mt-1 text-xs text-[#525C6A]">{metrics.byStage.SAVED} saved to apply</p>
        </TiltCard3D>
      </div>

      {/* Add New Application Form */}
      {showAddForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="cv-surface-3d rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E2E6ED] pb-3">
            <h2 className="text-sm font-semibold text-[#0F1419]">Log New Job Application</h2>
            <span className="text-xs text-[#525C6A]">Saved automatically to your workspace</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-company">
                Company
              </label>
              <input
                id="app-company"
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Stripe, Google, Figma"
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-role">
                Role Title
              </label>
              <input
                id="app-role"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Software Engineer Intern"
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-stage">
                Current Stage
              </label>
              <select
                id="app-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as ApplicationStage)}
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              >
                {APPLICATION_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-date">
                Next Deadline / Interview
              </label>
              <input
                id="app-date"
                type="date"
                value={nextActionDate}
                onChange={(e) => setNextActionDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-location">
                Location
              </label>
              <input
                id="app-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Remote / Bengaluru / NYC"
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-comp">
                Compensation
              </label>
              <input
                id="app-comp"
                type="text"
                value={compensation}
                onChange={(e) => setCompensation(e.target.value)}
                placeholder="e.g., $130k / ₹24 LPA"
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334155]" htmlFor="app-url">
                Job Posting URL (optional)
              </label>
              <input
                id="app-url"
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://company.com/careers/role"
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155]" htmlFor="app-notes">
              Prep Notes &amp; Referral Context
            </label>
            <textarea
              id="app-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recruiter contact, tech stack focus, interview topics to review..."
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          {formError && <p className="text-xs font-medium text-rose-700">{formError}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-[#CBD3DF] px-3.5 py-2 text-xs font-medium text-[#525C6A] hover:text-[#0F1419]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cv-btn-3d rounded-lg px-4 py-2 text-xs whitespace-nowrap"
            >
              Save Application
            </button>
          </div>
        </motion.form>
      )}

      {/* Search + View Toggle Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#525C6A]" />
          <input
            type="text"
            aria-label="Filter applications by company, role, or notes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, role, location, or notes..."
            className="w-full rounded-lg border border-[#E2E6ED] bg-white py-2 pl-9 pr-3 text-xs text-[#0F1419] placeholder:text-[#525C6A] focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#F8F9FB] p-1">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === 'kanban'
                  ? 'bg-white shadow-xs text-[#0F1419]'
                  : 'text-[#525C6A] hover:text-[#0F1419]'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === 'table'
                  ? 'bg-white shadow-xs text-[#0F1419]'
                  : 'text-[#525C6A] hover:text-[#0F1419]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          {viewMode === 'table' && (
            <select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'ALL' | ApplicationStage)}
              className="rounded-lg border border-[#E2E6ED] bg-white px-3 py-1.5 text-xs text-[#0F1419]"
            >
              <option value="ALL">All Stages</option>
              {APPLICATION_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Empty State */}
      {applications.length === 0 ? (
        <div className="cv-surface-3d rounded-2xl p-10 text-center">
          <Briefcase className="mx-auto h-7 w-7 text-[#1D4ED8]" />
          <h2 className="mt-3 text-base font-semibold text-[#0F1419]">
            No applications tracked yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#525C6A]">
            Add your first internship or full-time role to track online assessments, interview dates, referrals, and offers.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="cv-btn-3d mt-5 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Log First Application
          </button>
        </div>
      ) : viewMode === 'kanban' ? (
        /* Kanban Pipeline Board */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {APPLICATION_STAGES.filter((s) => s.id !== 'REJECTED').map((col) => {
            const colApps = filtered.filter((a) => a.stage === col.id);
            return (
              <div
                key={col.id}
                className="flex flex-col rounded-xl border border-[#E2E6ED] bg-[#F1F3F7] p-3.5"
              >
                <div className="flex items-center justify-between border-b border-[#E2E6ED] pb-2.5">
                  <h2 className="text-xs font-semibold text-[#0F1419]">{col.label}</h2>
                  <span className="font-mono text-xs text-[#525C6A] tabular-nums">
                    {colApps.length}
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {colApps.map((app) => {
                    const next = getNextStage(app.stage);
                    return (
                      <motion.div
                        key={app.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#0F1419]">
                              {app.company}
                            </p>
                            <p className="text-xs text-[#334155]">{app.role}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${app.company} application`}
                            onClick={() => onDeleteApplication(app.id)}
                            className="rounded p-1 text-[#525C6A] hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#525C6A]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {app.location}
                          </span>
                          <span className="font-mono text-[#1D4ED8]">{app.compensation}</span>
                        </div>

                        {app.nextActionDate && (
                          <p className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-700">
                            <Calendar className="h-3 w-3" />
                            Next: {app.nextActionDate}
                          </p>
                        )}

                        {app.notes && (
                          <p className="text-xs leading-relaxed text-[#525C6A]">{app.notes}</p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6ED] pt-2">
                          {next ? (
                            <button
                              type="button"
                              onClick={() => onUpdateStage(app.id, next)}
                              className="rounded-md border border-[#1D4ED8]/35 bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap"
                            >
                              Move to{' '}
                              {next === 'OA'
                                ? 'OA'
                                : APPLICATION_STAGES.find((s) => s.id === next)?.label}
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-emerald-700">
                              Offer stage
                            </span>
                          )}

                          {app.jobUrl && (
                            <a
                              href={app.jobUrl}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Open ${app.company} job link`}
                              className="inline-flex items-center gap-1 text-[11px] text-[#525C6A] hover:text-[#0F1419]"
                            >
                              Link
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                  {colApps.length === 0 && (
                    <p className="py-6 text-center text-xs text-[#525C6A]">Empty</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* High-Density Table View */
        <div className="cv-surface-3d overflow-x-auto rounded-xl p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E6ED] text-[#525C6A]">
                <th className="py-2.5 pr-4 font-medium">Company &amp; Role</th>
                <th className="py-2.5 px-3 font-medium">Location</th>
                <th className="py-2.5 px-3 font-medium">Compensation</th>
                <th className="py-2.5 px-3 font-medium">Stage</th>
                <th className="py-2.5 px-3 font-medium">Next Date</th>
                <th className="py-2.5 px-3 font-medium">Notes</th>
                <th className="py-2.5 pl-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6ED]">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-[#F8F9FB]">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-[#0F1419]">{app.company}</p>
                    <p className="text-[#525C6A]">{app.role}</p>
                  </td>
                  <td className="py-3 px-3 text-[#334155]">{app.location}</td>
                  <td className="py-3 px-3 font-mono text-[#1D4ED8] tabular-nums">
                    {app.compensation}
                  </td>
                  <td className="py-3 px-3">
                    <select
                      aria-label={`Stage for ${app.company}`}
                      value={app.stage}
                      onChange={(e) =>
                        onUpdateStage(app.id, e.target.value as ApplicationStage)
                      }
                      className="rounded-md border border-[#CBD3DF] bg-[#F8F9FB] px-2 py-1 text-xs text-[#0F1419]"
                    >
                      {APPLICATION_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#334155] tabular-nums">
                    {app.nextActionDate || '—'}
                  </td>
                  <td className="py-3 px-3 max-w-xs">
                    <input
                      type="text"
                      aria-label={`Notes for ${app.company}`}
                      defaultValue={app.notes}
                      onBlur={(e) => onUpdateNotes(app.id, e.target.value)}
                      placeholder="Add prep note..."
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-[#334155] hover:border-[#E2E6ED] focus:border-[#1D4ED8] focus:bg-[#F8F9FB] focus:outline-none"
                    />
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      aria-label={`Delete ${app.company} application`}
                      onClick={() => onDeleteApplication(app.id)}
                      className="rounded p-1.5 text-[#525C6A] hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
