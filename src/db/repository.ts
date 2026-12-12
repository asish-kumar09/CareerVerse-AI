import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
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
  userKnowledgeSkills,
  userQuotas,
  users,
} from './schema.ts';
import { createSeedWorkspace } from '../data/seedWorkspace.ts';
import type {
  FlashcardItem,
  KnowledgeDelta,
  RoadmapMilestone,
  WorkspaceState,
} from '../types/careerverse.ts';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
) {
  try {
    const safeName = displayName || email.split('@')[0] || 'Student';
    const [user] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: safeName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    await db
      .insert(userQuotas)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userQuotas.userId });

    // Seed initial Personal Knowledge Graph & starter records once for new users
    const existingSkills = await db
      .select({ id: userKnowledgeSkills.id })
      .from(userKnowledgeSkills)
      .where(eq(userKnowledgeSkills.userId, user.id))
      .limit(1);

    if (existingSkills.length === 0) {
      const seed = createSeedWorkspace();
      await db.insert(userKnowledgeSkills).values(
        seed.skills.map((s) => ({
          userId: user.id,
          skillName: s.skillName,
          category: s.category,
          masteryScore: s.masteryScore,
          isRoleRequired: s.isRoleRequired,
          lastEvidence: s.lastEvidence,
        })),
      );

      const insertedDocs = await db
        .insert(studyDocuments)
        .values(
          seed.documents.map((d) => ({
            userId: user.id,
            title: d.title,
            fileType: d.fileType,
            pageCount: d.pageCount,
            content: d.content,
            summary: d.summary,
          })),
        )
        .returning();

      const firstDocId = insertedDocs[0]?.id ?? null;

      await db.insert(flashcards).values(
        seed.flashcards.map((fc) => ({
          userId: user.id,
          docId: fc.docId ? firstDocId : null,
          topic: fc.topic,
          front: fc.front,
          back: fc.back,
          repetitions: fc.repetitions,
          intervalDays: fc.intervalDays,
          easeFactor: fc.easeFactor,
          nextReviewAt: fc.nextReviewAt,
          lastReviewedAt: fc.lastReviewedAt ?? null,
        })),
      );

      await db.insert(resumeVersions).values(
        seed.resumes.map((r) => ({
          userId: user.id,
          versionLabel: r.versionLabel,
          targetRole: r.targetRole,
          atsScore: r.atsScore,
          resumeText: r.resumeText,
          jobDescription: r.jobDescription,
          missingSkillsJson: JSON.stringify(r.missingSkills),
          rewritesJson: JSON.stringify(r.rewrites),
          githubAuditJson: JSON.stringify(r.githubAudit ?? {}),
        })),
      );

      await db.insert(roadmapMilestones).values(
        seed.milestones.map((m) => ({
          userId: user.id,
          targetRole: m.targetRole,
          horizon: m.horizon,
          weekNumber: m.weekNumber,
          taskType: m.taskType,
          title: m.title,
          description: m.description,
          skillTag: m.skillTag,
          status: m.status,
        })),
      );

      await db.insert(mockInterviews).values(
        seed.interviews.map((i) => ({
          userId: user.id,
          roundType: i.roundType,
          targetRole: i.targetRole,
          mode: i.mode,
          overallScore: i.overallScore,
          technicalScore: i.technicalScore,
          communicationScore: i.communicationScore,
          confidenceScore: i.confidenceScore,
          starScore: i.starScore,
          wpm: i.wpm,
          fillerWords: i.fillerWords,
          transcriptJson: JSON.stringify(i.transcript),
          feedbackSummary: i.feedbackSummary,
        })),
      );

      await db.insert(codingSubmissions).values(
        seed.codingSubmissions.map((c) => ({
          userId: user.id,
          language: c.language,
          problemTitle: c.problemTitle,
          code: c.code,
          qualityScore: c.qualityScore,
          timeBigO: c.timeBigO,
          spaceBigO: c.spaceBigO,
          securityFlagsJson: JSON.stringify(c.securityFlags),
          reviewSummary: c.reviewSummary,
        })),
      );

      await db.insert(studentProjects).values(
        seed.projects.map((p) => ({
          userId: user.id,
          title: p.title,
          domain: p.domain,
          stack: p.stack,
          qualityScore: p.qualityScore,
          githubUrl: p.githubUrl,
          blueprintJson: JSON.stringify(p.blueprint),
        })),
      );

      await db.insert(startupVentures).values(
        seed.startups.map((st) => ({
          userId: user.id,
          name: st.name,
          domain: st.domain,
          targetMarket: st.targetMarket,
          canvasJson: JSON.stringify(st.canvas),
        })),
      );

      await db.insert(mentorFeedback).values(
        seed.mentorFeedback.map((mf) => ({
          userId: user.id,
          mentorName: mf.mentorName,
          studentName: safeName,
          note: mf.note,
          assignedTask: mf.assignedTask,
        })),
      );
    }

    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to load or initialize workspace profile.', { cause: error });
  }
}

export async function loadFullWorkspace(uid: string): Promise<WorkspaceState> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) {
      throw new Error('Workspace user not found.');
    }

    const [
      quotaRows,
      skillRows,
      docRows,
      fcRows,
      resRows,
      msRows,
      intRows,
      codeRows,
      projRows,
      startupRows,
      fbRows,
      convRows,
    ] = await Promise.all([
      db.select().from(userQuotas).where(eq(userQuotas.userId, user.id)).limit(1),
      db.select().from(userKnowledgeSkills).where(eq(userKnowledgeSkills.userId, user.id)),
      db.select().from(studyDocuments).where(eq(studyDocuments.userId, user.id)).orderBy(desc(studyDocuments.createdAt)),
      db.select().from(flashcards).where(eq(flashcards.userId, user.id)),
      db.select().from(resumeVersions).where(eq(resumeVersions.userId, user.id)).orderBy(desc(resumeVersions.createdAt)),
      db.select().from(roadmapMilestones).where(eq(roadmapMilestones.userId, user.id)),
      db.select().from(mockInterviews).where(eq(mockInterviews.userId, user.id)).orderBy(desc(mockInterviews.createdAt)),
      db.select().from(codingSubmissions).where(eq(codingSubmissions.userId, user.id)).orderBy(desc(codingSubmissions.createdAt)),
      db.select().from(studentProjects).where(eq(studentProjects.userId, user.id)).orderBy(desc(studentProjects.createdAt)),
      db.select().from(startupVentures).where(eq(startupVentures.userId, user.id)).orderBy(desc(startupVentures.createdAt)),
      db.select().from(mentorFeedback).where(eq(mentorFeedback.userId, user.id)).orderBy(desc(mentorFeedback.createdAt)),
      db.select().from(aiConversations).where(eq(aiConversations.userId, user.id)).orderBy(desc(aiConversations.createdAt)).limit(1),
    ]);

    const seed = createSeedWorkspace();
    const quotaRow = quotaRows[0];

    return {
      profile: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        role: (user.role as WorkspaceState['profile']['role']) || 'STUDENT',
        targetRole: user.targetRole,
        planTier: (user.planTier as WorkspaceState['profile']['planTier']) || 'FREE',
        githubUsername: user.githubUsername,
        streakDays: user.streakDays,
        activeCodingDays30d: user.activeCodingDays30d,
      },
      quota: quotaRow
        ? {
            aiQueriesUsed: quotaRow.aiQueriesUsed,
            resumeScansUsed: quotaRow.resumeScansUsed,
            mockInterviewsUsed: quotaRow.mockInterviewsUsed,
            quizGenerationsUsed: quotaRow.quizGenerationsUsed,
            resetAt: quotaRow.resetAt.toISOString(),
          }
        : seed.quota,
      skills: skillRows.map((s) => ({
        id: String(s.id),
        skillName: s.skillName,
        category: s.category,
        masteryScore: s.masteryScore,
        isRoleRequired: s.isRoleRequired,
        lastEvidence: s.lastEvidence,
        updatedAt: s.updatedAt.toISOString(),
      })),
      documents: docRows.map((d) => ({
        id: String(d.id),
        title: d.title,
        fileType: d.fileType,
        pageCount: d.pageCount,
        content: d.content,
        summary: d.summary,
        createdAt: d.createdAt.toISOString(),
      })),
      flashcards: fcRows.map((f) => ({
        id: String(f.id),
        docId: f.docId ? String(f.docId) : null,
        topic: f.topic,
        front: f.front,
        back: f.back,
        repetitions: f.repetitions,
        intervalDays: f.intervalDays,
        easeFactor: f.easeFactor,
        nextReviewAt: f.nextReviewAt,
        lastReviewedAt: f.lastReviewedAt,
      })),
      resumes: resRows.map((r) => ({
        id: String(r.id),
        versionLabel: r.versionLabel,
        targetRole: r.targetRole,
        atsScore: r.atsScore,
        resumeText: r.resumeText,
        jobDescription: r.jobDescription,
        missingSkills: safeJsonParse(r.missingSkillsJson, []),
        rewrites: safeJsonParse(r.rewritesJson, []),
        githubAudit: safeJsonParse(r.githubAuditJson, null),
        createdAt: r.createdAt.toISOString(),
      })),
      milestones: msRows.map((m) => ({
        id: String(m.id),
        targetRole: m.targetRole,
        horizon: (m.horizon as RoadmapMilestone['horizon']) || '90d',
        weekNumber: m.weekNumber,
        taskType: (m.taskType as RoadmapMilestone['taskType']) || 'THEORY',
        title: m.title,
        description: m.description,
        skillTag: m.skillTag,
        status: (m.status as RoadmapMilestone['status']) || 'TODO',
      })),
      interviews: intRows.map((i) => ({
        id: String(i.id),
        roundType: (i.roundType as WorkspaceState['interviews'][number]['roundType']) || 'Technical',
        targetRole: i.targetRole,
        mode: (i.mode as 'TEXT' | 'VOICE') || 'TEXT',
        overallScore: i.overallScore,
        technicalScore: i.technicalScore,
        communicationScore: i.communicationScore,
        confidenceScore: i.confidenceScore,
        starScore: i.starScore,
        wpm: i.wpm,
        fillerWords: i.fillerWords,
        transcript: safeJsonParse(i.transcriptJson, []),
        feedbackSummary: i.feedbackSummary,
        strengths: [],
        weaknesses: [],
        createdAt: i.createdAt.toISOString(),
      })),
      codingSubmissions: codeRows.map((c) => ({
        id: String(c.id),
        language: c.language,
        problemTitle: c.problemTitle,
        code: c.code,
        qualityScore: c.qualityScore,
        timeBigO: c.timeBigO,
        spaceBigO: c.spaceBigO,
        securityFlags: safeJsonParse(c.securityFlagsJson, []),
        reviewSummary: c.reviewSummary,
        createdAt: c.createdAt.toISOString(),
      })),
      projects: projRows.map((p) => ({
        id: String(p.id),
        title: p.title,
        domain: p.domain,
        stack: p.stack,
        qualityScore: p.qualityScore,
        githubUrl: p.githubUrl,
        blueprint: safeJsonParse(p.blueprintJson, seed.projects[0].blueprint),
        createdAt: p.createdAt.toISOString(),
      })),
      startups: startupRows.map((st) => ({
        id: String(st.id),
        name: st.name,
        domain: st.domain,
        targetMarket: st.targetMarket,
        canvas: safeJsonParse(st.canvasJson, seed.startups[0].canvas),
        createdAt: st.createdAt.toISOString(),
      })),
      mentorFeedback: fbRows.map((f) => ({
        id: String(f.id),
        mentorName: f.mentorName,
        studentName: f.studentName,
        note: f.note,
        assignedTask: f.assignedTask,
        createdAt: f.createdAt.toISOString(),
      })),
      agentMessages:
        convRows.length > 0
          ? safeJsonParse(convRows[0].messagesJson, seed.agentMessages)
          : seed.agentMessages,
      cohortStudents: seed.cohortStudents,
    };
  } catch (error) {
    console.error('Database loadFullWorkspace failed:', error);
    throw new Error('Failed to load workspace records.', { cause: error });
  }
}

export async function persistKnowledgeDeltas(userId: number, deltas: KnowledgeDelta[]) {
  if (!deltas || deltas.length === 0) return;
  try {
    const existing = await db
      .select()
      .from(userKnowledgeSkills)
      .where(eq(userKnowledgeSkills.userId, userId));

    for (const d of deltas) {
      const target = existing.find(
        (row) => row.skillName.toLowerCase() === d.skill.trim().toLowerCase(),
      );
      if (target) {
        const nextScore = Math.max(0, Math.min(100, Math.round(target.masteryScore + d.delta)));
        await db
          .update(userKnowledgeSkills)
          .set({
            masteryScore: nextScore,
            lastEvidence: d.evidence,
            updatedAt: new Date(),
          })
          .where(eq(userKnowledgeSkills.id, target.id));
      } else {
        await db.insert(userKnowledgeSkills).values({
          userId,
          skillName: d.skill.trim(),
          category: d.category || 'Core Engineering',
          masteryScore: Math.max(0, Math.min(100, Math.round(50 + d.delta))),
          isRoleRequired: true,
          lastEvidence: d.evidence,
        });
      }
    }
  } catch (error) {
    console.error('Failed to persist knowledge deltas:', error);
  }
}

export async function saveFlashcardReview(
  userId: number,
  cardId: number,
  update: Pick<FlashcardItem, 'repetitions' | 'intervalDays' | 'easeFactor' | 'nextReviewAt' | 'lastReviewedAt'>,
) {
  try {
    await db
      .update(flashcards)
      .set({
        repetitions: update.repetitions,
        intervalDays: update.intervalDays,
        easeFactor: update.easeFactor,
        nextReviewAt: update.nextReviewAt,
        lastReviewedAt: update.lastReviewedAt ?? new Date().toISOString(),
      })
      .where(eq(flashcards.id, cardId));
  } catch (error) {
    console.error('Failed to update flashcard review:', error);
    throw new Error('Failed to save flashcard review.', { cause: error });
  }
}

export async function deleteUserAccountData(uid: string) {
  try {
    await db.delete(users).where(eq(users.uid, uid));
  } catch (error) {
    console.error('Failed to delete account:', error);
    throw new Error('Failed to erase account records.', { cause: error });
  }
}
