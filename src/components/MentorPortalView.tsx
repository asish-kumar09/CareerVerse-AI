import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FileText, Loader2, Plus, Search, Send, Trash2, X } from 'lucide-react';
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
import { MENTOR_AVATAR_URL } from '../data/seedWorkspace.ts';
import {
  MotionStaggerGroup,
  MotionStaggerItem,
  STUDIO_EASE,
} from './MotionPrimitives.tsx';
import type {
  CohortStudent,
  ExecutiveDigest,
  MentorFeedbackItem,
  WorkspaceState,
} from '../types/careerverse.ts';

interface MentorPortalViewProps {
  workspace: WorkspaceState;
  onAddFeedback: (item: MentorFeedbackItem) => void;
  onAddCohortStudent: (student: CohortStudent) => void;
  onDeleteCohortStudent: (id: string) => void;
}

export const MentorPortalView: React.FC<MentorPortalViewProps> = ({
  workspace,
  onAddFeedback,
  onAddCohortStudent,
  onDeleteCohortStudent,
}) => {
  const reducedMotion = useReducedMotion();
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'AT_RISK' | 'DEVELOPING' | 'READY'>('ALL');
  const [query, setQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    workspace.cohortStudents[0]?.id || '',
  );
  const [feedbackNote, setFeedbackNote] = useState('');
  const [assignedTask, setAssignedTask] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [digest, setDigest] = useState<ExecutiveDigest | null>(null);
  const [digestLoading, setDigestLoading] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [showAddMentee, setShowAddMentee] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTrack, setNewTrack] = useState('Backend Software Engineer');
  const [newPlacement, setNewPlacement] = useState(65);
  const [newInterview, setNewInterview] = useState(62);
  const [newWeakSkill, setNewWeakSkill] = useState('System Design');

  const filtered = workspace.cohortStudents.filter((s) => {
    const matchesSearch =
      !query.trim() ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.track.toLowerCase().includes(query.toLowerCase());
    if (!matchesSearch) return false;
    if (riskFilter === 'AT_RISK') return s.placementScore < 55;
    if (riskFilter === 'DEVELOPING') return s.placementScore >= 55 && s.placementScore < 75;
    if (riskFilter === 'READY') return s.placementScore >= 75;
    return true;
  });

  const selectedStudent: CohortStudent | undefined =
    filtered.find((s) => s.id === selectedStudentId) || filtered[0];

  const atRiskCount = workspace.cohortStudents.filter((s) => s.placementScore < 55).length;
  const avgScore =
    workspace.cohortStudents.length > 0
      ? Math.round(
          (workspace.cohortStudents.reduce((acc, s) => acc + s.placementScore, 0) /
            workspace.cohortStudents.length) *
            10,
        ) / 10
      : 0;

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !feedbackNote.trim()) return;
    const item: MentorFeedbackItem = {
      id: `mf-${Date.now()}`,
      mentorName: workspace.profile.displayName || 'Mentor',
      studentName: selectedStudent.name,
      note: feedbackNote.trim(),
      assignedTask: assignedTask.trim(),
      createdAt: new Date().toISOString(),
    };
    onAddFeedback(item);
    setFeedbackNote('');
    setAssignedTask('');
    setSavedNotice(`Feedback & revision plan assigned to ${selectedStudent.name}.`);
  };

  const handleAddMentee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const score = Math.max(0, Math.min(100, Number(newPlacement) || 0));
    const interview = Math.max(0, Math.min(100, Number(newInterview) || 0));
    const riskTag: CohortStudent['riskTag'] =
      score < 55 ? 'At Risk' : score < 75 ? 'Developing' : 'Ready';
    const slug = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '');
    const student: CohortStudent = {
      id: `stu-${Date.now()}`,
      name: newName.trim(),
      email: `${slug || 'mentee'}@student.edu`,
      track: newTrack.trim() || 'Software Engineering',
      placementScore: score,
      resumeScore: Math.min(100, Math.round(score + 4)),
      skillScore: score,
      interviewScore: interview,
      codingScore: Math.min(100, Math.round(score + 2)),
      projectScore: Math.min(100, Math.round(score + 3)),
      streakDays: 1,
      riskTag,
      weakestSkills: newWeakSkill
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      lastInterviewSummary: 'Added to active mentorship cohort — awaiting initial mock interview.',
    };
    onAddCohortStudent(student);
    setSelectedStudentId(student.id);
    setNewName('');
    setShowAddMentee(false);
  };

  const handleGenerateMentorDigest = async () => {
    if (!selectedStudent || digestLoading) return;
    setDigestLoading(true);
    setDigestError(null);
    try {
      const res = await authFetch('/api/ai/analytics/digest', {
        method: 'POST',
        body: JSON.stringify({
          studentName: selectedStudent.name,
          targetRole: selectedStudent.track,
          placementScore: selectedStudent.placementScore,
          streakDays: selectedStudent.streakDays,
          skills: selectedStudent.weakestSkills.map((sk, idx) => ({
            id: `w-${idx}`,
            skillName: sk,
            category: 'Priority Gap',
            masteryScore: Math.max(30, selectedStudent.skillScore - 14),
            isRoleRequired: true,
            lastEvidence: selectedStudent.lastInterviewSummary,
            updatedAt: new Date().toISOString(),
          })),
          completedMilestones: Math.round(selectedStudent.placementScore / 15),
          totalMilestones: 8,
          interviewCount: 3,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Digest generation failed.');
      setDigest(data);
    } catch (err: unknown) {
      setDigestError(err instanceof Error ? err.message : 'Unable to generate executive digest.');
    } finally {
      setDigestLoading(false);
    }
  };

  const cohortChartData = workspace.cohortStudents.map((st) => ({
    name: st.name.split(' ')[0],
    placement: st.placementScore,
    interview: st.interviewScore,
  }));

  return (
    <MotionStaggerGroup className="space-y-6">
      {/* Mentor Header */}
      <MotionStaggerItem className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <img
            src={MENTOR_AVATAR_URL}
            alt="Prof. Meera Nair"
            referrerPolicy="no-referrer"
            className="h-12 w-12 rounded-full border border-[#E2E6ED] object-cover"
          />
          <div>
            <p className="text-xs font-medium text-[#525C6A]">
              University Placement Cell · Prof. Meera Nair
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1419]">
              Mentor Cohort Intervention Portal
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
          <div>
            <span className="text-[#525C6A]">Cohort Avg </span>
            <strong className="text-[#0F1419]">{avgScore}/100</strong>
          </div>
          <div>
            <span className="text-[#525C6A]">At-Risk (&lt;55) </span>
            <strong className="text-rose-700">{atRiskCount} students</strong>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMentee((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg cv-btn-3d px-3 py-1.5 font-sans text-xs font-medium whitespace-nowrap"
          >
            {showAddMentee ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAddMentee ? 'Close' : 'Add Mentee'}
          </button>
        </div>
      </MotionStaggerItem>

      <AnimatePresence initial={false}>
        {showAddMentee && (
          <motion.form
            key="add-mentee-form"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            onSubmit={handleAddMentee}
            className="cv-surface-3d grid grid-cols-1 gap-3 rounded-xl p-5 sm:grid-cols-12 sm:items-end"
          >
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-[#334155]">Mentee Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Priya Verma"
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-[#334155]">Target Track</label>
            <input
              type="text"
              value={newTrack}
              onChange={(e) => setNewTrack(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#334155]">Focus Skill Gap</label>
            <input
              type="text"
              value={newWeakSkill}
              onChange={(e) => setNewWeakSkill(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-[#334155]">Score</label>
            <input
              type="number"
              min={0}
              max={100}
              value={newPlacement}
              onChange={(e) => setNewPlacement(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-2.5 py-2 font-mono text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-[#334155]">Mock</label>
            <input
              type="number"
              min={0}
              max={100}
              value={newInterview}
              onChange={(e) => setNewInterview(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-2.5 py-2 font-mono text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full rounded-lg cv-btn-3d px-3 py-2 text-xs font-medium"
            >
              Save Mentee
            </button>
          </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filters & Search */}
      <MotionStaggerItem className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E6ED] bg-white p-1">
          {(
            [
              ['ALL', 'All Mentees'],
              ['AT_RISK', 'At Risk (<55)'],
              ['DEVELOPING', 'Developing (55–74)'],
              ['READY', 'Ready (75+)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRiskFilter(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                riskFilter === id
                  ? 'cv-btn-3d '
                  : 'text-[#334155] hover:text-[#0F1419]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#525C6A]" />
          <input
            type="text"
            aria-label="Filter cohort students"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student or track..."
            className="w-full rounded-lg border border-[#E2E6ED] bg-white py-2 pl-9 pr-3 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
      </MotionStaggerItem>

      {/* Cohort Table + Individual Intervention Panel */}
      <MotionStaggerItem className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="overflow-x-auto cv-surface-3d rounded-xl lg:col-span-7">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E6ED] text-[#525C6A]">
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-3 py-3 font-medium text-right">Score</th>
                <th className="px-3 py-3 font-medium text-right">Resume</th>
                <th className="px-3 py-3 font-medium text-right">Interview</th>
                <th className="px-3 py-3 font-medium text-right">Streak</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6ED]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#525C6A]">
                    No mentees match this filter. Click &ldquo;Add Mentee&rdquo; to track a student.
                  </td>
                </tr>
              ) : (
                filtered.map((st) => {
                  const selected = selectedStudent?.id === st.id;
                  const statusColor =
                    st.placementScore < 55
                      ? 'text-rose-700'
                      : st.placementScore < 75
                        ? 'text-amber-700'
                        : 'text-emerald-700';
                  return (
                    <tr
                      key={st.id}
                      onClick={() => setSelectedStudentId(st.id)}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-[#EEF2FF]' : 'hover:bg-white/6'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(st.id)}
                          className="text-left"
                        >
                          <p className="font-semibold text-[#0F1419]">{st.name}</p>
                          <p className="text-[#525C6A]">{st.track}</p>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-[#0F1419] tabular-nums">
                        {st.placementScore}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#334155] tabular-nums">
                        {st.resumeScore}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#334155] tabular-nums">
                        {st.interviewScore}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#334155] tabular-nums">
                        {st.streakDays}d
                      </td>
                      <td className={`px-4 py-3 font-medium ${statusColor}`}>
                        {st.riskTag}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Remove mentee ${st.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCohortStudent(st.id);
                          }}
                          className="rounded p-1 text-[#525C6A] transition-colors hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* Pre-Call Brief & Feedback Form */}
        <section className="cv-surface-3d rounded-xl p-6 lg:col-span-5">
          <AnimatePresence mode="wait">
            {selectedStudent ? (
              <motion.div
                key={selectedStudent.id}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: STUDIO_EASE }}
                className="space-y-5"
              >
              <div className="border-b border-[#E2E6ED] pb-4">
                <p className="text-xs text-[#525C6A]">AI Pre-Call Brief · {selectedStudent.track}</p>
                <h2 className="mt-1 text-base font-semibold text-[#0F1419]">
                  {selectedStudent.name}
                </h2>
                <p className="mt-1 font-mono text-xs text-[#334155] tabular-nums">
                  Placement {selectedStudent.placementScore}/100 · Skills {selectedStudent.skillScore} · Coding {selectedStudent.codingScore}
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-semibold text-[#0F1419]">Weakest PKG Nodes</p>
                <p className="text-rose-700">{selectedStudent.weakestSkills.join(' · ')}</p>
                <p className="pt-2 font-semibold text-[#0F1419]">Latest Mock Interview Summary</p>
                <p className="leading-relaxed text-[#334155]">
                  {selectedStudent.lastInterviewSummary}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={digestLoading}
                    onClick={handleGenerateMentorDigest}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6ED] px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:border-[#1D4ED8]/45 hover:bg-[#EEF2FF] disabled:opacity-50"
                  >
                    {digestLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                    Generate AI Pre-Call Digest
                  </button>
                </div>
                {digestError && <p className="text-rose-700">{digestError}</p>}
                {digest && (
                  <div className="mt-2 rounded-lg border border-[#1D4ED8]/25 bg-[#EEF2FF] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[#1D4ED8]">{digest.headline}</p>
                      <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                        Velocity {digest.velocityScore}/100
                      </span>
                    </div>
                    <p className="text-[#334155]">{digest.mentorNote}</p>
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmitFeedback} className="space-y-3 border-t border-[#E2E6ED] pt-4">
                <h3 className="text-xs font-semibold text-[#0F1419]">
                  Assign Feedback &amp; Revision Task
                </h3>
                {savedNotice && (
                  <p className="text-xs font-medium text-emerald-700">{savedNotice}</p>
                )}
                <textarea
                  rows={3}
                  required
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder={`Write coaching feedback for ${selectedStudent.name}...`}
                  className="w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                />
                <input
                  type="text"
                  value={assignedTask}
                  onChange={(e) => setAssignedTask(e.target.value)}
                  placeholder="Optional assigned task (e.g., 2 System Design mocks by Friday)"
                  className="w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-xs text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-xs font-medium"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Mentor Feedback
                </button>
              </form>

              {/* Recent Feedback Thread */}
              <div className="space-y-2 border-t border-[#E2E6ED] pt-4">
                <h3 className="text-xs font-semibold text-[#334155]">Recent Feedback Log</h3>
                {workspace.mentorFeedback
                  .filter((f) => f.studentName === selectedStudent.name || workspace.mentorFeedback.length <= 3)
                  .slice(0, 3)
                  .map((fb) => (
                    <div key={fb.id} className="rounded-lg bg-[#F8F9FB] p-3 text-xs">
                      <p className="font-medium text-[#0F1419]">
                        {fb.mentorName} → {fb.studentName}
                      </p>
                      <p className="mt-1 text-[#334155]">{fb.note}</p>
                      {fb.assignedTask && (
                        <p className="mt-1 font-medium text-[#1D4ED8]">
                          Task: {fb.assignedTask}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
              </motion.div>
            ) : (
              <p key="empty-student" className="text-sm text-[#525C6A]">Select a student from the cohort table.</p>
            )}
          </AnimatePresence>
        </section>
      </MotionStaggerItem>

      {/* Cohort Readiness Comparison Chart (US-05 / Section 10) */}
      <MotionStaggerItem>
      <section className="cv-surface-3d rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#0F1419]">
              Cohort Readiness vs. Mock Interview Performance
            </h2>
            <p className="text-xs text-[#525C6A]">
              Identifies mentees with high coding/resume signals who need interview intervention
            </p>
          </div>
          <span className="font-mono text-xs text-[#525C6A]">
            Cyan: Placement Score · Slate: Interview EWMA
          </span>
        </div>
        <div className="mt-4 h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cohortChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#525C6A', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #CBD3DF', backgroundColor: '#FFFFFF', color: '#0F1419',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="placement" name="Placement Score" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="interview" name="Interview Score" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      </MotionStaggerItem>
    </MotionStaggerGroup>
  );
};
