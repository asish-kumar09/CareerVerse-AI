import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  aiConversations,
  codingSubmissions,
  flashcards,
  mentorFeedback,
  mockInterviews,
  resumeVersions,
  roadmapMilestones,
  startupVentures,
  studentProjects,
  studyDocuments,
  userQuotas,
  users,
} from './src/db/schema.ts';
import {
  deleteUserAccountData,
  getOrCreateUser,
  loadFullWorkspace,
  persistKnowledgeDeltas,
  saveFlashcardReview,
} from './src/db/repository.ts';
import {
  optionalAuth,
  requireAuth,
  SESSION_COOKIE_NAME,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  hashPassword,
  signSessionToken,
  validateLoginInput,
  validateRegistrationInput,
  verifyPassword,
} from './src/utils/auth-security.ts';
import {
  generateCareerRoadmap,
  generateExecutiveDigest,
  generatePlacementSprint,
  generateProjectBlueprint,
  generateStartupVenture,
  generateStudyQuizOrFlashcards,
  generateStudySummaryAndConceptMap,
  runCodingReview,
  runMockInterviewTurn,
  runMultiAgentChat,
  runResumeAnalysis,
  runStudyRAGQuestion,
} from './src/server/ai-orchestrator.ts';
import {
  calculateHeuristicPlacementScore,
  chunkDocumentForRAG,
  computeSM2Review,
  FREE_TIER_LIMITS,
  retrieveRelevantChunks,
  runStaticCodePreCheck,
} from './src/utils/careerverse-engine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

function setSessionCookie(req: express.Request, res: express.Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAge = 60 * 60 * 24 * 7; // 7 days
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAge}`,
    );
  }
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`,
    );
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'careerverse-api' });
});

// ---- Real Email + Password Authentication Routes (Cloud SQL backed) ----
app.post('/api/auth/register', async (req, res) => {
  try {
    const check = validateRegistrationInput(req.body || {});
    if (!check.valid || !check.normalizedEmail || !check.cleanName) {
      res.status(400).json({ error: check.error || 'Invalid registration fields.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, check.normalizedEmail))
      .limit(1);

    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const uid = `cv_${crypto.randomBytes(12).toString('hex')}`;
    const passwordHash = hashPassword(String(req.body.password));

    // Create user & seed starter workspace via repository, then attach passwordHash & targetRole
    const created = await getOrCreateUser(uid, check.normalizedEmail, check.cleanName);
    await db
      .update(users)
      .set({
        passwordHash,
        displayName: check.cleanName,
        targetRole: check.cleanTargetRole || 'Backend Software Engineer',
      })
      .where(eq(users.id, created.id));

    const token = signSessionToken({
      uid,
      email: check.normalizedEmail,
      name: check.cleanName,
    });
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: {
        uid,
        email: check.normalizedEmail,
        displayName: check.cleanName,
        targetRole: check.cleanTargetRole || 'Backend Software Engineer',
        provider: 'password',
      },
    });
  } catch (error) {
    console.error('POST /api/auth/register failed:', error);
    res.status(500).json({ error: 'Unable to create your account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const check = validateLoginInput(req.body || {});
    if (!check.valid || !check.normalizedEmail) {
      res.status(400).json({ error: check.error || 'Please enter your email and password.' });
      return;
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, check.normalizedEmail))
      .limit(1);

    if (!userRow || !verifyPassword(String(req.body.password || ''), userRow.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      uid: userRow.uid,
      email: userRow.email,
      name: userRow.displayName,
    });
    setSessionCookie(req, res, token);

    res.json({
      token,
      user: {
        uid: userRow.uid,
        email: userRow.email,
        displayName: userRow.displayName,
        targetRole: userRow.targetRole,
        provider: 'password',
      },
    });
  } catch (error) {
    console.error('POST /api/auth/login failed:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.get('/api/auth/me', optionalAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const u = req.user;
    const dbUser = await getOrCreateUser(u.uid, u.email ?? 'student@careerverse.ai', u.name);
    const freshToken =
      u.authProvider === 'password'
        ? signSessionToken({
            uid: dbUser.uid,
            email: dbUser.email,
            name: dbUser.displayName,
          })
        : undefined;

    res.json({
      authenticated: true,
      token: freshToken,
      user: {
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        targetRole: dbUser.targetRole,
        provider: u.authProvider,
      },
    });
  } catch (error) {
    console.error('GET /api/auth/me failed:', error);
    res.status(500).json({ error: 'Failed to load session.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// SEO: Resolve the actual deployed origin dynamically so robots.txt, sitemap.xml,
// and canonical tags ALWAYS match the live Cloud Run or custom domain.
function resolvePublicOrigin(req: express.Request): string {
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  const proto =
    req.headers['x-forwarded-proto'] === 'https' || req.secure ? 'https' : 'http';
  if (rawHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }
  const configured = (process.env.APP_URL || '').trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return `${proto}://${rawHost || 'localhost:3000'}`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

app.get('/robots.txt', (req, res) => {
  const origin = resolvePublicOrigin(req);
  res.type('text/plain');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`,
  );
});

app.get('/google0ca0385cf57393ec.html', (_req, res) => {
  res.type('text/html');
  res.send('google-site-verification: google0ca0385cf57393ec.html');
});

app.get('/sitemap.xml', (req, res) => {
  const origin = resolvePublicOrigin(req);
  const today = new Date().toISOString().slice(0, 10);
  res.type('application/xml');
  res.send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url>\n` +
      `    <loc>${origin}/</loc>\n` +
      `    <lastmod>${today}</lastmod>\n` +
      `    <changefreq>weekly</changefreq>\n` +
      `    <priority>1.0</priority>\n` +
      `  </url>\n` +
      `</urlset>\n`,
  );
});

// Activity usage tracker (100% Free Forever — unlimited usage for all signed-in accounts)
async function enforceQuotaOrReject(
  req: AuthRequest,
  res: express.Response,
  resource: keyof typeof FREE_TIER_LIMITS,
): Promise<{ allowed: boolean; dbUserId?: number; quotaRowId?: number; currentUsed?: number }> {
  res.setHeader('X-Quota-Remaining', 'unlimited');
  if (!req.user) {
    return { allowed: true };
  }
  const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
  const [qRow] = await db
    .select()
    .from(userQuotas)
    .where(eq(userQuotas.userId, dbUser.id))
    .limit(1);
  if (!qRow) return { allowed: true, dbUserId: dbUser.id };

  res.setHeader('X-Quota-Reset', qRow.resetAt.toISOString());

  const currentMap: Record<keyof typeof FREE_TIER_LIMITS, number> = {
    aiQueries: qRow.aiQueriesUsed,
    resumeScans: qRow.resumeScansUsed,
    mockInterviews: qRow.mockInterviewsUsed,
    quizGenerations: qRow.quizGenerationsUsed,
  };

  return {
    allowed: true,
    dbUserId: dbUser.id,
    quotaRowId: qRow.id,
    currentUsed: currentMap[resource],
  };
}

async function incrementQuotaRow(
  quotaRowId: number | undefined,
  resource: keyof typeof FREE_TIER_LIMITS,
  currentUsed: number | undefined,
) {
  if (!quotaRowId || currentUsed === undefined) return;
  const colMap: Record<keyof typeof FREE_TIER_LIMITS, Partial<typeof userQuotas.$inferInsert>> = {
    aiQueries: { aiQueriesUsed: currentUsed + 1 },
    resumeScans: { resumeScansUsed: currentUsed + 1 },
    mockInterviews: { mockInterviewsUsed: currentUsed + 1 },
    quizGenerations: { quizGenerationsUsed: currentUsed + 1 },
  };
  await db.update(userQuotas).set(colMap[resource]).where(eq(userQuotas.id, quotaRowId));
}

// Deterministic Placement Predictor API (Blueprint Section 18)
app.get('/api/placement/predict', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ws = await loadFullWorkspace(req.user!.uid);
    const latestResume = ws.resumes[0];
    const resumeAgeDays = latestResume
      ? Math.max(0, Math.floor((Date.now() - new Date(latestResume.createdAt).getTime()) / (1000 * 60 * 60 * 24)))
      : 90;
    const report = calculateHeuristicPlacementScore({
      latestResumeAtsScore: latestResume?.atsScore ?? 0,
      resumeAgeDays,
      skills: ws.skills,
      recentInterviewScores: [...ws.interviews].reverse().map((i) => i.overallScore),
      codingQualityScores: ws.codingSubmissions.map((c) => c.qualityScore),
      activeCodingDays30d: ws.profile.activeCodingDays30d,
      projectQualityScores: ws.projects.map((p) => p.qualityScore),
    });
    res.json(report);
  } catch (error) {
    console.error('GET /api/placement/predict failed:', error);
    res.status(500).json({ error: 'Unable to compute placement prediction.' });
  }
});

// ---- Authenticated Cloud SQL Workspace Routes ----
app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? 'student@careerverse.ai';
    const name = req.user!.name ?? email.split('@')[0];
    await getOrCreateUser(uid, email, name);
    const workspace = await loadFullWorkspace(uid);
    res.json(workspace);
  } catch (error) {
    console.error('GET /api/workspace failed:', error);
    res.status(500).json({ error: 'Unable to load workspace from database.' });
  }
});

app.patch('/api/workspace/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { targetRole, githubUsername, role } = req.body as Record<string, string>;
    const updates: Partial<typeof users.$inferInsert> = {};
    if (typeof targetRole === 'string' && targetRole.trim()) updates.targetRole = targetRole.trim();
    if (typeof githubUsername === 'string') updates.githubUsername = githubUsername.trim();
    if (role === 'STUDENT' || role === 'MENTOR') updates.role = role;

    if (Object.keys(updates).length > 0) {
      await db.update(users).set(updates).where(eq(users.uid, uid));
    }
    const workspace = await loadFullWorkspace(uid);
    res.json(workspace);
  } catch (error) {
    console.error('PATCH /api/workspace/profile failed:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.post('/api/workspace/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name);
    const { title, fileType, content } = req.body as {
      title?: string;
      fileType?: string;
      content?: string;
    };
    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ error: 'Document title and text content are required.' });
      return;
    }
    const pageCount = Math.max(1, (content.match(/---\s*Page\s+\d+\s*---/gi) || []).length || Math.ceil(content.length / 1800));
    const [created] = await db
      .insert(studyDocuments)
      .values({
        userId: user.id,
        title: title.trim(),
        fileType: (fileType || 'TXT').toUpperCase(),
        pageCount,
        content: content.trim(),
        summary: content.trim().slice(0, 220),
      })
      .returning();
    res.status(201).json({
      id: String(created.id),
      title: created.title,
      fileType: created.fileType,
      pageCount: created.pageCount,
      content: created.content,
      summary: created.summary,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (error) {
    console.error('POST /api/workspace/documents failed:', error);
    res.status(500).json({ error: 'Unable to save study document.' });
  }
});

app.post('/api/workspace/flashcards/:id/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name);
    const cardId = Number(req.params.id);
    const quality = Number(req.body?.quality);
    if (!Number.isInteger(cardId) || Number.isNaN(quality)) {
      res.status(400).json({ error: 'Valid flashcard id and quality (0-5) required.' });
      return;
    }
    const [card] = await db.select().from(flashcards).where(eq(flashcards.id, cardId)).limit(1);
    if (!card || card.userId !== user.id) {
      res.status(404).json({ error: 'Flashcard not found.' });
      return;
    }
    const next = computeSM2Review(card, quality);
    await saveFlashcardReview(user.id, cardId, next);
    res.json(next);
  } catch (error) {
    console.error('POST /api/workspace/flashcards/:id/review failed:', error);
    res.status(500).json({ error: 'Unable to save SM-2 review.' });
  }
});

app.patch('/api/workspace/milestones/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name);
    const milestoneId = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!['TODO', 'IN_PROGRESS', 'DONE'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const [row] = await db
      .select()
      .from(roadmapMilestones)
      .where(eq(roadmapMilestones.id, milestoneId))
      .limit(1);
    if (!row || row.userId !== user.id) {
      res.status(404).json({ error: 'Milestone not found.' });
      return;
    }
    await db
      .update(roadmapMilestones)
      .set({ status })
      .where(eq(roadmapMilestones.id, milestoneId));
    if (status === 'DONE') {
      await persistKnowledgeDeltas(user.id, [
        { skill: row.skillTag, delta: 4, evidence: `Completed roadmap milestone: ${row.title}` },
      ]);
    }
    res.json({ ok: true, status });
  } catch (error) {
    console.error('PATCH /api/workspace/milestones/:id failed:', error);
    res.status(500).json({ error: 'Unable to update milestone.' });
  }
});

app.post('/api/workspace/mentor-feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name);
    const { mentorName, studentName, note, assignedTask } = req.body as Record<string, string>;
    if (!note?.trim()) {
      res.status(400).json({ error: 'Feedback note is required.' });
      return;
    }
    const [created] = await db
      .insert(mentorFeedback)
      .values({
        userId: user.id,
        mentorName: mentorName || 'Prof. Meera Nair',
        studentName: studentName || user.displayName,
        note: note.trim(),
        assignedTask: assignedTask?.trim() || '',
      })
      .returning();
    res.status(201).json({
      id: String(created.id),
      mentorName: created.mentorName,
      studentName: created.studentName,
      note: created.note,
      assignedTask: created.assignedTask,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (error) {
    console.error('POST /api/workspace/mentor-feedback failed:', error);
    res.status(500).json({ error: 'Unable to save mentor feedback.' });
  }
});

app.get('/api/privacy/export', requireAuth, async (req: AuthRequest, res) => {
  try {
    const workspace = await loadFullWorkspace(req.user!.uid);
    res.setHeader('Content-Disposition', 'attachment; filename="careerverse-gdpr-export.json"');
    res.json({ exportedAt: new Date().toISOString(), ...workspace });
  } catch (error) {
    console.error('GET /api/privacy/export failed:', error);
    res.status(500).json({ error: 'Failed to export user archive.' });
  }
});

app.delete('/api/privacy/account', requireAuth, async (req: AuthRequest, res) => {
  try {
    await deleteUserAccountData(req.user!.uid);
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/privacy/account failed:', error);
    res.status(500).json({ error: 'Failed to erase account data.' });
  }
});

// ---- Server-Side Gemini Multi-Agent Endpoints (Work for both Authenticated Cloud SQL & Demo Preview) ----

app.post('/api/ai/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const quotaGate = await enforceQuotaOrReject(req, res, 'aiQueries');
    if (!quotaGate.allowed) return;

    const { message, forcedIntent, targetRole, skills, placementSummary, recentHistory, documents } =
      req.body;
    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    // Retrieve grounded chunks if study documents are provided
    const allChunks = Array.isArray(documents)
      ? documents.flatMap((d: { title: string; content: string }) =>
          chunkDocumentForRAG(d.title, d.content),
        )
      : [];
    const retrieval = retrieveRelevantChunks(message, allChunks, 3);

    const result = await runMultiAgentChat({
      message: message.trim(),
      forcedIntent,
      targetRole: targetRole || 'Backend Software Engineer',
      skills: Array.isArray(skills) ? skills : [],
      placementSummary: placementSummary || 'No placement score yet',
      recentHistory: Array.isArray(recentHistory) ? recentHistory : [],
      retrievedChunks: retrieval.chunks,
    });

    if (quotaGate.dbUserId) {
      await persistKnowledgeDeltas(quotaGate.dbUserId, result.knowledgeDeltas);
      await incrementQuotaRow(quotaGate.quotaRowId, 'aiQueries', quotaGate.currentUsed);
      await db.insert(aiConversations).values({
        userId: quotaGate.dbUserId,
        activeAgent: result.activeAgent,
        messagesJson: JSON.stringify([
          ...(Array.isArray(recentHistory) ? recentHistory.slice(-6) : []),
          { id: `u-${Date.now()}`, role: 'user', content: message.trim(), timestamp: new Date().toISOString() },
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: result.reply,
            intent: result.intent,
            activeAgent: result.activeAgent,
            modelTier: result.modelTier,
            citations: result.citations,
            knowledgeDeltas: result.knowledgeDeltas,
            timestamp: new Date().toISOString(),
          },
        ]),
      });
    }

    res.json(result);
  } catch (error: unknown) {
    console.error('POST /api/ai/chat error:', error);
    const msg = error instanceof Error ? error.message : 'AI orchestrator request failed.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/ai/study/ask', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { question, docTitle, content } = req.body as {
      question?: string;
      docTitle?: string;
      content?: string;
    };
    if (!question?.trim() || !content?.trim()) {
      res.status(400).json({ error: 'Question and document content are required.' });
      return;
    }
    const chunks = chunkDocumentForRAG(docTitle || 'StudyNotes', content);
    const retrieval = retrieveRelevantChunks(question, chunks, 4);
    const answer = await runStudyRAGQuestion({
      question: question.trim(),
      docTitle: docTitle || 'StudyNotes',
      chunks: retrieval.chunks,
      groundedInNotes: retrieval.groundedInNotes,
    });
    res.json({
      ...answer,
      maxSimilarity: retrieval.maxScore,
      groundedInNotes: retrieval.groundedInNotes,
    });
  } catch (error: unknown) {
    console.error('POST /api/ai/study/ask error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Study RAG failed.' });
  }
});

app.post('/api/ai/study/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const quotaGate = await enforceQuotaOrReject(req, res, 'quizGenerations');
    if (!quotaGate.allowed) return;

    const { docTitle, content, mode, count, docId } = req.body as {
      docTitle?: string;
      content?: string;
      mode?: 'QUIZ' | 'FLASHCARDS';
      count?: number;
      docId?: string;
    };
    if (!content?.trim() || !mode) {
      res.status(400).json({ error: 'Document content and mode (QUIZ or FLASHCARDS) are required.' });
      return;
    }
    const output = await generateStudyQuizOrFlashcards({
      docTitle: docTitle || 'StudyNotes',
      content,
      mode,
      count: count || 4,
    });

    if (quotaGate.dbUserId) {
      await incrementQuotaRow(quotaGate.quotaRowId, 'quizGenerations', quotaGate.currentUsed);
      if (mode === 'FLASHCARDS' && output.flashcards?.length) {
        const parsedDocId = docId && !Number.isNaN(Number(docId)) ? Number(docId) : null;
        await db.insert(flashcards).values(
          output.flashcards.map((fc) => ({
            userId: quotaGate.dbUserId!,
            docId: parsedDocId,
            topic: fc.topic,
            front: fc.front,
            back: fc.back,
            repetitions: 0,
            intervalDays: 1,
            easeFactor: 2.5,
            nextReviewAt: new Date().toISOString(),
          })),
        );
      }
    }

    res.json(output);
  } catch (error: unknown) {
    console.error('POST /api/ai/study/generate error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Study generation failed.' });
  }
});

app.post('/api/ai/study/summary', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { docTitle, content } = req.body as { docTitle?: string; content?: string };
    if (!content?.trim()) {
      res.status(400).json({ error: 'Document content is required.' });
      return;
    }
    const result = await generateStudySummaryAndConceptMap({
      docTitle: docTitle || 'StudyNotes',
      content,
    });
    res.json(result);
  } catch (error: unknown) {
    console.error('POST /api/ai/study/summary error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Concept map generation failed.' });
  }
});

app.post('/api/ai/analytics/digest', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      studentName,
      targetRole,
      placementScore,
      streakDays,
      skills,
      completedMilestones,
      totalMilestones,
      interviewCount,
    } = req.body;
    const digest = await generateExecutiveDigest({
      studentName: studentName || 'Student',
      targetRole: targetRole || 'Backend Software Engineer',
      placementScore: Number(placementScore) || 70,
      streakDays: Number(streakDays) || 1,
      skills: Array.isArray(skills) ? skills : [],
      completedMilestones: Number(completedMilestones) || 0,
      totalMilestones: Number(totalMilestones) || 0,
      interviewCount: Number(interviewCount) || 0,
    });
    res.json(digest);
  } catch (error: unknown) {
    console.error('POST /api/ai/analytics/digest error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Executive digest generation failed.' });
  }
});

app.post('/api/integrations/github/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { githubUsername, resumeText } = req.body as {
      githubUsername?: string;
      resumeText?: string;
    };
    const username = (githubUsername || '').trim().replace(/^@/, '');
    if (!username) {
      res.status(400).json({ error: 'Please provide a GitHub username.' });
      return;
    }

    const ghRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=10`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'CareerVerse-AI-Inspector',
        },
      },
    );

    if (!ghRes.ok) {
      res.status(ghRes.status === 404 ? 404 : 502).json({
        error:
          ghRes.status === 404
            ? `GitHub user "${username}" was not found.`
            : 'GitHub API rate limit reached. Try again shortly.',
      });
      return;
    }

    const repos = (await ghRes.json()) as Array<{
      name: string;
      language: string | null;
      stargazers_count: number;
      description: string | null;
      updated_at: string;
      html_url: string;
      topics?: string[];
    }>;

    const langSet = new Set<string>();
    repos.forEach((r) => {
      if (r.language) langSet.add(r.language);
      (r.topics || []).forEach((t) => langSet.add(t));
    });
    const verifiedSkills = Array.from(langSet).slice(0, 10);

    const commonResumeSkills = ['Docker', 'Redis', 'Kubernetes', 'PostgreSQL', 'GraphQL', 'TypeScript', 'Python', 'Java', 'React'];
    const lowerResume = (resumeText || '').toLowerCase();
    const lowerVerified = verifiedSkills.map((s) => s.toLowerCase());
    const unverifiedResumeClaims = commonResumeSkills.filter(
      (sk) => lowerResume.includes(sk.toLowerCase()) && !lowerVerified.some((v) => v.includes(sk.toLowerCase())),
    );

    const audit = {
      username,
      verifiedSkills,
      unverifiedResumeClaims,
      repoCount: repos.length,
      codeQualityEstimate: Math.min(94, 62 + Math.min(24, repos.length * 3) + (repos.some((r) => r.stargazers_count > 0) ? 6 : 0)),
      syncedAt: new Date().toISOString(),
      topRepos: repos.slice(0, 5).map((r) => ({
        name: r.name,
        language: r.language || 'Multi',
        stars: r.stargazers_count,
        description: r.description || 'Repository analyzed via GitHub REST API',
        updatedAt: r.updated_at,
        url: r.html_url,
      })),
    };

    if (req.user) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
      await db.update(users).set({ githubUsername: username }).where(eq(users.id, dbUser.id));
    }

    res.json(audit);
  } catch (error: unknown) {
    console.error('POST /api/integrations/github/sync error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'GitHub sync failed.' });
  }
});

app.post('/api/ai/resume/analyze', requireAuth, async (req: AuthRequest, res) => {
  try {
    const quotaGate = await enforceQuotaOrReject(req, res, 'resumeScans');
    if (!quotaGate.allowed) return;

    const { resumeText, targetRole, jobDescription, versionLabel, githubAudit } = req.body;
    if (!resumeText?.trim() || !targetRole?.trim()) {
      res.status(400).json({ error: 'Resume text and target role are required.' });
      return;
    }

    const analysis = await runResumeAnalysis({
      resumeText,
      targetRole,
      jobDescription: jobDescription || '',
      githubVerifiedSkills: githubAudit?.verifiedSkills || [],
    });

    if (quotaGate.dbUserId) {
      await db.insert(resumeVersions).values({
        userId: quotaGate.dbUserId,
        versionLabel: versionLabel || `v${Date.now().toString().slice(-3)} — ${targetRole}`,
        targetRole,
        atsScore: analysis.atsScore,
        resumeText,
        jobDescription: jobDescription || '',
        missingSkillsJson: JSON.stringify(analysis.missingSkills),
        rewritesJson: JSON.stringify(analysis.rewrites),
        githubAuditJson: JSON.stringify(githubAudit || {}),
      });
      await persistKnowledgeDeltas(quotaGate.dbUserId, analysis.knowledgeDeltas);
      await incrementQuotaRow(quotaGate.quotaRowId, 'resumeScans', quotaGate.currentUsed);
    }

    res.json(analysis);
  } catch (error: unknown) {
    console.error('POST /api/ai/resume/analyze error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Resume audit failed.' });
  }
});

app.post('/api/ai/career/roadmap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { targetRole, horizon, weeklyHours, skills } = req.body;
    if (!targetRole?.trim()) {
      res.status(400).json({ error: 'Target role is required.' });
      return;
    }

    const roadmap = await generateCareerRoadmap({
      targetRole: targetRole.trim(),
      horizon: horizon || '90d',
      weeklyHours: Number(weeklyHours) || 12,
      skills: Array.isArray(skills) ? skills : [],
    });

    if (req.user && roadmap.milestones.length > 0) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
      await db.insert(roadmapMilestones).values(
        roadmap.milestones.map((m) => ({
          userId: dbUser.id,
          targetRole: targetRole.trim(),
          horizon: horizon || '90d',
          weekNumber: m.weekNumber,
          taskType: m.taskType,
          title: m.title,
          description: m.description,
          skillTag: m.skillTag,
          status: 'TODO',
        })),
      );
    }

    res.json(roadmap);
  } catch (error: unknown) {
    console.error('POST /api/ai/career/roadmap error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Roadmap generation failed.' });
  }
});

app.post('/api/ai/coding/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { language, problemTitle, code } = req.body as {
      language?: string;
      problemTitle?: string;
      code?: string;
    };
    if (!code?.trim()) {
      res.status(400).json({ error: 'Please paste source code to review.' });
      return;
    }

    const precheck = runStaticCodePreCheck(language || 'TypeScript', code);
    const staticSummary =
      precheck.securityFlags.length > 0
        ? precheck.securityFlags.map((f) => `${f.rule} (L${f.line ?? '?'}): ${f.message}`).join('; ')
        : `No OWASP static flags. Cyclomatic complexity: ${precheck.cyclomaticComplexity}.`;

    const aiReview = await runCodingReview({
      language: language || 'TypeScript',
      problemTitle: problemTitle || 'Submitted Solution',
      code,
      staticFlagsSummary: staticSummary,
    });

    if (req.user) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
      await db.insert(codingSubmissions).values({
        userId: dbUser.id,
        language: language || 'TypeScript',
        problemTitle: problemTitle || 'Submitted Solution',
        code,
        qualityScore: aiReview.qualityScore,
        timeBigO: aiReview.timeBigO,
        spaceBigO: aiReview.spaceBigO,
        securityFlagsJson: JSON.stringify(precheck.securityFlags),
        reviewSummary: aiReview.reviewSummary,
      });
      await persistKnowledgeDeltas(dbUser.id, aiReview.knowledgeDeltas);
    }

    res.json({
      precheck,
      ...aiReview,
    });
  } catch (error: unknown) {
    console.error('POST /api/ai/coding/review error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Coding review failed.' });
  }
});

app.post('/api/ai/interview/turn', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { roundType, targetRole, mode, transcript, action, wpm, fillerWords } = req.body;
    let quotaGate: Awaited<ReturnType<typeof enforceQuotaOrReject>> = { allowed: true };
    if (action === 'START') {
      quotaGate = await enforceQuotaOrReject(req, res, 'mockInterviews');
      if (!quotaGate.allowed) return;
    }

    const output = await runMockInterviewTurn({
      roundType: roundType || 'Technical',
      targetRole: targetRole || 'Backend Software Engineer',
      transcript: Array.isArray(transcript) ? transcript : [],
      action: action || 'START',
      wpm: Number(wpm) || 0,
      fillerWords: Number(fillerWords) || 0,
    });

    if (req.user && action === 'EVALUATE' && output.evaluation) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
      await db.insert(mockInterviews).values({
        userId: dbUser.id,
        roundType: roundType || 'Technical',
        targetRole: targetRole || 'Backend Software Engineer',
        mode: mode || 'TEXT',
        overallScore: output.evaluation.overallScore,
        technicalScore: output.evaluation.technicalScore,
        communicationScore: output.evaluation.communicationScore,
        confidenceScore: output.evaluation.confidenceScore,
        starScore: output.evaluation.starScore,
        wpm: Number(wpm) || 0,
        fillerWords: Number(fillerWords) || 0,
        transcriptJson: JSON.stringify(transcript || []),
        feedbackSummary: output.evaluation.feedbackSummary,
      });
      await persistKnowledgeDeltas(dbUser.id, output.evaluation.knowledgeDeltas);
      const [qRow] = await db.select().from(userQuotas).where(eq(userQuotas.userId, dbUser.id)).limit(1);
      if (qRow) {
        await incrementQuotaRow(qRow.id, 'mockInterviews', qRow.mockInterviewsUsed);
      }
    }

    res.json(output);
  } catch (error: unknown) {
    console.error('POST /api/ai/interview/turn error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Mock interview failed.' });
  }
});

app.post('/api/ai/placement/sprint', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { targetRole, calculationInput, skills } = req.body;
    const report = calculateHeuristicPlacementScore(calculationInput);
    const sprint = await generatePlacementSprint({
      targetRole: targetRole || 'Backend Software Engineer',
      report,
      skills: Array.isArray(skills) ? skills : [],
    });
    res.json({ report, sprint });
  } catch (error: unknown) {
    console.error('POST /api/ai/placement/sprint error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Recovery sprint failed.' });
  }
});

app.post('/api/ai/projects/blueprint', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { domain, stackPrefs, targetRole } = req.body as {
      domain?: string;
      stackPrefs?: string;
      targetRole?: string;
    };
    if (!domain?.trim()) {
      res.status(400).json({ error: 'Project domain is required.' });
      return;
    }
    const result = await generateProjectBlueprint({
      domain: domain.trim(),
      stackPrefs: stackPrefs || 'TypeScript, React, Express, PostgreSQL',
      targetRole: targetRole || 'Backend Software Engineer',
    });

    if (req.user) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
      await db.insert(studentProjects).values({
        userId: dbUser.id,
        title: result.title,
        domain: domain.trim(),
        stack: stackPrefs || 'TypeScript, React, Express, PostgreSQL',
        qualityScore: 82,
        githubUrl: '',
        blueprintJson: JSON.stringify(result.blueprint),
      });
    }

    res.json(result);
  } catch (error: unknown) {
    console.error('POST /api/ai/projects/blueprint error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Project blueprint failed.' });
  }
});

app.post('/api/ai/startup/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { ideaOrDomain, targetMarket } = req.body as {
      ideaOrDomain?: string;
      targetMarket?: string;
    };
    if (!ideaOrDomain?.trim()) {
      res.status(400).json({ error: 'Startup idea or problem domain is required.' });
      return;
    }
    const result = await generateStartupVenture({
      ideaOrDomain: ideaOrDomain.trim(),
      targetMarket: targetMarket || 'College Students & Early Career Builders',
    });

    if (req.user) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '', req.user.name);
      await db.insert(startupVentures).values({
        userId: dbUser.id,
        name: result.name,
        domain: ideaOrDomain.trim(),
        targetMarket: targetMarket || 'College Students & Early Career Builders',
        canvasJson: JSON.stringify(result.canvas),
      });
    }

    res.json(result);
  } catch (error: unknown) {
    console.error('POST /api/ai/startup/generate error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Startup canvas failed.' });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const distIndexHtml = fs.readFileSync(path.join(distPath, 'index.html'), 'utf-8');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const origin = resolvePublicOrigin(req);
      const safePath = req.path && req.path.startsWith('/') ? req.path : '/';
      const canonical = escapeHtmlAttr(`${origin}${safePath}`);
      const ogImage = escapeHtmlAttr(`${origin}/og-card.jpg`);
      const gscToken = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
      const dynamicTags = [
        `<link rel="canonical" href="${canonical}" />`,
        `<meta property="og:url" content="${canonical}" />`,
        gscToken
          ? `<meta name="google-site-verification" content="${escapeHtmlAttr(gscToken)}" />`
          : '',
      ]
        .filter(Boolean)
        .join('\n    ');

      const html = distIndexHtml
        .replace('<!-- __SEO_DYNAMIC_META__ -->', dynamicTags)
        .replace('content="/og-card.jpg"', `content="${ogImage}"`)
        .replace('content="/og-card.jpg"', `content="${ogImage}"`);

      res.type('text/html').send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerVerse AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
