import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  passwordHash: text('password_hash'),
  displayName: text('display_name').notNull().default('Student'),
  role: text('role').notNull().default('STUDENT'), // STUDENT | MENTOR | ADMIN
  targetRole: text('target_role').notNull().default('Backend Software Engineer'),
  planTier: text('plan_tier').notNull().default('FREE'), // FREE | PRO
  githubUsername: text('github_username').notNull().default(''),
  streakDays: integer('streak_days').notNull().default(1),
  activeCodingDays30d: integer('active_coding_days_30d').notNull().default(14),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userQuotas = pgTable('user_quotas', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  aiQueriesUsed: integer('ai_queries_used').notNull().default(0),
  resumeScansUsed: integer('resume_scans_used').notNull().default(0),
  mockInterviewsUsed: integer('mock_interviews_used').notNull().default(0),
  quizGenerationsUsed: integer('quiz_generations_used').notNull().default(0),
  resetAt: timestamp('reset_at').defaultNow().notNull(),
});

export const userKnowledgeSkills = pgTable('user_knowledge_skills', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  skillName: text('skill_name').notNull(),
  category: text('category').notNull().default('Core Engineering'),
  masteryScore: integer('mastery_score').notNull().default(50),
  isRoleRequired: boolean('is_role_required').notNull().default(true),
  lastEvidence: text('last_evidence').notNull().default('Initial assessment'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studyDocuments = pgTable('study_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  fileType: text('file_type').notNull().default('MD'),
  pageCount: integer('page_count').notNull().default(1),
  content: text('content').notNull(),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const flashcards = pgTable('flashcards', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  docId: integer('doc_id').references(() => studyDocuments.id, { onDelete: 'set null' }),
  topic: text('topic').notNull(),
  front: text('front').notNull(),
  back: text('back').notNull(),
  repetitions: integer('repetitions').notNull().default(0),
  intervalDays: integer('interval_days').notNull().default(1),
  easeFactor: doublePrecision('ease_factor').notNull().default(2.5),
  nextReviewAt: text('next_review_at').notNull(),
  lastReviewedAt: text('last_reviewed_at'),
});

export const resumeVersions = pgTable('resume_versions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  versionLabel: text('version_label').notNull(),
  targetRole: text('target_role').notNull(),
  atsScore: doublePrecision('ats_score').notNull(),
  resumeText: text('resume_text').notNull(),
  jobDescription: text('job_description').notNull().default(''),
  missingSkillsJson: text('missing_skills_json').notNull().default('[]'),
  rewritesJson: text('rewrites_json').notNull().default('[]'),
  githubAuditJson: text('github_audit_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const roadmapMilestones = pgTable('roadmap_milestones', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetRole: text('target_role').notNull(),
  horizon: text('horizon').notNull().default('90d'),
  weekNumber: integer('week_number').notNull().default(1),
  taskType: text('task_type').notNull().default('THEORY'), // THEORY | BUILD | CHECKPOINT
  title: text('title').notNull(),
  description: text('description').notNull(),
  skillTag: text('skill_tag').notNull(),
  status: text('status').notNull().default('TODO'), // TODO | IN_PROGRESS | DONE
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mockInterviews = pgTable('mock_interviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  roundType: text('round_type').notNull(),
  targetRole: text('target_role').notNull(),
  mode: text('mode').notNull().default('TEXT'),
  overallScore: doublePrecision('overall_score').notNull(),
  technicalScore: doublePrecision('technical_score').notNull(),
  communicationScore: doublePrecision('communication_score').notNull(),
  confidenceScore: doublePrecision('confidence_score').notNull(),
  starScore: doublePrecision('star_score').notNull(),
  wpm: integer('wpm').notNull().default(0),
  fillerWords: integer('filler_words').notNull().default(0),
  transcriptJson: text('transcript_json').notNull().default('[]'),
  feedbackSummary: text('feedback_summary').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const codingSubmissions = pgTable('coding_submissions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  language: text('language').notNull(),
  problemTitle: text('problem_title').notNull(),
  code: text('code').notNull(),
  qualityScore: doublePrecision('quality_score').notNull(),
  timeBigO: text('time_big_o').notNull().default('O(n)'),
  spaceBigO: text('space_big_o').notNull().default('O(n)'),
  securityFlagsJson: text('security_flags_json').notNull().default('[]'),
  reviewSummary: text('review_summary').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentProjects = pgTable('student_projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  domain: text('domain').notNull(),
  stack: text('stack').notNull(),
  qualityScore: doublePrecision('quality_score').notNull().default(75),
  githubUrl: text('github_url').notNull().default(''),
  blueprintJson: text('blueprint_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const startupVentures = pgTable('startup_ventures', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  targetMarket: text('target_market').notNull(),
  canvasJson: text('canvas_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mentorFeedback = pgTable('mentor_feedback', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mentorName: text('mentor_name').notNull(),
  studentName: text('student_name').notNull(),
  note: text('note').notNull(),
  assignedTask: text('assigned_task').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiConversations = pgTable('ai_conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  activeAgent: text('active_agent').notNull().default('MemoryAgent'),
  intent: text('intent').notNull().default('general'),
  messagesJson: text('messages_json').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  quota: one(userQuotas, {
    fields: [users.id],
    references: [userQuotas.userId],
  }),
  skills: many(userKnowledgeSkills),
  studyDocuments: many(studyDocuments),
  flashcards: many(flashcards),
  resumeVersions: many(resumeVersions),
  roadmapMilestones: many(roadmapMilestones),
  mockInterviews: many(mockInterviews),
  codingSubmissions: many(codingSubmissions),
  studentProjects: many(studentProjects),
  startupVentures: many(startupVentures),
  mentorFeedback: many(mentorFeedback),
  aiConversations: many(aiConversations),
}));
