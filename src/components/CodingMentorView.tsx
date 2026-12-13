import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Code2, Loader2, ShieldAlert } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { runStaticCodePreCheck } from '../utils/careerverse-engine.ts';
import {
  MotionStaggerGroup,
  MotionStaggerItem,
  STUDIO_EASE,
} from './MotionPrimitives.tsx';
import type {
  CodingSubmission,
  KnowledgeDelta,
  WorkspaceState,
} from '../types/careerverse.ts';

interface CodingMentorViewProps {
  workspace: WorkspaceState;
  onAddSubmission: (sub: CodingSubmission) => void;
  onApplyDeltas: (deltas: KnowledgeDelta[]) => void;
}

const DEFAULT_SAMPLE_CODE = `// Example: User lookup & coin-change DP helper
async function fetchStudentOrders(db: any, studentId: string) {
  const apiKey = "sk_live_hardcoded_secret_demo";
  const sql = "SELECT * FROM orders WHERE student_id = " + studentId;
  return db.query(sql);
}

function minCoins(coins: number[], amount: number): number {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (a - c >= 0) {
        dp[a] = Math.min(dp[a], dp[a - c] + 1);
      }
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}`;

const CODE_PRESETS = [
  {
    title: 'Order Query Security + Coin Change DP',
    language: 'TypeScript',
    code: DEFAULT_SAMPLE_CODE,
  },
  {
    title: 'Sliding Window Rate Limiter',
    language: 'TypeScript',
    code: `export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(private limit: number, private windowMs: number) {}

  allow(userId: string, now = Date.now()): boolean {
    const queue = (this.hits.get(userId) || []).filter((ts) => now - ts < this.windowMs);
    if (queue.length >= this.limit) {
      this.hits.set(userId, queue);
      return false;
    }
    queue.push(now);
    this.hits.set(userId, queue);
    return true;
  }
}`,
  },
  {
    title: 'Python Auth Token Validator',
    language: 'Python',
    code: `def verify_admin(cursor, username, token):
    secret = "hardcoded_jwt_signing_key_999"
    sql = f"SELECT role FROM users WHERE username = '{username}'"
    cursor.execute(sql)
    row = cursor.fetchone()
    return row is not None and token == secret`,
  },
];

export const CodingMentorView: React.FC<CodingMentorViewProps> = ({
  workspace,
  onAddSubmission,
  onApplyDeltas,
}) => {
  const reducedMotion = useReducedMotion();
  const [language, setLanguage] = useState('TypeScript');
  const [problemTitle, setProblemTitle] = useState('Order Query Security + Coin Change DP');
  const [code, setCode] = useState(DEFAULT_SAMPLE_CODE);
  const [precheck, setPrecheck] = useState<ReturnType<typeof runStaticCodePreCheck> | null>(null);
  const [review, setReview] = useState<CodingSubmission | null>(
    workspace.codingSubmissions[0] || null,
  );
  const [revealedHintLevel, setRevealedHintLevel] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStaticPreCheck = () => {
    const result = runStaticCodePreCheck(language, code);
    setPrecheck(result);
  };

  const handleFullAIReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || loading) return;
    const localPre = runStaticCodePreCheck(language, code);
    setPrecheck(localPre);
    setLoading(true);
    setError(null);
    setRevealedHintLevel(1);

    try {
      const res = await authFetch('/api/ai/coding/review', {
        method: 'POST',
        body: JSON.stringify({
          language,
          problemTitle: problemTitle.trim() || 'Submitted Code',
          code,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Coding review failed.');

      const sub: CodingSubmission = {
        id: `code-${Date.now()}`,
        language,
        problemTitle: problemTitle.trim() || 'Submitted Code',
        code,
        qualityScore: data.qualityScore,
        timeBigO: data.timeBigO,
        spaceBigO: data.spaceBigO,
        securityFlags: data.precheck?.securityFlags || localPre.securityFlags,
        reviewSummary: data.reviewSummary,
        hints: data.hints,
        refactoredCode: data.refactoredCode,
        createdAt: new Date().toISOString(),
      };
      setReview(sub);
      onAddSubmission(sub);
      if (data.knowledgeDeltas?.length) {
        onApplyDeltas(data.knowledgeDeltas);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to review code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionStaggerGroup className="space-y-6">
      <MotionStaggerItem className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F1419]">
            Coding Mentor &amp; OWASP Pre-Check
          </h1>
          <p className="mt-1 text-sm text-[#334155]">
            Run instant static security and cyclomatic complexity checks, followed by Big-O analysis and progressive DSA hints.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CODE_PRESETS.map((preset) => (
            <button
              key={preset.title}
              type="button"
              onClick={() => {
                setProblemTitle(preset.title);
                setLanguage(preset.language);
                setCode(preset.code);
                setPrecheck(null);
              }}
              className="rounded-lg border border-[#E2E6ED] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8]"
            >
              {preset.title.split(' ')[0]} {preset.title.split(' ')[1]}
            </button>
          ))}
        </div>
      </MotionStaggerItem>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}

      <MotionStaggerItem className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Code Editor */}
        <form
          onSubmit={handleFullAIReview}
          className="space-y-4 cv-surface-3d rounded-xl p-6 lg:col-span-7"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334155]">
                Problem / File Context
              </label>
              <input
                type="text"
                value={problemTitle}
                onChange={(e) => setProblemTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155]">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-white px-3 py-2 text-sm text-[#0F1419]"
              >
                <option value="TypeScript">TypeScript</option>
                <option value="Python">Python</option>
                <option value="Java">Java</option>
                <option value="C++">C++</option>
                <option value="SQL">SQL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155]">Source Code</label>
            <textarea
              rows={15}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="mt-1 w-full rounded-lg border border-[#E2E6ED] bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleStaticPreCheck}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E6ED] bg-white px-4 py-2 text-sm font-medium text-[#0F1419] hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] whitespace-nowrap"
            >
              <ShieldAlert className="h-4 w-4 text-amber-700" />
              Run Static OWASP Pre-Check
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2 text-sm font-medium disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Code2 className="h-4 w-4" />}
              Run AI Code &amp; Big-O Review
            </button>
          </div>
        </form>

        {/* Right: Pre-Check & AI Analysis */}
        <div className="space-y-6 lg:col-span-5">
          <AnimatePresence initial={false}>
            {precheck && (
              <motion.section
                key="precheck-panel"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.26, ease: STUDIO_EASE }}
                className="cv-surface-3d rounded-xl p-6"
              >
              <div className="flex items-center justify-between border-b border-[#E2E6ED] pb-3">
                <h2 className="text-base font-semibold text-[#0F1419]">
                  Static Security &amp; AST Pre-Check
                </h2>
                <span className="font-mono text-xs font-semibold text-[#334155] tabular-nums">
                  Complexity {precheck.cyclomaticComplexity} · {precheck.lineCount} lines
                </span>
              </div>

              {precheck.securityFlags.length === 0 ? (
                <div className="mt-4 flex items-center gap-2 text-sm text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Zero OWASP static vulnerabilities detected.</span>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[#E2E6ED]">
                  {precheck.securityFlags.map((flag, i) => (
                    <div key={i} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{flag.rule}</span>
                        {flag.line && (
                          <span className="font-mono text-[#525C6A]">Line {flag.line}</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#334155]">{flag.message}</p>
                    </div>
                  ))}
                </div>
              )}
              </motion.section>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {review && (
              <motion.section
                key={review.id}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: STUDIO_EASE }}
                className="cv-surface-3d rounded-xl p-6 space-y-5"
              >
              <div className="flex items-start justify-between border-b border-[#E2E6ED] pb-4">
                <div>
                  <p className="text-xs text-[#525C6A]">{review.language} · {review.problemTitle}</p>
                  <h2 className="mt-0.5 text-base font-semibold text-[#0F1419]">
                    Complexity &amp; Engineering Review
                  </h2>
                </div>
                <span className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums">
                  {review.qualityScore}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 border-b border-[#E2E6ED] pb-4">
                <div>
                  <p className="text-xs text-[#525C6A]">Time Complexity</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#0F1419]">
                    {review.timeBigO}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#525C6A]">Space Complexity</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#0F1419]">
                    {review.spaceBigO}
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#334155]">{review.reviewSummary}</p>

              {/* Progressive DSA Hints */}
              {review.hints && (
                <div className="space-y-3 border-t border-[#E2E6ED] pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#0F1419]">
                      Progressive DSA Hints
                    </h3>
                    <div className="flex gap-1">
                      {[1, 2, 3].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setRevealedHintLevel(lvl)}
                          className={`rounded px-2 py-1 text-xs font-medium ${
                            revealedHintLevel >= lvl
                              ? 'cv-btn-3d '
                              : 'border border-[#E2E6ED] text-[#334155]'
                          }`}
                        >
                          L{lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                  {revealedHintLevel >= 1 && (
                    <p className="text-xs text-[#334155]">
                      <strong className="text-[#0F1419]">Level 1 (Pattern):</strong> {review.hints.level1Pattern}
                    </p>
                  )}
                  {revealedHintLevel >= 2 && (
                    <p className="text-xs text-[#334155]">
                      <strong className="text-[#0F1419]">Level 2 (Data Structure):</strong> {review.hints.level2DataStructure}
                    </p>
                  )}
                  {revealedHintLevel >= 3 && (
                    <p className="text-xs text-[#334155]">
                      <strong className="text-[#0F1419]">Level 3 (Optimal Approach):</strong> {review.hints.level3OptimalApproach}
                    </p>
                  )}
                </div>
              )}

              {review.refactoredCode && (
                <div className="border-t border-[#E2E6ED] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F1419]">
                      <Code2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      <span>Refactored Optimal Code</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCode(review.refactoredCode || code)}
                      className="text-xs font-medium text-[#1D4ED8] hover:text-[#1D4ED8]"
                    >
                      Load into Editor
                    </button>
                  </div>
                  <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
                    {review.refactoredCode}
                  </pre>
                </div>
              )}
              </motion.section>
            )}
          </AnimatePresence>

          {workspace.codingSubmissions.length > 0 && (
            <section className="cv-surface-3d rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F1419]">
                Recent Submissions ({workspace.codingSubmissions.length})
              </h2>
              <div className="mt-3 divide-y divide-[#E2E6ED]">
                {workspace.codingSubmissions.slice(0, 5).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setReview(sub);
                      setProblemTitle(sub.problemTitle);
                      setLanguage(sub.language);
                      setCode(sub.code);
                    }}
                    className="flex w-full items-center justify-between py-2 text-left text-xs hover:text-[#1D4ED8]"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate font-semibold text-[#0F1419]">{sub.problemTitle}</p>
                      <p className="font-mono text-[#525C6A]">
                        {sub.language} · {sub.timeBigO} / {sub.spaceBigO}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums shrink-0">
                      {sub.qualityScore}/100
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </MotionStaggerItem>
    </MotionStaggerGroup>
  );
};
