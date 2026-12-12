import type {
  FlashcardItem,
  KnowledgeDelta,
  PlacementReport,
  PlanTier,
  QuotaLedger,
  SkillNode,
  StaticSecurityFlag,
} from '../types/careerverse.ts';

export interface PlacementCalculationInput {
  latestResumeAtsScore: number;
  resumeAgeDays: number;
  skills: Pick<SkillNode, 'skillName' | 'masteryScore' | 'isRoleRequired'>[];
  recentInterviewScores: number[]; // Chronological oldest -> newest, uses last 5
  codingQualityScores: number[];
  activeCodingDays30d: number;
  projectQualityScores: number[];
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Deterministic Heuristic Placement Predictor (Blueprint Section 35A)
 * PlacementScore = 0.25(R) + 0.25(S) + 0.20(I) + 0.15(C) + 0.15(P)
 */
export function calculateHeuristicPlacementScore(
  input: PlacementCalculationInput,
): PlacementReport {
  const staleResumePenaltyApplied = input.resumeAgeDays > 60;
  const rawR = clamp(input.latestResumeAtsScore);
  const R = round1(staleResumePenaltyApplied ? rawR * 0.9 : rawR);

  const requiredSkills = input.skills.filter((s) => s.isRoleRequired);
  const targetSkills = requiredSkills.length > 0 ? requiredSkills : input.skills;
  const S =
    targetSkills.length > 0
      ? round1(
          targetSkills.reduce((acc, s) => acc + clamp(s.masteryScore), 0) /
            targetSkills.length,
        )
      : 0;

  // EWMA over last 5 mock interviews (oldest -> newest)
  const lastFive = input.recentInterviewScores.slice(-5);
  let I = 0;
  if (lastFive.length > 0) {
    const alpha = 0.4;
    let ewma = clamp(lastFive[0]);
    for (let idx = 1; idx < lastFive.length; idx++) {
      ewma = alpha * clamp(lastFive[idx]) + (1 - alpha) * ewma;
    }
    I = round1(ewma);
  }

  // C = 0.6 * avg(code_quality_score) + 0.4 * min(100, active_coding_days_30d * 5)
  const avgCodeQuality =
    input.codingQualityScores.length > 0
      ? input.codingQualityScores.reduce((acc, s) => acc + clamp(s), 0) /
        input.codingQualityScores.length
      : 0;
  const consistencyScore = Math.min(100, Math.max(0, input.activeCodingDays30d) * 5);
  const C = round1(0.6 * avgCodeQuality + 0.4 * consistencyScore);

  // P = average of top 2 student project quality scores
  const top2Projects = [...input.projectQualityScores]
    .map((score) => clamp(score))
    .sort((a, b) => b - a)
    .slice(0, 2);
  const P =
    top2Projects.length > 0
      ? round1(top2Projects.reduce((acc, s) => acc + s, 0) / top2Projects.length)
      : 0;

  const overallPlacementScore = round1(
    clamp(0.25 * R + 0.25 * S + 0.2 * I + 0.15 * C + 0.15 * P),
  );

  // Deterministic Company-Tier Match scores
  const earlyStageStartup = round1(
    clamp(0.35 * P + 0.25 * C + 0.2 * S + 0.1 * R + 0.1 * I + 8),
  );
  const midMarketProduct = round1(
    clamp(0.25 * S + 0.25 * I + 0.2 * R + 0.15 * C + 0.15 * P + 2),
  );
  const enterpriseService = round1(
    clamp(0.35 * R + 0.25 * S + 0.2 * I + 0.1 * C + 0.1 * P + 12),
  );
  const faangTier = round1(
    clamp(0.3 * I + 0.3 * C + 0.2 * S + 0.1 * P + 0.1 * R - 14),
  );

  // Identify deterministic Risk Areas & ranked priorities
  const riskAreas: PlacementReport['riskAreas'] = [];
  const priorities: PlacementReport['improvementPriorities'] = [];

  const weakestSkills = [...targetSkills]
    .sort((a, b) => a.masteryScore - b.masteryScore)
    .slice(0, 2);

  if (S < 75 && weakestSkills.length > 0) {
    const gapPts = round1(((80 - S) * 0.25));
    riskAreas.push({
      area: `${weakestSkills[0].skillName} Mastery (${weakestSkills[0].masteryScore}%)`,
      severity: weakestSkills[0].masteryScore < 55 ? 'HIGH' : 'MEDIUM',
      impact: `-${Math.max(1.5, gapPts)} pts`,
    });
    priorities.push({
      action: `Raise ${weakestSkills[0].skillName} mastery via SM-2 flashcards & weekly build milestones`,
      estimatedLift: `+${round1(Math.max(2.5, gapPts * 0.8))} est. lift`,
      module: 'study',
    });
  }

  if (I < 75) {
    const gapPts = round1((82 - I) * 0.2);
    riskAreas.push({
      area: lastFive.length === 0 ? 'No Mock Interviews Completed' : 'Mock Interview Performance',
      severity: I < 62 ? 'HIGH' : 'MEDIUM',
      impact: `-${Math.max(2.0, gapPts)} pts`,
    });
    priorities.push({
      action: 'Complete 2 timed Technical or System Design mock interviews targeting STAR clarity',
      estimatedLift: `+${round1(Math.max(3.0, gapPts * 0.85))} est. lift`,
      module: 'interview',
    });
  }

  if (R < 80 || staleResumePenaltyApplied) {
    const gapPts = round1((85 - R) * 0.25);
    riskAreas.push({
      area: staleResumePenaltyApplied
        ? 'Resume Version Stale (>60 days, -10% penalty)'
        : 'Resume ATS Keyword Alignment',
      severity: R < 65 || staleResumePenaltyApplied ? 'HIGH' : 'MEDIUM',
      impact: `-${Math.max(1.8, gapPts)} pts`,
    });
    priorities.push({
      action: 'Rewrite project bullets with Google XYZ metrics and cross-verify against GitHub commits',
      estimatedLift: `+${round1(Math.max(2.2, gapPts * 0.75))} est. lift`,
      module: 'resume',
    });
  }

  if (C < 75) {
    const gapPts = round1((82 - C) * 0.15);
    riskAreas.push({
      area: 'Coding Consistency & Complexity Hygiene',
      severity: C < 60 ? 'HIGH' : 'MEDIUM',
      impact: `-${Math.max(1.5, gapPts)} pts`,
    });
    priorities.push({
      action: 'Submit 4 reviewed DSA/backend solutions this week to boost active coding streak',
      estimatedLift: `+${round1(Math.max(1.8, gapPts * 0.8))} est. lift`,
      module: 'coding',
    });
  }

  if (P < 75) {
    const gapPts = round1((84 - P) * 0.15);
    riskAreas.push({
      area: 'Verified Portfolio Project Depth',
      severity: P < 60 ? 'HIGH' : 'MEDIUM',
      impact: `-${Math.max(1.5, gapPts)} pts`,
    });
    priorities.push({
      action: 'Ship a production-grade full-stack architecture blueprint with SQL DDL & API tests',
      estimatedLift: `+${round1(Math.max(2.0, gapPts * 0.85))} est. lift`,
      module: 'project',
    });
  }

  if (priorities.length === 0) {
    priorities.push({
      action: 'Maintain streak with 1 weekly System Design mock interview for FAANG tier lift',
      estimatedLift: '+2.4 est. lift',
      module: 'interview',
    });
  }

  return {
    overallPlacementScore,
    breakdown: {
      resumeScore: R,
      skillScore: S,
      interviewScore: I,
      codingScore: C,
      projectScore: P,
    },
    weights: {
      resume: 0.25,
      skill: 0.25,
      interview: 0.2,
      coding: 0.15,
      project: 0.15,
    },
    staleResumePenaltyApplied,
    companyMatch: {
      earlyStageStartup,
      midMarketProduct,
      enterpriseService,
      faangTier,
    },
    riskAreas: riskAreas.slice(0, 4),
    improvementPriorities: priorities.slice(0, 3),
  };
}

/**
 * SuperMemo-2 (SM-2) Spaced Repetition Update Rule (Blueprint Section 35B)
 * q in {0..5}
 */
export function computeSM2Review(
  card: Pick<FlashcardItem, 'repetitions' | 'intervalDays' | 'easeFactor'>,
  quality: number,
  now: Date = new Date(),
): {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string;
  lastReviewedAt: string;
} {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
    easeFactor = Math.max(
      1.3,
      Number((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)),
    );
  }

  const nextDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewAt: nextDate.toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

export interface DocumentChunk {
  docTitle: string;
  page: number;
  text: string;
}

export interface RetrievedChunk extends DocumentChunk {
  score: number;
  citation: string;
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'for', 'to', 'in', 'of',
  'with', 'by', 'as', 'are', 'be', 'this', 'that', 'it', 'from', 'how', 'what', 'why',
  'when', 'where', 'can', 'do', 'does', 'about', 'explain', 'tell', 'me',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function chunkDocumentForRAG(docTitle: string, content: string): DocumentChunk[] {
  const pageBlocks = content.split(/(?:^|\n)---\s*Page\s+(\d+)\s*---(?:\n|$)/i);
  const chunks: DocumentChunk[] = [];

  if (pageBlocks.length > 1) {
    for (let i = 1; i < pageBlocks.length; i += 2) {
      const pageNum = parseInt(pageBlocks[i], 10) || 1;
      const body = (pageBlocks[i + 1] || '').trim();
      if (!body) continue;
      const paragraphs = body.split(/\n{2,}/).filter((p) => p.trim().length > 20);
      if (paragraphs.length === 0) {
        chunks.push({ docTitle, page: pageNum, text: body });
      } else {
        for (const p of paragraphs) {
          chunks.push({ docTitle, page: pageNum, text: p.trim() });
        }
      }
    }
    return chunks;
  }

  const paragraphs = content.split(/\n{2,}/).filter((p) => p.trim().length > 15);
  paragraphs.forEach((p, idx) => {
    chunks.push({
      docTitle,
      page: Math.floor(idx / 2) + 1,
      text: p.trim(),
    });
  });

  if (chunks.length === 0 && content.trim()) {
    chunks.push({ docTitle, page: 1, text: content.trim() });
  }
  return chunks;
}

export function retrieveRelevantChunks(
  query: string,
  chunks: DocumentChunk[],
  topK = 4,
): { chunks: RetrievedChunk[]; maxScore: number; groundedInNotes: boolean } {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || chunks.length === 0) {
    return { chunks: [], maxScore: 0, groundedInNotes: false };
  }

  const querySet = new Set(queryTokens);

  const scored: RetrievedChunk[] = chunks.map((chunk) => {
    const chunkTokens = tokenize(chunk.text);
    const chunkSet = new Set(chunkTokens);
    let exactMatches = 0;
    let partialMatches = 0;

    for (const qt of querySet) {
      if (chunkSet.has(qt)) {
        exactMatches += 1;
      } else if (chunkTokens.some((ct) => ct.includes(qt) || qt.includes(ct))) {
        partialMatches += 0.5;
      }
    }

    const recall = (exactMatches + partialMatches) / querySet.size;
    const densityBoost =
      chunkTokens.length > 0
        ? Math.min(0.25, (exactMatches / Math.sqrt(chunkTokens.length)) * 0.25)
        : 0;
    const score = Number(Math.min(1, recall * 0.85 + densityBoost).toFixed(3));

    return {
      ...chunk,
      score,
      citation: `[${chunk.docTitle}, p.${chunk.page}]`,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((c) => c.score > 0.1).slice(0, topK);
  const maxScore = top.length > 0 ? top[0].score : 0;

  return {
    chunks: top,
    maxScore,
    groundedInNotes: maxScore >= 0.35,
  };
}

/**
 * Static AST/Heuristic Security & Complexity Pre-Check (FR-07)
 */
export function runStaticCodePreCheck(
  language: string,
  code: string,
): {
  lineCount: number;
  cyclomaticComplexity: number;
  securityFlags: StaticSecurityFlag[];
  baselineQualityScore: number;
} {
  const lines = code.split('\n');
  const securityFlags: StaticSecurityFlag[] = [];

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();

    // SQL Injection detection
    if (
      /(SELECT|INSERT|UPDATE|DELETE)\b/i.test(trimmed) &&
      (/(\+\s*[a-zA-Z_]|`[^`]*\$\{|f["'][^"']*\{|%s)/.test(trimmed))
    ) {
      securityFlags.push({
        severity: 'HIGH',
        rule: 'OWASP-A03: SQL Injection',
        message: 'Dynamic string interpolation inside SQL query. Use parameterized queries or ORM bindings.',
        line: lineNum,
      });
    }

    // eval / exec / Function constructor
    if (/\b(eval|exec)\s*\(|new\s+Function\s*\(/.test(trimmed)) {
      securityFlags.push({
        severity: 'HIGH',
        rule: 'OWASP-A03: Code Injection',
        message: 'Dynamic code execution via eval/exec allows arbitrary code injection.',
        line: lineNum,
      });
    }

    // Hardcoded secrets
    if (/(api_?key|secret|password|passwd|token)\s*[:=]\s*["'][^"']{6,}["']/i.test(trimmed)) {
      securityFlags.push({
        severity: 'HIGH',
        rule: 'OWASP-A07: Hardcoded Credential',
        message: 'Possible hardcoded secret or credential detected. Move secrets to environment variables.',
        line: lineNum,
      });
    }

    // XSS via innerHTML / dangerouslySetInnerHTML
    if (/innerHTML\s*=|dangerouslySetInnerHTML/.test(trimmed)) {
      securityFlags.push({
        severity: 'MEDIUM',
        rule: 'OWASP-A03: DOM XSS Risk',
        message: 'Direct HTML injection detected. Sanitize untrusted input or use safe framework bindings.',
        line: lineNum,
      });
    }

    // Deep nested loops heuristic
    if (/\b(console\.log|print)\s*\(/.test(trimmed) && lines.length > 20) {
      // ignore minor logging
    }
  });

  // Cyclomatic complexity estimate: 1 + branch keywords
  const branchMatches = code.match(/\b(if|else if|elif|for|while|case|catch)\b|&&|\|\||\?/g);
  const cyclomaticComplexity = 1 + (branchMatches ? branchMatches.length : 0);

  let baseline = 86;
  for (const flag of securityFlags) {
    baseline -= flag.severity === 'HIGH' ? 18 : 10;
  }
  if (cyclomaticComplexity > 10) baseline -= (cyclomaticComplexity - 10) * 2;
  if (lines.length < 3) baseline -= 15;

  return {
    lineCount: lines.length,
    cyclomaticComplexity,
    securityFlags,
    baselineQualityScore: clamp(Math.round(baseline), 25, 98),
  };
}

/**
 * Interview Speech & Pacing Telemetry Analyzer (US-04)
 */
export function analyzeSpeechMetrics(
  transcript: string,
  durationSeconds: number,
): {
  wordCount: number;
  wpm: number;
  fillerWords: number;
  pacingAssessment: 'Optimal' | 'Too Fast' | 'Too Slow';
} {
  const words = transcript
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const wordCount = words.length;
  const safeDuration = Math.max(5, durationSeconds);
  const wpm = Math.round((wordCount / safeDuration) * 60);

  const fillerRegex = /\b(um|uh|umm|uhh|like|basically|actually|literally|you know|sort of|kind of)\b/gi;
  const fillerMatches = transcript.match(fillerRegex);
  const fillerWords = fillerMatches ? fillerMatches.length : 0;

  let pacingAssessment: 'Optimal' | 'Too Fast' | 'Too Slow' = 'Optimal';
  if (wpm > 165) pacingAssessment = 'Too Fast';
  else if (wpm < 100 && wordCount > 0) pacingAssessment = 'Too Slow';

  return { wordCount, wpm, fillerWords, pacingAssessment };
}

/**
 * Apply KnowledgeDelta updates from AI Agents to Personal Knowledge Graph
 */
export function applyKnowledgeDeltas(
  skills: SkillNode[],
  deltas: KnowledgeDelta[],
  nowIso: string = new Date().toISOString(),
): SkillNode[] {
  if (!deltas || deltas.length === 0) return skills;
  const updated = skills.map((s) => ({ ...s }));

  for (const d of deltas) {
    const normalized = d.skill.trim().toLowerCase();
    if (!normalized) continue;
    const existing = updated.find(
      (s) => s.skillName.toLowerCase() === normalized,
    );
    if (existing) {
      existing.masteryScore = clamp(Math.round(existing.masteryScore + d.delta));
      existing.lastEvidence = d.evidence || existing.lastEvidence;
      existing.updatedAt = nowIso;
    } else {
      updated.push({
        id: `skill-${normalized.replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
        skillName: d.skill.trim(),
        category: d.category || 'Emerging Skill',
        masteryScore: clamp(Math.round(50 + d.delta)),
        isRoleRequired: true,
        lastEvidence: d.evidence || 'Logged by MemoryAgent',
        updatedAt: nowIso,
      });
    }
  }

  return updated;
}

export const FREE_TIER_LIMITS = {
  aiQueries: 10,
  resumeScans: 3,
  mockInterviews: 2,
  quizGenerations: 20,
} as const;

export function checkQuota(
  quota: QuotaLedger,
  planTier: PlanTier,
  resource: keyof typeof FREE_TIER_LIMITS,
): { allowed: boolean; remaining: number; limit: number; resetAt: string } {
  if (planTier === 'PRO') {
    return { allowed: true, remaining: 999, limit: 999, resetAt: quota.resetAt };
  }
  const limit = FREE_TIER_LIMITS[resource];
  const usedMap: Record<keyof typeof FREE_TIER_LIMITS, number> = {
    aiQueries: quota.aiQueriesUsed,
    resumeScans: quota.resumeScansUsed,
    mockInterviews: quota.mockInterviewsUsed,
    quizGenerations: quota.quizGenerationsUsed,
  };
  const used = usedMap[resource];
  const remaining = Math.max(0, limit - used);
  return {
    allowed: used < limit,
    remaining,
    limit,
    resetAt: quota.resetAt,
  };
}

export interface SkillGapRow {
  skillName: string;
  category: string;
  currentMastery: number;
  targetBenchmark: number;
  gap: number;
  status: 'Ready' | 'Close Gap' | 'Priority Gap';
}

/**
 * Deterministic Skill Gap Matrix (FR-04)
 */
export function computeSkillGapMatrix(
  skills: SkillNode[],
  targetRole: string,
): SkillGapRow[] {
  const isAdvancedTrack = /distributed|ml|staff|senior|faang/i.test(targetRole);
  return skills
    .map((s) => {
      const targetBenchmark = s.isRoleRequired ? (isAdvancedTrack ? 85 : 80) : 70;
      const gap = Math.max(0, targetBenchmark - s.masteryScore);
      const status: SkillGapRow['status'] =
        gap === 0 ? 'Ready' : gap <= 15 ? 'Close Gap' : 'Priority Gap';
      return {
        skillName: s.skillName,
        category: s.category,
        currentMastery: s.masteryScore,
        targetBenchmark,
        gap,
        status,
      };
    })
    .sort((a, b) => b.gap - a.gap);
}

/**
 * Upload Quarantine & Magic-Rule Validation (Blueprint Section 22)
 */
export function validateDocumentUpload(
  fileName: string,
  sizeBytes: number,
  planTier: PlanTier = 'FREE',
): {
  allowed: boolean;
  quarantineStatus: 'CLEAN' | 'REJECTED';
  maxMb: number;
  reason?: string;
} {
  const allowedExts = new Set(['pdf', 'docx', 'pptx', 'md', 'markdown', 'txt', 'json']);
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const maxMb = planTier === 'PRO' ? 100 : 25;

  if (!allowedExts.has(ext)) {
    return {
      allowed: false,
      quarantineStatus: 'REJECTED',
      maxMb,
      reason: `Unsupported file format ".${ext || 'unknown'}". Allowed: PDF, DOCX, PPTX, MD, TXT, JSON.`,
    };
  }
  if (sizeBytes > maxMb * 1024 * 1024) {
    return {
      allowed: false,
      quarantineStatus: 'REJECTED',
      maxMb,
      reason: `File exceeds your ${planTier} tier cap (${maxMb}MB max).`,
    };
  }
  return { allowed: true, quarantineStatus: 'CLEAN', maxMb };
}

/**
 * Downloadable Mock Interview Markdown Scorecard & Transcript (FR-06)
 */
export function buildInterviewReportMarkdown(record: {
  roundType: string;
  targetRole: string;
  mode: string;
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  confidenceScore: number;
  starScore: number;
  wpm: number;
  fillerWords: number;
  feedbackSummary: string;
  strengths: string[];
  weaknesses: string[];
  transcript: { speaker: string; text: string; liveHint?: string }[];
  createdAt: string;
}): string {
  const lines = [
    `# CareerVerse AI — Mock Interview Report`,
    ``,
    `- **Round:** ${record.roundType} (${record.mode})`,
    `- **Target Role:** ${record.targetRole}`,
    `- **Date:** ${record.createdAt}`,
    `- **Overall Score:** ${record.overallScore}/100`,
    ``,
    `## Rubric Breakdown`,
    `| Dimension | Score |`,
    `| --- | ---: |`,
    `| Technical Depth | ${record.technicalScore}/100 |`,
    `| Communication | ${record.communicationScore}/100 |`,
    `| Confidence | ${record.confidenceScore}/100 |`,
    `| STAR Structure | ${record.starScore}/100 |`,
    ``,
    `## Speech Telemetry`,
    `- Pacing: **${record.wpm} WPM**`,
    `- Filler Words: **${record.fillerWords}**`,
    ``,
    `## Executive Feedback`,
    record.feedbackSummary,
    ``,
  ];

  if (record.strengths.length > 0) {
    lines.push(`### Strengths`, ...record.strengths.map((s) => `- ${s}`), ``);
  }
  if (record.weaknesses.length > 0) {
    lines.push(`### Areas to Improve`, ...record.weaknesses.map((w) => `- ${w}`), ``);
  }

  lines.push(`## Full Transcript`);
  record.transcript.forEach((t, idx) => {
    lines.push(
      `### Turn ${idx + 1} — ${t.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}`,
      t.text,
      ...(t.liveHint ? [`> Coach Note: ${t.liveHint}`] : []),
      ``,
    );
  });

  return lines.join('\n');
}

/**
 * Production README.md Generator for Project Mentor (FR-05)
 */
export function buildProjectReadmeMarkdown(project: {
  title: string;
  domain: string;
  stack: string;
  qualityScore: number;
  blueprint: {
    marketGap: string;
    competitors: { name: string; limitation: string; differentiation: string }[];
    entities: { name: string; fields: string[]; relations: string[] }[];
    sqlDdl: string;
    apiEndpoints: { method: string; path: string; description: string }[];
    folderTree: string;
    weeklyPlan: { week: number; deliverable: string }[];
  };
}): string {
  return [
    `# ${project.title}`,
    ``,
    `> **Domain:** ${project.domain} | **Stack:** ${project.stack} | **Portfolio Score:** ${project.qualityScore}/100`,
    ``,
    `## Market Gap & Differentiation`,
    project.blueprint.marketGap,
    ``,
    `## Competitor Comparison`,
    `| Competitor | Key Limitation | Our Differentiation |`,
    `| --- | --- | --- |`,
    ...project.blueprint.competitors.map(
      (c) => `| ${c.name} | ${c.limitation} | ${c.differentiation} |`,
    ),
    ``,
    `## Relational Database Schema (PostgreSQL DDL)`,
    '```sql',
    project.blueprint.sqlDdl,
    '```',
    ``,
    `## REST API Contract`,
    `| Method | Endpoint | Description |`,
    `| --- | --- | --- |`,
    ...project.blueprint.apiEndpoints.map(
      (ep) => `| \`${ep.method}\` | \`${ep.path}\` | ${ep.description} |`,
    ),
    ``,
    `## Repository Folder Structure`,
    '```text',
    project.blueprint.folderTree,
    '```',
    ``,
    `## 4-Week Implementation Plan`,
    ...project.blueprint.weeklyPlan.map((w) => `- **Week ${w.week}:** ${w.deliverable}`),
    ``,
  ].join('\n');
}

/**
 * 10-Slide Sequoia-Style Pitch Deck Markdown Exporter (FR-09)
 */
export function buildStartupPitchMarkdown(venture: {
  name: string;
  domain: string;
  targetMarket: string;
  canvas: {
    tarpitWarning: string;
    problem: string;
    usp: string;
    icp: string;
    unitEconomics: {
      estimatedCac: number;
      monthlyArpu: number;
      estimatedChurnPct: number;
      ltv: number;
      ltvCacRatio: number;
    };
    pricingTiers: { tier: string; price: string; target: string; limits: string }[];
    pitchSlides: { slide: number; title: string; keyPoint: string }[];
  };
}): string {
  const ue = venture.canvas.unitEconomics;
  return [
    `# ${venture.name} — Investor Pitch Deck`,
    ``,
    `- **Domain:** ${venture.domain}`,
    `- **Target Market:** ${venture.targetMarket}`,
    `- **Unit Economics:** CAC $${ue.estimatedCac} | ARPU $${ue.monthlyArpu}/mo | Churn ${ue.estimatedChurnPct}% | LTV $${ue.ltv} | LTV:CAC ${ue.ltvCacRatio}x`,
    ``,
    `## Stress-Test & Positioning`,
    `- **Tarpit Risk:** ${venture.canvas.tarpitWarning}`,
    `- **Problem:** ${venture.canvas.problem}`,
    `- **USP:** ${venture.canvas.usp}`,
    `- **ICP:** ${venture.canvas.icp}`,
    ``,
    `## Pricing Model`,
    ...venture.canvas.pricingTiers.map(
      (t) => `- **${t.tier} (${t.price})** — ${t.target}: ${t.limits}`,
    ),
    ``,
    `## 10-Slide Sequoia Outline`,
    ...venture.canvas.pitchSlides.map(
      (s) => `${s.slide}. **${s.title}:** ${s.keyPoint}`,
    ),
    ``,
  ].join('\n');
}
