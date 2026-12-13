import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Clock,
  FilePlus2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { validateDocumentUpload } from '../utils/careerverse-engine.ts';
import {
  MotionStaggerGroup,
  MotionStaggerItem,
  STUDIO_EASE,
} from './MotionPrimitives.tsx';
import type {
  FlashcardItem,
  KnowledgeDelta,
  QuizQuestion,
  StudyConceptMap,
  StudyDocument,
  WorkspaceState,
} from '../types/careerverse.ts';

interface StudyAssistantViewProps {
  workspace: WorkspaceState;
  onAddDocument: (doc: StudyDocument) => void;
  onAddFlashcards: (cards: Omit<FlashcardItem, 'id'>[]) => void;
  onReviewFlashcard: (cardId: string, quality: number) => void;
  onApplyDeltas: (deltas: KnowledgeDelta[]) => void;
}

export const StudyAssistantView: React.FC<StudyAssistantViewProps> = ({
  workspace,
  onAddDocument,
  onAddFlashcards,
  onReviewFlashcard,
  onApplyDeltas,
}) => {
  const reducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<'rag' | 'concept-map' | 'flashcards' | 'quiz'>('rag');
  const [selectedDocId, setSelectedDocId] = useState<string>(
    workspace.documents[0]?.id || '',
  );
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  // RAG Q&A state
  const [ragQuestion, setRagQuestion] = useState('');
  const [ragLoading, setRagLoading] = useState(false);
  const [ragResult, setRagResult] = useState<{
    answer: string;
    citations: string[];
    maxSimilarity: number;
    groundedInNotes: boolean;
  } | null>(null);
  const [ragError, setRagError] = useState<string | null>(null);

  // Summary & Concept Map state (FR-02)
  const [conceptMap, setConceptMap] = useState<StudyConceptMap | null>(null);
  const [conceptLoading, setConceptLoading] = useState(false);

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Pomodoro state
  const [pomodoroSec, setPomodoroSec] = useState(25 * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);

  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = window.setInterval(() => {
      setPomodoroSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomodoroRunning]);

  const selectedDoc =
    workspace.documents.find((d) => d.id === selectedDocId) ||
    workspace.documents[0];

  const activeCard =
    workspace.flashcards[cardIndex % Math.max(1, workspace.flashcards.length)];

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateDocumentUpload(file.name, file.size, 'PRO');
    if (!validation.allowed) {
      setRagError(validation.reason || 'File failed quarantine validation.');
      return;
    }
    setRagError(null);
    setDocTitle(file.name);
    const text = await file.text();
    const readable = text.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ').replace(/\s{3,}/g, ' ').trim();
    setDocContent(readable.slice(0, 25000));
    setUploadNotice(`Quarantine check passed (${validation.quarantineStatus} · ${(file.size / 1024).toFixed(1)} KB). Ready to index.`);
    setShowUploadForm(true);
  };

  const handleGenerateConceptMap = async () => {
    if (!selectedDoc || conceptLoading) return;
    setConceptLoading(true);
    setRagError(null);
    try {
      const res = await authFetch('/api/ai/study/summary', {
        method: 'POST',
        body: JSON.stringify({
          docTitle: selectedDoc.title,
          content: selectedDoc.content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Concept map generation failed.');
      setConceptMap(data);
      setActiveTab('concept-map');
    } catch (err: unknown) {
      setRagError(err instanceof Error ? err.message : 'Unable to generate concept map.');
    } finally {
      setConceptLoading(false);
    }
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    const newDoc: StudyDocument = {
      id: `doc-${Date.now()}`,
      title: docTitle.trim(),
      fileType: docTitle.split('.').pop()?.toUpperCase() || 'TXT',
      pageCount: Math.max(1, Math.ceil(docContent.length / 1800)),
      content: docContent.trim(),
      summary: docContent.trim().slice(0, 180),
      createdAt: new Date().toISOString(),
    };
    onAddDocument(newDoc);
    setSelectedDocId(newDoc.id);
    setDocTitle('');
    setDocContent('');
    setShowUploadForm(false);
  };

  const handleAskRAG = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !ragQuestion.trim() || ragLoading) return;
    setRagLoading(true);
    setRagError(null);
    try {
      const res = await authFetch('/api/ai/study/ask', {
        method: 'POST',
        body: JSON.stringify({
          question: ragQuestion.trim(),
          docTitle: selectedDoc.title,
          content: selectedDoc.content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'RAG query failed.');
      setRagResult(data);
    } catch (err: unknown) {
      setRagError(err instanceof Error ? err.message : 'Unable to answer study question.');
    } finally {
      setRagLoading(false);
    }
  };

  const handleGenerate = async (mode: 'QUIZ' | 'FLASHCARDS') => {
    if (!selectedDoc || genLoading) return;
    setGenLoading(true);
    setRagError(null);
    try {
      const res = await authFetch('/api/ai/study/generate', {
        method: 'POST',
        body: JSON.stringify({
          docId: selectedDoc.id,
          docTitle: selectedDoc.title,
          content: selectedDoc.content,
          mode,
          count: 4,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed.');

      if (mode === 'QUIZ' && data.quiz) {
        setQuizQuestions(data.quiz);
        setQuizAnswers({});
        setQuizSubmitted(false);
        setActiveTab('quiz');
      } else if (mode === 'FLASHCARDS' && data.flashcards) {
        const nowIso = new Date().toISOString();
        onAddFlashcards(
          data.flashcards.map((fc: { topic: string; front: string; back: string }) => ({
            docId: selectedDoc.id,
            topic: fc.topic,
            front: fc.front,
            back: fc.back,
            repetitions: 0,
            intervalDays: 1,
            easeFactor: 2.5,
            nextReviewAt: nowIso,
            lastReviewedAt: null,
          })),
        );
        setActiveTab('flashcards');
        setCardIndex(workspace.flashcards.length);
        setFlipped(false);
      }
    } catch (err: unknown) {
      setRagError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleRateFlashcard = (quality: number) => {
    if (!activeCard) return;
    onReviewFlashcard(activeCard.id, quality);
    setReviewNotice(
      quality >= 3
        ? `Scheduled "${activeCard.topic}" via SM-2 (recall ${quality}/5).`
        : `Reset "${activeCard.topic}" to 1-day interval for focused revision.`,
    );
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % Math.max(1, workspace.flashcards.length));
  };

  const handleSubmitQuiz = () => {
    setQuizSubmitted(true);
    const missedTopics: Record<string, number> = {};
    const strongTopics: Record<string, number> = {};

    quizQuestions.forEach((q) => {
      if (quizAnswers[q.id] === q.correctIndex) {
        strongTopics[q.topicTag] = (strongTopics[q.topicTag] || 0) + 1;
      } else {
        missedTopics[q.topicTag] = (missedTopics[q.topicTag] || 0) + 1;
      }
    });

    const deltas: KnowledgeDelta[] = [];
    Object.entries(missedTopics).forEach(([topic, misses]) => {
      deltas.push({
        skill: topic,
        delta: -Math.min(6, misses * 3),
        category: 'Core CS',
        evidence: `Missed ${misses} question(s) in Study Assistant quiz`,
      });
    });
    Object.entries(strongTopics).forEach(([topic, hits]) => {
      if (!missedTopics[topic]) {
        deltas.push({
          skill: topic,
          delta: Math.min(5, hits * 2),
          category: 'Core CS',
          evidence: `Answered ${hits} Study Assistant quiz question(s) accurately`,
        });
      }
    });
    if (deltas.length > 0) {
      onApplyDeltas(deltas);
    }
  };

  return (
    <MotionStaggerGroup className="space-y-6">
      {/* Header + Pomodoro Focus Controls */}
      <MotionStaggerItem className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F1419]">
            Study Assistant &amp; SM-2 Spaced Repetition
          </h1>
          <p className="mt-1 text-sm text-[#334155]">
            Upload lecture notes for page-cited RAG Q&amp;A, conceptual quizzes, and SuperMemo-2 flashcard scheduling.
          </p>
        </div>

        {/* Pomodoro Bar */}
        <div className="flex items-center gap-3 cv-surface-3d rounded-xl px-4 py-2">
          <Clock className="h-4 w-4 text-[#525C6A]" />
          <span className="text-xs font-medium text-[#525C6A]">Focus Timer</span>
          <span className="font-mono text-sm font-semibold text-[#0F1419] tabular-nums">
            {formatTimer(pomodoroSec)}
          </span>
          <button
            type="button"
            onClick={() => setPomodoroRunning((r) => !r)}
            aria-label={pomodoroRunning ? 'Pause focus timer' : 'Start focus timer'}
            className="rounded-md border border-[#E2E6ED] p-1.5 text-[#334155] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8]"
          >
            {pomodoroRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setPomodoroRunning(false);
              setPomodoroSec(25 * 60);
            }}
            aria-label="Reset focus timer"
            className="rounded-md border border-[#E2E6ED] p-1.5 text-[#334155] hover:border-[#94A3B8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </MotionStaggerItem>

      {/* Mode Tabs */}
      <MotionStaggerItem className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E6ED] bg-white p-1">
          {(
            [
              ['rag', 'Grounded RAG Q&A'],
              ['concept-map', 'Summary & Concept Map'],
              ['flashcards', `SM-2 Flashcards (${workspace.flashcards.length})`],
              ['quiz', 'AI Quiz Generator'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'cv-btn-3d '
                  : 'text-[#334155] hover:text-[#0F1419]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="cursor-pointer rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs font-medium text-[#334155] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] whitespace-nowrap shrink-0">
            Import File
            <input
              type="file"
              accept=".txt,.md,.markdown,.pdf,.docx,.pptx"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => setShowUploadForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg cv-btn-3d px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Add Study Notes
          </button>
        </div>
      </MotionStaggerItem>

      {uploadNotice && (
        <p className="text-xs font-medium text-emerald-700">{uploadNotice}</p>
      )}

      {/* Add Document Inline Form */}
      <AnimatePresence initial={false}>
        {showUploadForm && (
          <motion.form
            key="study-upload-form"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            onSubmit={handleSaveDocument}
            className="space-y-4 cv-surface-3d rounded-xl p-6"
          >
          <h2 className="text-sm font-semibold text-[#0F1419]">
            Index New Study Material
          </h2>
          <div className="grid grid-cols-1 gap-4">
            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document title (e.g., Computer_Networks_TCP_Congestion.md)"
              className="rounded-lg border border-[#E2E6ED] px-3.5 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
            <textarea
              required
              rows={5}
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              placeholder="Paste lecture notes here. Optional: use '--- Page 1 ---' markers for exact page citations."
              className="rounded-lg border border-[#E2E6ED] px-3.5 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="rounded-lg border border-[#E2E6ED] px-4 py-2 text-xs font-medium text-[#334155]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg cv-btn-3d px-4 py-2 text-xs font-medium"
            >
              Index Document
            </button>
          </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Document Library Selector + Main Workspace */}
      <MotionStaggerItem className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Document Sidebar */}
        <aside className="cv-surface-3d rounded-xl p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#0F1419]">Indexed Documents</h2>
          <p className="mt-0.5 text-xs text-[#525C6A]">
            Select a document to query or generate revision assets
          </p>
          <div className="mt-4 divide-y divide-[#E2E6ED]">
            {workspace.documents.map((doc) => {
              const active = selectedDoc?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`w-full py-3 text-left transition-colors ${
                    active ? 'text-[#1D4ED8]' : 'text-[#334155] hover:text-[#0F1419]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{doc.title}</span>
                    <span className="font-mono text-xs text-[#525C6A] shrink-0">
                      {doc.pageCount}p
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#525C6A]">
                    {doc.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedDoc && (
            <div className="mt-5 space-y-2 border-t border-[#E2E6ED] pt-4">
              <button
                type="button"
                disabled={conceptLoading}
                onClick={handleGenerateConceptMap}
                className="w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs font-medium text-[#0F1419] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {conceptLoading ? 'Mapping Concepts...' : 'Build Summary & Concept Map'}
              </button>
              <button
                type="button"
                disabled={genLoading}
                onClick={() => handleGenerate('QUIZ')}
                className="w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs font-medium text-[#0F1419] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {genLoading ? 'Generating...' : 'Generate Conceptual Quiz'}
              </button>
              <button
                type="button"
                disabled={genLoading}
                onClick={() => handleGenerate('FLASHCARDS')}
                className="w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-xs font-medium text-[#0F1419] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {genLoading ? 'Generating...' : 'Extract SM-2 Flashcards'}
              </button>
            </div>
          )}
        </aside>

        {/* Active Study Panel */}
        <section className="cv-surface-3d rounded-xl p-6 lg:col-span-8">
          {ragError && (
            <p className="mb-4 rounded-lg border border-rose-200 bg-rose-500/12 px-3 py-2 text-xs font-medium text-rose-700">
              {ragError}
            </p>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: STUDIO_EASE }}
            >
          {activeTab === 'rag' && selectedDoc && (
            <div className="space-y-5">
              <div>
                <p className="text-xs text-[#525C6A]">
                  Active Source · {selectedDoc.title} · {selectedDoc.pageCount} pages
                </p>
                <h2 className="mt-1 text-base font-semibold text-[#0F1419]">
                  Ask Grounded Questions with Page Citations
                </h2>
              </div>

              <form onSubmit={handleAskRAG} className="flex gap-2">
                <input
                  type="text"
                  aria-label="Ask a question about your uploaded study notes"
                  value={ragQuestion}
                  onChange={(e) => setRagQuestion(e.target.value)}
                  placeholder="e.g., What are the 4 Coffman conditions for deadlock and how does Banker's Algorithm avoid them?"
                  className="flex-1 rounded-lg border border-[#E2E6ED] px-3.5 py-2.5 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={ragLoading || !ragQuestion.trim()}
                  className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2.5 text-sm font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {ragLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Ask Notes
                </button>
              </form>

              {ragResult ? (
                <motion.div
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: STUDIO_EASE }}
                  className="space-y-3 rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525C6A]">
                    <span>
                      Grounding:{' '}
                      <strong className={ragResult.groundedInNotes ? 'text-emerald-700' : 'text-amber-700'}>
                        {ragResult.groundedInNotes ? 'Verified in Uploaded Notes' : 'Below 0.35 Similarity Threshold'}
                      </strong>
                    </span>
                    <span className="font-mono tabular-nums">
                      Top match similarity: {ragResult.maxSimilarity}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#0F1419] whitespace-pre-wrap">
                    {ragResult.answer}
                  </p>
                  {ragResult.citations.length > 0 && (
                    <p className="border-t border-[#E2E6ED] pt-2 font-mono text-xs text-[#1D4ED8]">
                      Citations: {ragResult.citations.join(' · ')}
                    </p>
                  )}
                </motion.div>
              ) : (
                <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-5">
                  <p className="text-xs font-medium text-[#525C6A]">Document Excerpt</p>
                  <pre className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#334155]">
                    {selectedDoc.content}
                  </pre>
                </div>
              )}
            </div>
          )}

          {activeTab === 'concept-map' && selectedDoc && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#0F1419]">
                    Document Summary &amp; Concept Map
                  </h2>
                  <p className="text-xs text-[#525C6A]">
                    Synthesizes structured takeaways and interlinked concept nodes from {selectedDoc.title}.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={conceptLoading}
                  onClick={handleGenerateConceptMap}
                  className="rounded-lg cv-btn-3d px-3.5 py-2 text-xs font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {conceptLoading ? 'Mapping...' : 'Generate AI Concept Map'}
                </button>
              </div>

              {conceptMap ? (
                <div className="space-y-5">
                  <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-4">
                    <p className="text-xs font-semibold text-[#0F1419]">Executive Summary</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                      {conceptMap.summary}
                    </p>
                    {conceptMap.keyTakeaways.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[#334155]">
                        {conceptMap.keyTakeaways.map((t, idx) => (
                          <li key={idx}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {conceptMap.concepts.map((node, idx) => (
                      <div key={idx} className="cv-surface-3d rounded-xl p-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#1D4ED8]">{node.term}</h3>
                          <span className="text-[11px] font-medium text-[#525C6A]">{node.category}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
                          {node.definition}
                        </p>
                        {node.connectsTo.length > 0 && (
                          <p className="mt-2.5 border-t border-[#E2E6ED] pt-2 font-mono text-[11px] text-[#525C6A]">
                            Links → {node.connectsTo.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-5">
                  <p className="text-xs font-semibold text-[#0F1419]">Indexed Document Overview</p>
                  <p className="text-sm leading-relaxed text-[#334155]">{selectedDoc.summary}</p>
                  <p className="text-xs text-[#525C6A]">
                    Click &ldquo;Generate AI Concept Map&rdquo; to extract a full connected concept graph and exam takeaways.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'flashcards' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0F1419]">
                    SuperMemo-2 Review Deck
                  </h2>
                  <p className="text-xs text-[#525C6A]">
                    Recall rating (0–5) recalculates interval days and ease factor automatically.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#525C6A] tabular-nums">
                  Card {workspace.flashcards.length > 0 ? (cardIndex % workspace.flashcards.length) + 1 : 0} / {workspace.flashcards.length}
                </span>
              </div>

              {reviewNotice && (
                <p className="text-xs font-medium text-emerald-700">{reviewNotice}</p>
              )}

              {activeCard ? (
                <div className="space-y-4">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeCard.id}
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -14 }}
                      transition={{ duration: 0.24, ease: STUDIO_EASE }}
                      className="rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-6"
                    >
                      <div className="flex items-center justify-between text-xs text-[#525C6A]">
                        <span>{activeCard.topic}</span>
                        <span className="font-mono tabular-nums">
                          EF {activeCard.easeFactor.toFixed(2)} · Interval {activeCard.intervalDays}d · Reps {activeCard.repetitions}
                        </span>
                      </div>
                      <p className="mt-4 text-base font-medium leading-relaxed text-[#0F1419]">
                        {activeCard.front}
                      </p>

                      {flipped ? (
                        <motion.div
                          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.22, ease: STUDIO_EASE }}
                          className="mt-5 border-t border-[#E2E6ED] pt-4"
                        >
                          <p className="text-xs font-medium text-[#525C6A]">Answer</p>
                          <p className="mt-1 text-sm leading-relaxed text-[#0F1419]">
                            {activeCard.back}
                          </p>
                        </motion.div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setFlipped(true)}
                          className="mt-6 rounded-lg cv-btn-3d px-4 py-2 text-xs font-medium"
                        >
                          Reveal Answer
                        </button>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {flipped && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#334155]">
                        Rate your recall (SuperMemo-2):
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {[
                          { q: 0, label: '0 Blackout' },
                          { q: 1, label: '1 Wrong' },
                          { q: 2, label: '2 Hard Miss' },
                          { q: 3, label: '3 Hard' },
                          { q: 4, label: '4 Good' },
                          { q: 5, label: '5 Easy' },
                        ].map((btn) => (
                          <button
                            key={btn.q}
                            type="button"
                            onClick={() => handleRateFlashcard(btn.q)}
                            className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
                              btn.q < 3
                                ? 'border-rose-200 bg-rose-500/12 text-rose-700 hover:bg-rose-500/20'
                                : 'border-[#E2E6ED] bg-white text-[#0F1419] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-10 text-center">
                  <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-[#334155]">No flashcards yet.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'quiz' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0F1419]">
                    Conceptual Mastery Quiz
                  </h2>
                  <p className="text-xs text-[#525C6A]">
                    Missed topics automatically log weak-node deltas in your Personal Knowledge Graph.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={genLoading || !selectedDoc}
                  onClick={() => handleGenerate('QUIZ')}
                  className="rounded-lg cv-btn-3d px-3 py-2 text-xs font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {genLoading ? 'Generating...' : 'New Quiz from Notes'}
                </button>
              </div>

              {quizQuestions.length === 0 ? (
                <div className="rounded-lg border border-[#E2E6ED] bg-[#F8F9FB] p-8 text-center">
                  <p className="text-sm text-[#334155]">
                    Click &ldquo;New Quiz from Notes&rdquo; to generate conceptual multiple-choice questions from {selectedDoc?.title}.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {quizQuestions.map((q, qIdx) => {
                    const chosen = quizAnswers[q.id];
                    return (
                      <div key={q.id} className="space-y-3 border-b border-[#E2E6ED] pb-5 last:border-b-0">
                        <p className="text-sm font-medium text-[#0F1419]">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {q.options.map((opt, optIdx) => {
                            const selected = chosen === optIdx;
                            const isCorrect = quizSubmitted && optIdx === q.correctIndex;
                            const isWrong = quizSubmitted && selected && optIdx !== q.correctIndex;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                }
                                className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                  isCorrect
                                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-800'
                                    : isWrong
                                      ? 'border-rose-500/45 bg-rose-500/12 text-rose-800'
                                      : selected
                                        ? 'border-[#1D4ED8] bg-[#EEF2FF] text-[#1D4ED8]'
                                        : 'border-[#E2E6ED] bg-white text-[#334155] hover:border-[#94A3B8]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {quizSubmitted && (
                          <p className="text-xs text-[#334155]">
                            <span className="font-semibold text-[#0F1419]">Explanation: </span>
                            {q.explanation} {q.citation ? `(${q.citation})` : ''}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {!quizSubmitted ? (
                    <button
                      type="button"
                      onClick={handleSubmitQuiz}
                      className="rounded-lg cv-btn-3d px-5 py-2.5 text-sm font-medium"
                    >
                      Submit Quiz &amp; Update PKG
                    </button>
                  ) : (
                    <p className="text-sm font-semibold text-emerald-700">
                      Score:{' '}
                      {
                        quizQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex)
                          .length
                      }{' '}
                      / {quizQuestions.length} · Personal Knowledge Graph updated.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </section>
      </MotionStaggerItem>
    </MotionStaggerGroup>
  );
};
