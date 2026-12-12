export type UserRole = 'STUDENT' | 'MENTOR' | 'ADMIN';
export type PlanTier = 'FREE' | 'PRO';
export type AgentIntent =
  | 'study'
  | 'resume'
  | 'career'
  | 'coding'
  | 'interview'
  | 'placement'
  | 'project'
  | 'startup'
  | 'analytics'
  | 'general';

export type ModuleId =
  | 'overview'
  | 'applications'
  | 'spatial'
  | 'agents'
  | 'study'
  | 'resume'
  | 'career'
  | 'coding'
  | 'interview'
  | 'placement'
  | 'project'
  | 'startup'
  | 'mentor';

export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type TaskCategory = 'Study' | 'Coding' | 'Career' | 'Applications';
export type ApplicationStage =
  | 'SAVED'
  | 'APPLIED'
  | 'OA'
  | 'INTERVIEW'
  | 'OFFER'
  | 'REJECTED';

export interface DailyTask {
  id: string;
  title: string;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate?: string;
  completed: boolean;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  compensation: string;
  stage: ApplicationStage;
  nextActionDate?: string;
  jobUrl?: string;
  notes: string;
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  label: string;
  durationMinutes: number;
  module: ModuleId;
  completedAt: string;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  targetRole: string;
  planTier: PlanTier;
  githubUsername: string;
  streakDays: number;
  activeCodingDays30d: number;
  dailyFocusGoalMin?: number;
}

export interface QuotaLedger {
  aiQueriesUsed: number;
  resumeScansUsed: number;
  mockInterviewsUsed: number;
  quizGenerationsUsed: number;
  resetAt: string;
}

export interface SkillNode {
  id: string;
  skillName: string;
  category: string;
  masteryScore: number;
  isRoleRequired: boolean;
  lastEvidence: string;
  updatedAt: string;
}

export interface KnowledgeDelta {
  skill: string;
  delta: number;
  category?: string;
  evidence: string;
}

export interface StudyDocument {
  id: string;
  title: string;
  fileType: string;
  pageCount: number;
  content: string;
  summary: string;
  createdAt: string;
}

export interface FlashcardItem {
  id: string;
  docId?: string | null;
  topic: string;
  front: string;
  back: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string;
  lastReviewedAt?: string | null;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topicTag: string;
  citation?: string;
}

export interface StudyConceptMap {
  summary: string;
  keyTakeaways: string[];
  concepts: {
    term: string;
    category: string;
    definition: string;
    connectsTo: string[];
  }[];
}

export interface ExecutiveDigest {
  headline: string;
  velocityScore: number;
  summary: string;
  wins: string[];
  focusAreas: string[];
  mentorNote: string;
}

export interface ResumeRewrite {
  original: string;
  rewritten: string;
  rationale: string;
}

export interface GitHubRepoSummary {
  name: string;
  language: string;
  stars: number;
  description: string;
  updatedAt: string;
  url: string;
  hasTestsIndicator?: boolean;
}

export interface GitHubAudit {
  username: string;
  verifiedSkills: string[];
  unverifiedResumeClaims: string[];
  repoCount: number;
  topRepos: GitHubRepoSummary[];
  codeQualityEstimate: number;
  syncedAt: string;
}

export interface ResumeVersion {
  id: string;
  versionLabel: string;
  targetRole: string;
  atsScore: number;
  resumeText: string;
  jobDescription: string;
  missingSkills: string[];
  rewrites: ResumeRewrite[];
  githubAudit?: GitHubAudit | null;
  createdAt: string;
}

export interface RoadmapMilestone {
  id: string;
  targetRole: string;
  horizon: '30d' | '90d' | '180d' | '365d';
  weekNumber: number;
  taskType: 'THEORY' | 'BUILD' | 'CHECKPOINT';
  title: string;
  description: string;
  skillTag: string;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
}

export interface InterviewTurn {
  speaker: 'interviewer' | 'candidate';
  text: string;
  timestamp: string;
  liveHint?: string;
}

export interface MockInterviewRecord {
  id: string;
  roundType: 'Technical' | 'DSA' | 'System Design' | 'Behavioral' | 'HR';
  targetRole: string;
  mode: 'TEXT' | 'VOICE';
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  confidenceScore: number;
  starScore: number;
  wpm: number;
  fillerWords: number;
  transcript: InterviewTurn[];
  feedbackSummary: string;
  strengths: string[];
  weaknesses: string[];
  createdAt: string;
}

export interface StaticSecurityFlag {
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  rule: string;
  message: string;
  line?: number;
}

export interface CodingSubmission {
  id: string;
  language: string;
  problemTitle: string;
  code: string;
  qualityScore: number;
  timeBigO: string;
  spaceBigO: string;
  securityFlags: StaticSecurityFlag[];
  reviewSummary: string;
  hints?: {
    level1Pattern: string;
    level2DataStructure: string;
    level3OptimalApproach: string;
  };
  refactoredCode?: string;
  createdAt: string;
}

export interface ProjectBlueprint {
  marketGap: string;
  competitors: { name: string; limitation: string; differentiation: string }[];
  entities: { name: string; fields: string[]; relations: string[] }[];
  sqlDdl: string;
  apiEndpoints: { method: string; path: string; description: string }[];
  folderTree: string;
  weeklyPlan: { week: number; deliverable: string }[];
}

export interface StudentProject {
  id: string;
  title: string;
  domain: string;
  stack: string;
  qualityScore: number;
  githubUrl: string;
  blueprint: ProjectBlueprint;
  createdAt: string;
}

export interface StartupCanvas {
  tarpitWarning: string;
  problem: string;
  usp: string;
  icp: string;
  competitors: { name: string; weakness: string; edge: string }[];
  pricingTiers: { tier: string; price: string; target: string; limits: string }[];
  unitEconomics: {
    estimatedCac: number;
    monthlyArpu: number;
    estimatedChurnPct: number;
    ltv: number;
    ltvCacRatio: number;
  };
  moscowMvp: {
    must: string[];
    should: string[];
    could: string[];
    wont: string[];
  };
  pitchSlides: { slide: number; title: string; keyPoint: string }[];
}

export interface StartupVenture {
  id: string;
  name: string;
  domain: string;
  targetMarket: string;
  canvas: StartupCanvas;
  createdAt: string;
}

export interface MentorFeedbackItem {
  id: string;
  mentorName: string;
  studentName: string;
  note: string;
  assignedTask: string;
  createdAt: string;
}

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: AgentIntent;
  activeAgent?: string;
  modelTier?: string;
  citations?: string[];
  knowledgeDeltas?: KnowledgeDelta[];
  timestamp: string;
}

export interface CohortStudent {
  id: string;
  name: string;
  email: string;
  track: string;
  placementScore: number;
  resumeScore: number;
  skillScore: number;
  interviewScore: number;
  codingScore: number;
  projectScore: number;
  streakDays: number;
  riskTag: string;
  weakestSkills: string[];
  lastInterviewSummary: string;
}

export interface PlacementReport {
  overallPlacementScore: number;
  breakdown: {
    resumeScore: number;
    skillScore: number;
    interviewScore: number;
    codingScore: number;
    projectScore: number;
  };
  weights: {
    resume: number;
    skill: number;
    interview: number;
    coding: number;
    project: number;
  };
  staleResumePenaltyApplied: boolean;
  companyMatch: {
    earlyStageStartup: number;
    midMarketProduct: number;
    enterpriseService: number;
    faangTier: number;
  };
  riskAreas: { area: string; severity: 'HIGH' | 'MEDIUM' | 'LOW'; impact: string }[];
  improvementPriorities: { action: string; estimatedLift: string; module: ModuleId }[];
}

export interface WorkspaceState {
  profile: UserProfile;
  quota: QuotaLedger;
  skills: SkillNode[];
  documents: StudyDocument[];
  flashcards: FlashcardItem[];
  resumes: ResumeVersion[];
  milestones: RoadmapMilestone[];
  interviews: MockInterviewRecord[];
  codingSubmissions: CodingSubmission[];
  projects: StudentProject[];
  startups: StartupVenture[];
  mentorFeedback: MentorFeedbackItem[];
  agentMessages: AgentChatMessage[];
  cohortStudents: CohortStudent[];
  dailyTasks?: DailyTask[];
  applications?: JobApplication[];
  focusSessions?: FocusSession[];
}
