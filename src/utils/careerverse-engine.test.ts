import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSpeechMetrics,
  applyKnowledgeDeltas,
  buildInterviewReportMarkdown,
  buildProjectReadmeMarkdown,
  buildStartupPitchMarkdown,
  calculateHeuristicPlacementScore,
  checkQuota,
  chunkDocumentForRAG,
  computeSkillGapMatrix,
  computeSM2Review,
  retrieveRelevantChunks,
  runStaticCodePreCheck,
  validateDocumentUpload,
} from './careerverse-engine';

test('Heuristic Placement Predictor computes exact weighted formula 0.25R + 0.25S + 0.20I + 0.15C + 0.15P', () => {
  const report = calculateHeuristicPlacementScore({
    latestResumeAtsScore: 80,
    resumeAgeDays: 10,
    skills: [
      { skillName: 'System Design', masteryScore: 60, isRoleRequired: true },
      { skillName: 'DSA', masteryScore: 80, isRoleRequired: true },
      { skillName: 'Photoshop', masteryScore: 20, isRoleRequired: false },
    ],
    recentInterviewScores: [70],
    codingQualityScores: [80],
    activeCodingDays30d: 16, // min(100, 80) = 80 -> C = 0.6*80 + 0.4*80 = 80
    projectQualityScores: [90, 70, 40], // top 2 avg = 80
  });

  // R = 80, S = 70 (required only), I = 70, C = 80, P = 80
  // 0.25*80 + 0.25*70 + 0.20*70 + 0.15*80 + 0.15*80 = 20 + 17.5 + 14 + 12 + 12 = 75.5
  assert.equal(report.breakdown.resumeScore, 80);
  assert.equal(report.breakdown.skillScore, 70);
  assert.equal(report.breakdown.interviewScore, 70);
  assert.equal(report.breakdown.codingScore, 80);
  assert.equal(report.breakdown.projectScore, 80);
  assert.equal(report.overallPlacementScore, 75.5);
  assert.equal(report.staleResumePenaltyApplied, false);
});

test('Heuristic Placement Predictor penalizes stale resumes >60 days by 10% and handles empty interviews', () => {
  const report = calculateHeuristicPlacementScore({
    latestResumeAtsScore: 80,
    resumeAgeDays: 75,
    skills: [{ skillName: 'PostgreSQL', masteryScore: 80, isRoleRequired: true }],
    recentInterviewScores: [],
    codingQualityScores: [70],
    activeCodingDays30d: 10,
    projectQualityScores: [80],
  });

  assert.equal(report.staleResumePenaltyApplied, true);
  assert.equal(report.breakdown.resumeScore, 72);
  assert.equal(report.breakdown.interviewScore, 0);
  assert.ok(report.riskAreas.some((r) => r.area.includes('Stale')));
});

test('SM-2 spaced repetition resets on quality < 3 and grows intervals on quality >= 3', () => {
  const baseDate = new Date('2026-12-12T00:00:00.000Z');

  // First successful recall (rep 0 -> 1 day)
  const r1 = computeSM2Review({ repetitions: 0, intervalDays: 1, easeFactor: 2.5 }, 4, baseDate);
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 1);

  // Second successful recall (rep 1 -> 6 days)
  const r2 = computeSM2Review(r1, 5, baseDate);
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 6);
  assert.ok(r2.easeFactor > 2.5);

  // Third successful recall (rep 2 -> round(6 * easeFactor))
  const r3 = computeSM2Review(r2, 4, baseDate);
  assert.equal(r3.repetitions, 3);
  assert.equal(r3.intervalDays, Math.round(6 * r2.easeFactor));

  // Failed recall resets repetitions to 0 and interval to 1
  const fail = computeSM2Review(r3, 2, baseDate);
  assert.equal(fail.repetitions, 0);
  assert.equal(fail.intervalDays, 1);
});

test('RAG chunker and retriever enforce citations and 0.35 grounding threshold', () => {
  const sampleDoc = `--- Page 1 ---
Virtual memory separates logical memory from physical memory using demand paging and page tables.

--- Page 2 ---
Deadlock occurs when four Coffman conditions hold: mutual exclusion, hold and wait, no preemption, and circular wait.`;

  const chunks = chunkDocumentForRAG('OS_Notes.pdf', sampleDoc);
  assert.equal(chunks.length, 2);

  const hit = retrieveRelevantChunks('What are the Coffman conditions for deadlock?', chunks);
  assert.equal(hit.groundedInNotes, true);
  assert.equal(hit.chunks[0].citation, '[OS_Notes.pdf, p.2]');

  const miss = retrieveRelevantChunks('Quantum entanglement in superconductors', chunks);
  assert.equal(miss.groundedInNotes, false);
});

test('Static code pre-check detects OWASP SQL injection and hardcoded credentials', () => {
  const vulnerableCode = `
const apiKey = "sk_live_9876543210secret";
function getUser(id: string) {
  const query = "SELECT * FROM users WHERE id = " + id;
  if (id && id.length > 0) {
    return eval(query);
  }
}
`;
  const result = runStaticCodePreCheck('TypeScript', vulnerableCode);
  assert.ok(result.securityFlags.some((f) => f.rule.includes('SQL Injection')));
  assert.ok(result.securityFlags.some((f) => f.rule.includes('Hardcoded Credential')));
  assert.ok(result.securityFlags.some((f) => f.rule.includes('Code Injection')));
  assert.ok(result.cyclomaticComplexity >= 3);
  assert.ok(result.baselineQualityScore < 60);
});

test('Speech pacing analyzer computes WPM and counts filler words accurately', () => {
  const transcript = 'Um I basically designed a distributed cache, like Redis, to actually reduce latency.';
  const metrics = analyzeSpeechMetrics(transcript, 6);
  assert.equal(metrics.wordCount, 13);
  assert.equal(metrics.wpm, 130);
  assert.equal(metrics.fillerWords, 4);
  assert.equal(metrics.pacingAssessment, 'Optimal');
});

test('applyKnowledgeDeltas updates existing skills and adds new nodes clamped 0..100', () => {
  const existing = [
    {
      id: '1',
      skillName: 'Dynamic Programming',
      category: 'DSA',
      masteryScore: 42,
      isRoleRequired: true,
      lastEvidence: 'Initial',
      updatedAt: '2026-12-01T00:00:00Z',
    },
  ];
  const next = applyKnowledgeDeltas(existing, [
    { skill: 'Dynamic Programming', delta: 8, evidence: 'Solved Knapsack DP' },
    { skill: 'Redis Caching', delta: 15, category: 'System Design', evidence: 'Mock interview' },
  ]);
  assert.equal(next.length, 2);
  assert.equal(next[0].masteryScore, 50);
  assert.equal(next[1].skillName, 'Redis Caching');
  assert.equal(next[1].masteryScore, 65);
});

test('checkQuota enforces Free Tier caps and allows unlimited Pro Tier', () => {
  const quota = {
    aiQueriesUsed: 10,
    resumeScansUsed: 2,
    mockInterviewsUsed: 1,
    quizGenerationsUsed: 5,
    resetAt: '2026-12-13T00:00:00Z',
  };
  const freeBlocked = checkQuota(quota, 'FREE', 'aiQueries');
  assert.equal(freeBlocked.allowed, false);
  assert.equal(freeBlocked.remaining, 0);

  const proAllowed = checkQuota(quota, 'PRO', 'aiQueries');
  assert.equal(proAllowed.allowed, true);
});

test('computeSkillGapMatrix sorts largest skill gaps first and raises benchmark for distributed tracks', () => {
  const rows = computeSkillGapMatrix(
    [
      {
        id: '1',
        skillName: 'PostgreSQL',
        category: 'Database',
        masteryScore: 82,
        isRoleRequired: true,
        lastEvidence: 'Indexed queries',
        updatedAt: '2026-12-12T00:00:00Z',
      },
      {
        id: '2',
        skillName: 'Dynamic Programming',
        category: 'DSA',
        masteryScore: 45,
        isRoleRequired: true,
        lastEvidence: 'Missed knapsack',
        updatedAt: '2026-12-12T00:00:00Z',
      },
    ],
    'Distributed Systems Engineer',
  );
  assert.equal(rows[0].skillName, 'Dynamic Programming');
  assert.equal(rows[0].targetBenchmark, 85);
  assert.equal(rows[0].gap, 40);
  assert.equal(rows[0].status, 'Priority Gap');
  assert.equal(rows[1].status, 'Close Gap');
});

test('validateDocumentUpload enforces extension allowlist and plan size caps', () => {
  const ok = validateDocumentUpload('OS_Notes.pdf', 5 * 1024 * 1024, 'FREE');
  assert.equal(ok.allowed, true);
  assert.equal(ok.quarantineStatus, 'CLEAN');

  const badExt = validateDocumentUpload('payload.exe', 1024, 'PRO');
  assert.equal(badExt.allowed, false);
  assert.equal(badExt.quarantineStatus, 'REJECTED');

  const tooBigFree = validateDocumentUpload('slides.pptx', 30 * 1024 * 1024, 'FREE');
  assert.equal(tooBigFree.allowed, false);

  const okPro = validateDocumentUpload('slides.pptx', 30 * 1024 * 1024, 'PRO');
  assert.equal(okPro.allowed, true);
});

test('Markdown builders produce structured reports for Interviews, Projects, and Startups', () => {
  const interviewMd = buildInterviewReportMarkdown({
    roundType: 'System Design',
    targetRole: 'Backend Engineer',
    mode: 'VOICE',
    overallScore: 76,
    technicalScore: 78,
    communicationScore: 75,
    confidenceScore: 74,
    starScore: 72,
    wpm: 132,
    fillerWords: 2,
    feedbackSummary: 'Strong cache invalidation explanation.',
    strengths: ['Clear write-through trade-offs'],
    weaknesses: ['Could quantify QPS earlier'],
    transcript: [{ speaker: 'interviewer', text: 'Design a rate limiter.' }],
    createdAt: '2026-12-12T00:00:00Z',
  });
  assert.ok(interviewMd.includes('Overall Score:** 76/100'));
  assert.ok(interviewMd.includes('Clear write-through trade-offs'));

  const readmeMd = buildProjectReadmeMarkdown({
    title: 'PayFlow Ledger',
    domain: 'FinTech',
    stack: 'PostgreSQL · TypeScript',
    qualityScore: 86,
    blueprint: {
      marketGap: 'Idempotent double-entry ledger.',
      competitors: [{ name: 'Stripe', limitation: 'Closed', differentiation: 'Open self-host' }],
      entities: [],
      sqlDdl: 'CREATE TABLE accounts (id INT);',
      apiEndpoints: [{ method: 'POST', path: '/transfers', description: 'Create transfer' }],
      folderTree: 'src/\n  index.ts',
      weeklyPlan: [{ week: 1, deliverable: 'DDL & migrations' }],
    },
  });
  assert.ok(readmeMd.includes('# PayFlow Ledger'));
  assert.ok(readmeMd.includes('CREATE TABLE accounts'));

  const pitchMd = buildStartupPitchMarkdown({
    name: 'CampusPulse',
    domain: 'EdTech',
    targetMarket: 'Colleges',
    canvas: {
      tarpitWarning: 'Avoid generic LMS clones',
      problem: 'Fragmented placement tracking',
      usp: 'Unified PKG',
      icp: 'Tier-2 colleges',
      unitEconomics: { estimatedCac: 14, monthlyArpu: 12, estimatedChurnPct: 6, ltv: 200, ltvCacRatio: 14.3 },
      pricingTiers: [{ tier: 'Pro', price: '$12/mo', target: 'Students', limits: 'Unlimited' }],
      pitchSlides: [{ slide: 1, title: 'Title', keyPoint: 'Operating System for Students' }],
    },
  });
  assert.ok(pitchMd.includes('# CampusPulse'));
  assert.ok(pitchMd.includes('LTV:CAC 14.3x'));
});
