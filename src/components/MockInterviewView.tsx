import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Award, Download, Loader2, Mic, MicOff, Play, Send } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { authFetch } from '../lib/firebase.ts';
import {
  analyzeSpeechMetrics,
  buildInterviewReportMarkdown,
} from '../utils/careerverse-engine.ts';
import {
  MotionStaggerGroup,
  MotionStaggerItem,
  STUDIO_EASE,
} from './MotionPrimitives.tsx';
import type {
  InterviewTurn,
  KnowledgeDelta,
  MockInterviewRecord,
  WorkspaceState,
} from '../types/careerverse.ts';

interface MockInterviewViewProps {
  workspace: WorkspaceState;
  onSaveInterview: (record: MockInterviewRecord) => void;
  onApplyDeltas: (deltas: KnowledgeDelta[]) => void;
}

type RoundType = MockInterviewRecord['roundType'];

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const MockInterviewView: React.FC<MockInterviewViewProps> = ({
  workspace,
  onSaveInterview,
  onApplyDeltas,
}) => {
  const reducedMotion = useReducedMotion();
  const [roundType, setRoundType] = useState<RoundType>('System Design');
  const [targetRole, setTargetRole] = useState(workspace.profile.targetRole);
  const [mode, setMode] = useState<'TEXT' | 'VOICE'>('VOICE');
  const [activeTranscript, setActiveTranscript] = useState<InterviewTurn[]>([]);
  const [answerDraft, setAnswerDraft] = useState('');
  const [inSession, setInSession] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [totalSpokenSec, setTotalSpokenSec] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestEvaluation, setLatestEvaluation] = useState<MockInterviewRecord | null>(
    workspace.interviews[0] || null,
  );
  const [showSavedTranscript, setShowSavedTranscript] = useState(false);

  const handleDownloadReport = (record: MockInterviewRecord) => {
    const md = buildInterviewReportMarkdown(record);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerverse-interview-${record.roundType.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const trendData = [...workspace.interviews]
    .reverse()
    .map((item, idx) => ({
      label: `R${idx + 1} ${item.roundType.split(' ')[0]}`,
      overall: item.overallScore,
      technical: item.technicalScore,
    }));

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  };

  const toggleVoiceCapture = () => {
    if (recording) {
      stopVoiceCapture();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Browser Speech Recognition is unavailable in this environment—type your spoken response directly below.');
      return;
    }
    setError(null);
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let chunk = '';
      for (let i = 0; i < event.results.length; i++) {
        chunk += `${event.results[i][0].transcript} `;
      }
      setAnswerDraft(chunk.trim());
    };
    rec.onerror = () => stopVoiceCapture();
    rec.onend = () => stopVoiceCapture();
    recognitionRef.current = rec;
    rec.start();
    setRecording(true);
    setRecordSeconds(0);
    timerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
      setTotalSpokenSec((t) => t + 1);
    }, 1000);
  };

  const handleStartRound = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/interview/turn', {
        method: 'POST',
        body: JSON.stringify({
          roundType,
          targetRole,
          mode,
          action: 'START',
          transcript: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to start interview.');
      setActiveTranscript([
        {
          speaker: 'interviewer',
          text: data.question,
          timestamp: new Date().toISOString(),
        },
      ]);
      setInSession(true);
      setTotalSpokenSec(0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to start mock interview.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim() || loading) return;
    stopVoiceCapture();

    const candidateTurn: InterviewTurn = {
      speaker: 'candidate',
      text: answerDraft.trim(),
      timestamp: new Date().toISOString(),
    };
    const nextTranscript = [...activeTranscript, candidateTurn];
    setActiveTranscript(nextTranscript);
    setAnswerDraft('');
    setLoading(true);
    setError(null);

    try {
      const res = await authFetch('/api/ai/interview/turn', {
        method: 'POST',
        body: JSON.stringify({
          roundType,
          targetRole,
          mode,
          action: 'NEXT_TURN',
          transcript: nextTranscript,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get follow-up question.');
      setActiveTranscript([
        ...nextTranscript,
        {
          speaker: 'interviewer',
          text: data.question,
          liveHint: data.liveHint,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Interview turn failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishAndScore = async () => {
    if (activeTranscript.length < 2 || loading) return;
    stopVoiceCapture();
    setLoading(true);
    setError(null);

    const candidateText = activeTranscript
      .filter((t) => t.speaker === 'candidate')
      .map((t) => t.text)
      .join(' ');
    const estDuration = Math.max(15, totalSpokenSec || Math.round(candidateText.split(/\s+/).length / 2.2));
    const speech = analyzeSpeechMetrics(candidateText, estDuration);

    try {
      const res = await authFetch('/api/ai/interview/turn', {
        method: 'POST',
        body: JSON.stringify({
          roundType,
          targetRole,
          mode,
          action: 'EVALUATE',
          transcript: activeTranscript,
          wpm: speech.wpm,
          fillerWords: speech.fillerWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evaluation failed.');
      const ev = data.evaluation;

      const record: MockInterviewRecord = {
        id: `int-${Date.now()}`,
        roundType,
        targetRole,
        mode,
        overallScore: ev.overallScore,
        technicalScore: ev.technicalScore,
        communicationScore: ev.communicationScore,
        confidenceScore: ev.confidenceScore,
        starScore: ev.starScore,
        wpm: speech.wpm,
        fillerWords: speech.fillerWords,
        transcript: activeTranscript,
        feedbackSummary: ev.feedbackSummary,
        strengths: ev.strengths || [],
        weaknesses: ev.weaknesses || [],
        createdAt: new Date().toISOString(),
      };
      setLatestEvaluation(record);
      onSaveInterview(record);
      if (ev.knowledgeDeltas?.length) {
        onApplyDeltas(ev.knowledgeDeltas);
      }
      setInSession(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate interview.');
    } finally {
      setLoading(false);
    }
  };

  const liveMetrics = analyzeSpeechMetrics(
    answerDraft,
    Math.max(10, recordSeconds || Math.round(answerDraft.split(/\s+/).filter(Boolean).length / 2.2)),
  );

  return (
    <MotionStaggerGroup className="space-y-6">
      <MotionStaggerItem>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F1419]">
          Mock Interviewer (Voice &amp; Text)
        </h1>
        <p className="mt-1 text-sm text-[#334155]">
          Adaptive turn-by-turn technical, DSA, system design, and behavioral rounds with live WPM, filler-word tracking, and rubric scoring.
        </p>
      </MotionStaggerItem>

      {/* Round Configuration Bar */}
      <MotionStaggerItem className="grid grid-cols-1 gap-4 cv-surface-3d rounded-xl p-5 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-[#334155]">Round Type</label>
          <select
            value={roundType}
            disabled={inSession}
            onChange={(e) => setRoundType(e.target.value as RoundType)}
            className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-sm text-[#0F1419]"
          >
            <option value="System Design">System Design</option>
            <option value="Technical">Technical</option>
            <option value="DSA">DSA Problem Solving</option>
            <option value="Behavioral">Behavioral (STAR)</option>
            <option value="HR">HR &amp; Culture</option>
          </select>
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-[#334155]">Target Role</label>
          <input
            type="text"
            disabled={inSession}
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-sm text-[#0F1419]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#334155]">Mode</label>
          <div className="mt-1 flex rounded-lg bg-[#F8F9FB] p-1">
            {(['VOICE', 'TEXT'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={inSession}
                onClick={() => setMode(m)}
                className={`flex-1 rounded-md py-1 text-xs font-medium ${
                  mode === m ? 'bg-white text-[#0F1419] shadow-xs' : 'text-[#334155]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-span-3">
          {!inSession ? (
            <button
              type="button"
              disabled={loading}
              onClick={handleStartRound}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-sm font-medium disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Start Interview
            </button>
          ) : (
            <button
              type="button"
              disabled={loading || activeTranscript.length < 2}
              onClick={handleFinishAndScore}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
            >
              <Award className="h-4 w-4" />
              Finish &amp; Score
            </button>
          )}
        </div>
      </MotionStaggerItem>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      <MotionStaggerItem className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Interview Room */}
        <section className="flex flex-col cv-surface-3d rounded-xl lg:col-span-7">
          <div className="border-b border-[#E2E6ED] px-6 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1419]">
                {inSession ? `Live ${roundType} Session` : 'Interview Room'}
              </h2>
              <span className="font-mono text-xs text-[#525C6A] tabular-nums">
                Est. {liveMetrics.wpm} WPM · {liveMetrics.fillerWords} fillers · {liveMetrics.pacingAssessment}
              </span>
            </div>
          </div>

          <div className="min-h-[320px] flex-1 space-y-4 overflow-y-auto p-6">
            {activeTranscript.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-[#334155]">
                  Select a round type and click &ldquo;Start Interview&rdquo; to begin.
                </p>
                <p className="mt-1 text-xs text-[#525C6A]">
                  The AI Interviewer asks one adaptive question at a time and updates your Placement EWMA score when finished.
                </p>
              </div>
            ) : (
              activeTranscript.map((turn, idx) => (
                <motion.div
                  key={`${turn.timestamp}-${idx}`}
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: STUDIO_EASE }}
                  className="space-y-1"
                >
                  <p className="text-xs font-semibold text-[#525C6A]">
                    {turn.speaker === 'interviewer' ? 'Senior Staff Interviewer' : workspace.profile.displayName}
                  </p>
                  {turn.liveHint && (
                    <p className="text-xs italic text-[#1D4ED8]">
                      Coach observation: {turn.liveHint}
                    </p>
                  )}
                  <div
                    className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      turn.speaker === 'candidate'
                        ? 'cv-btn-3d '
                        : 'border border-[#E2E6ED] bg-[#F8F9FB] text-[#0F1419]'
                    }`}
                  >
                    {turn.text}
                  </div>
                </motion.div>
              ))
            )}
          </div>

          {inSession && (
            <form onSubmit={handleSubmitAnswer} className="border-t border-[#E2E6ED] p-4 space-y-3">
              <textarea
                rows={3}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Speak using the microphone or type your structured answer..."
                className="w-full rounded-lg border border-[#E2E6ED] px-3.5 py-2.5 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleVoiceCapture}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                    recording
                      ? 'border-rose-500/35 bg-rose-500/12 text-rose-700'
                      : 'border-[#E2E6ED] bg-white text-[#334155] hover:border-[#1D4ED8]/45'
                  }`}
                >
                  {recording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {recording ? `Stop Dictation (${recordSeconds}s)` : 'Dictate Answer'}
                </button>
                <button
                  type="submit"
                  disabled={loading || !answerDraft.trim()}
                  className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-xs font-medium disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Submit Answer
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Right: Rubric Scorecard & Past Rounds */}
        <div className="space-y-6 lg:col-span-5">
          <AnimatePresence mode="wait">
            {latestEvaluation && (
              <motion.section
                key={latestEvaluation.id}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.26, ease: STUDIO_EASE }}
                className="cv-surface-3d rounded-xl p-6 space-y-4"
              >
              <div className="flex items-start justify-between border-b border-[#E2E6ED] pb-4">
                <div>
                  <p className="text-xs text-[#525C6A]">
                    {latestEvaluation.roundType} · {latestEvaluation.mode} · {latestEvaluation.wpm} WPM
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-[#0F1419]">
                    Latest Rubric Scorecard
                  </h2>
                </div>
                <span className="font-mono text-3xl font-bold text-[#1D4ED8] tabular-nums">
                  {latestEvaluation.overallScore}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  ['Technical Depth', latestEvaluation.technicalScore],
                  ['Communication', latestEvaluation.communicationScore],
                  ['Confidence', latestEvaluation.confidenceScore],
                  ['STAR Structure', latestEvaluation.starScore],
                ].map(([label, score]) => (
                  <div key={String(label)} className="rounded-lg bg-[#F8F9FB] p-3">
                    <p className="text-[#525C6A]">{label}</p>
                    <p className="mt-1 font-mono text-base font-semibold text-[#0F1419] tabular-nums">
                      {score}/100
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-sm leading-relaxed text-[#334155]">
                {latestEvaluation.feedbackSummary}
              </p>

              {(latestEvaluation.strengths.length > 0 || latestEvaluation.weaknesses.length > 0) && (
                <div className="grid grid-cols-1 gap-3 border-t border-[#E2E6ED] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-emerald-700">Strengths</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[#334155]">
                      {latestEvaluation.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-amber-700">Focus Areas</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[#334155]">
                      {latestEvaluation.weaknesses.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6ED] pt-3">
                <p className="text-xs text-[#525C6A]">
                  Speech: <span className="font-mono font-semibold text-[#0F1419]">{latestEvaluation.wpm} WPM</span> ·{' '}
                  <span className="font-mono font-semibold text-[#0F1419]">{latestEvaluation.fillerWords}</span> fillers
                </p>
                <div className="flex items-center gap-2">
                  {latestEvaluation.transcript.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowSavedTranscript((s) => !s)}
                      className="rounded-lg border border-[#E2E6ED] px-2.5 py-1 text-xs font-medium text-[#334155] hover:border-[#94A3B8]"
                    >
                      {showSavedTranscript ? 'Hide Transcript' : 'Transcript'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownloadReport(latestEvaluation)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6ED] px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:border-[#1D4ED8]/45 hover:bg-[#EEF2FF]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Report
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {showSavedTranscript && latestEvaluation.transcript.length > 0 && (
                  <motion.div
                    key="saved-transcript"
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: STUDIO_EASE }}
                    className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-3 text-xs"
                  >
                    {latestEvaluation.transcript.map((turn, i) => (
                      <div key={i}>
                        <span className="font-semibold text-[#0F1419]">
                          {turn.speaker === 'interviewer' ? 'Interviewer: ' : 'Candidate: '}
                        </span>
                        <span className="text-[#334155]">{turn.text}</span>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
              </motion.section>
            )}
          </AnimatePresence>

          {trendData.length >= 2 && (
            <section className="cv-surface-3d rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F1419]">Interview Score Trajectory</h2>
              <div className="mt-3 h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #CBD3DF', backgroundColor: '#FFFFFF', color: '#0F1419',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="overall"
                      name="Overall"
                      stroke="#1D4ED8"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <section className="cv-surface-3d rounded-xl p-6">
            <h2 className="text-sm font-semibold text-[#0F1419]">
              Interview History ({workspace.interviews.length})
            </h2>
            <div className="mt-3 divide-y divide-[#E2E6ED]">
              {workspace.interviews.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLatestEvaluation(item);
                    setShowSavedTranscript(false);
                  }}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:text-[#1D4ED8]"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#0F1419]">{item.roundType}</p>
                    <p className="text-xs text-[#525C6A]">{item.targetRole} · {item.mode}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#0F1419] tabular-nums">
                    {item.overallScore}/100
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </MotionStaggerItem>
    </MotionStaggerGroup>
  );
};
