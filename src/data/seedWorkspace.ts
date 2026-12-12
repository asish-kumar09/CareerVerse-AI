import type { WorkspaceState } from '../types/careerverse.ts';

export const STUDENT_AVATAR_URL =
  '/src/assets/images/avatar_student_aarav_1797093468145.jpg';
export const MENTOR_AVATAR_URL =
  '/src/assets/images/avatar_mentor_nair_1797093465608.jpg';

const nowIso = new Date().toISOString();
const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
const twoDaysAgoIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

export function createSeedWorkspace(): WorkspaceState {
  return {
    profile: {
      id: 1,
      uid: 'demo-aarav-sharma',
      email: 'aarav.sharma@university.edu',
      displayName: 'Aarav Sharma',
      role: 'STUDENT',
      targetRole: 'Backend Software Engineer',
      planTier: 'FREE',
      githubUsername: 'aarav-dev',
      streakDays: 12,
      activeCodingDays30d: 15,
    },
    quota: {
      aiQueriesUsed: 3,
      resumeScansUsed: 1,
      mockInterviewsUsed: 1,
      quizGenerationsUsed: 2,
      resetAt: tomorrowIso,
    },
    skills: [
      {
        id: 'sk-dsa',
        skillName: 'Data Structures & Algorithms',
        category: 'Core CS',
        masteryScore: 76,
        isRoleRequired: true,
        lastEvidence: 'Solved 28 medium graph & tree problems',
        updatedAt: yesterdayIso,
      },
      {
        id: 'sk-dp',
        skillName: 'Dynamic Programming',
        category: 'Core CS',
        masteryScore: 44,
        isRoleRequired: true,
        lastEvidence: 'Missed 2 knapsack state-transition questions in Coding Mentor',
        updatedAt: yesterdayIso,
      },
      {
        id: 'sk-sysdesign',
        skillName: 'System Design & Caching',
        category: 'Architecture',
        masteryScore: 52,
        isRoleRequired: true,
        lastEvidence: 'Mock interview #2 highlighted weak cache invalidation depth',
        updatedAt: twoDaysAgoIso,
      },
      {
        id: 'sk-sql',
        skillName: 'PostgreSQL & Indexing',
        category: 'Backend',
        masteryScore: 81,
        isRoleRequired: true,
        lastEvidence: 'Scored 90% on DBMS B+ Tree & ACID quiz',
        updatedAt: yesterdayIso,
      },
      {
        id: 'sk-api',
        skillName: 'REST APIs & Auth Security',
        category: 'Backend',
        masteryScore: 79,
        isRoleRequired: true,
        lastEvidence: 'Verified in GitHub repo payflow-ledger',
        updatedAt: twoDaysAgoIso,
      },
      {
        id: 'sk-os',
        skillName: 'Operating Systems',
        category: 'Core CS',
        masteryScore: 71,
        isRoleRequired: true,
        lastEvidence: 'Reviewed 8 SM-2 flashcards on Virtual Memory',
        updatedAt: yesterdayIso,
      },
    ],
    documents: [
      {
        id: 'doc-os-1',
        title: 'OS_Lecture_07_VirtualMemory_Deadlocks.pdf',
        fileType: 'PDF',
        pageCount: 4,
        summary:
          'Covers demand paging, page replacement policies (LRU vs Belady optimal), TLB hit ratio math, and the four Coffman deadlock conditions with Banker algorithm avoidance.',
        content: `--- Page 1 ---
Virtual Memory & Demand Paging
Virtual memory decouples a process's logical address space from physical RAM. Instead of loading an entire executable into frames, Demand Paging loads pages lazily only when a Page Fault trap occurs. The MMU translates virtual page numbers (VPN) to physical frame numbers (PFN) using a multi-level page table cached in the Translation Lookaside Buffer (TLB).

Effective Access Time (EAT) formula:
EAT = alpha * (TLB_time + Mem_time) + (1 - alpha) * (TLB_time + 2 * Mem_time), where alpha is the TLB hit ratio.

--- Page 2 ---
Page Replacement & Thrashing
When physical frames are full, the OS selects a victim frame. FIFO suffers from Belady's Anomaly (adding more frames can increase page faults). Least Recently Used (LRU) approximates Belady's Optimal algorithm using temporal locality, often implemented via the Clock (Second-Chance) approximation bit.

Thrashing occurs when the combined Working Set of active processes exceeds available physical memory, causing the CPU to spend more time paging than executing instructions.

--- Page 3 ---
Deadlock Characterization (Coffman Conditions)
A deadlock requires all four Coffman conditions to hold simultaneously:
1. Mutual Exclusion: At least one resource is held in a non-shareable mode.
2. Hold and Wait: A process holds at least one resource while waiting to acquire additional resources held by others.
3. No Preemption: Resources cannot be forcibly reclaimed; they must be released voluntarily.
4. Circular Wait: A closed cycle of processes exists where each waits for a resource held by the next.

--- Page 4 ---
Deadlock Avoidance: Banker's Algorithm
Dijkstra's Banker's Algorithm inspects every resource allocation request before granting it. A state is Safe if there exists at least one safe sequence <P1, P2, ..., Pn> where each process's remaining Need can be satisfied by currently Available resources plus resources held by preceding processes. Time complexity is O(m * n^2) for m resource types and n processes.`,
        createdAt: twoDaysAgoIso,
      },
      {
        id: 'doc-dbms-2',
        title: 'DBMS_Transactions_BPlusTrees.md',
        fileType: 'MD',
        pageCount: 2,
        summary:
          'Covers ACID transaction properties, MVCC snapshot isolation in PostgreSQL, write-ahead logging (WAL), and B+ Tree range-scan indexing.',
        content: `--- Page 1 ---
ACID Transactions & Isolation Levels
Atomicity guarantees all-or-nothing execution via Write-Ahead Logging (WAL). Isolation prevents concurrent anomalies: Dirty Reads, Non-Repeatable Reads, and Phantom Reads. PostgreSQL implements Multi-Version Concurrency Control (MVCC) so readers never block writers and writers never block readers under Read Committed and Repeatable Read snapshots.

--- Page 2 ---
B+ Tree Indexing & Composite Keys
Relational databases use B+ Trees for primary and secondary indexes because all row pointers live in linked leaf nodes, enabling O(log n) point lookups and fast sequential range scans. For composite indexes (a, b), the Leftmost Prefix Rule means queries filtering only on b cannot leverage the index efficiently.`,
        createdAt: yesterdayIso,
      },
    ],
    flashcards: [
      {
        id: 'fc-1',
        docId: 'doc-os-1',
        topic: 'Operating Systems',
        front: 'What are the 4 Coffman conditions required simultaneously for a deadlock?',
        back: '1. Mutual Exclusion, 2. Hold and Wait, 3. No Preemption, 4. Circular Wait. Breaking any single condition prevents deadlock.',
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.5,
        nextReviewAt: yesterdayIso,
        lastReviewedAt: twoDaysAgoIso,
      },
      {
        id: 'fc-2',
        docId: 'doc-os-1',
        topic: 'Operating Systems',
        front: 'Why does FIFO page replacement suffer from Belady’s Anomaly while LRU does not?',
        back: 'LRU satisfies the stack property (pages in memory with k frames are always a subset of pages with k+1 frames). FIFO violates this property.',
        repetitions: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        nextReviewAt: yesterdayIso,
        lastReviewedAt: null,
      },
      {
        id: 'fc-3',
        docId: null,
        topic: 'Dynamic Programming',
        front: 'When optimizing 0/1 Knapsack from O(N*W) space to O(W) space, why must the inner capacity loop iterate backwards?',
        back: 'Iterating w from W down to weight[i] guarantees dp[w - weight[i]] holds values from the previous row (i-1), preventing reusing the same item multiple times.',
        repetitions: 0,
        intervalDays: 1,
        easeFactor: 2.36,
        nextReviewAt: yesterdayIso,
        lastReviewedAt: twoDaysAgoIso,
      },
      {
        id: 'fc-4',
        docId: 'doc-dbms-2',
        topic: 'PostgreSQL & Indexing',
        front: 'How does PostgreSQL MVCC avoid read-write lock contention?',
        back: 'Each row update creates a new tuple version stamped with transaction IDs (xmin/xmax). Readers see a consistent snapshot without blocking concurrent writers.',
        repetitions: 2,
        intervalDays: 6,
        easeFactor: 2.6,
        nextReviewAt: tomorrowIso,
        lastReviewedAt: yesterdayIso,
      },
    ],
    resumes: [
      {
        id: 'res-v2',
        versionLabel: 'v2.1 — Backend SWE Intern',
        targetRole: 'Backend Software Engineer',
        atsScore: 78,
        resumeText: `AARAV SHARMA | Backend Software Engineering Junior
GitHub: github.com/aarav-dev | Email: aarav.sharma@university.edu

EDUCATION
B.Tech in Computer Science & Engineering (CGPA: 8.6/10) — Expected May 2027

EXPERIENCE & PROJECTS
PayFlow Ledger API (Node.js, TypeScript, PostgreSQL, Redis)
- Worked on backend APIs for student peer-to-peer expense splitting and ledger reconciliation.
- Built authentication using JWT tokens and stored user transactions in PostgreSQL.
- Added Redis caching to make dashboard responses faster.

CampusQueue Health Scheduler (Java, Spring Boot, React)
- Developed a queue management application for the campus clinic.
- Wrote unit tests and deployed the app on cloud hosting.

SKILLS
Languages: TypeScript, Java, Python, SQL, C++
Backend & Data: Node.js, Express, Spring Boot, PostgreSQL, Redis, Docker, Git`,
        jobDescription:
          'Seeking Backend Software Engineer Intern with strong DSA, PostgreSQL schema design, REST API security, Redis caching, distributed systems fundamentals, and automated testing.',
        missingSkills: ['Rate Limiting / Circuit Breakers', 'OpenTelemetry Observability', 'CI/CD GitHub Actions'],
        rewrites: [
          {
            original: 'Worked on backend APIs for student peer-to-peer expense splitting and ledger reconciliation.',
            rewritten:
              'Architected idempotent double-entry ledger REST APIs in TypeScript & PostgreSQL, reconciling [INSERT_METRIC] weekly transactions with zero balance drift via serializable row locks.',
            rationale: 'Applies Google XYZ formula with strong architectural verbs and explicit metric placeholder.',
          },
          {
            original: 'Added Redis caching to make dashboard responses faster.',
            rewritten:
              'Reduced p95 dashboard query latency by [INSERT_METRIC]% (from ~[X]ms to ~[Y]ms) by implementing Redis cache-aside invalidation with 5-minute TTLs on hot ledger aggregations.',
            rationale: 'Replaces vague "faster" claim with concrete caching strategy and latency structure.',
          },
        ],
        githubAudit: {
          username: 'aarav-dev',
          verifiedSkills: ['TypeScript', 'PostgreSQL', 'Node.js', 'React', 'Java'],
          unverifiedResumeClaims: ['Docker', 'Redis'],
          repoCount: 9,
          codeQualityEstimate: 78,
          syncedAt: yesterdayIso,
          topRepos: [
            {
              name: 'payflow-ledger',
              language: 'TypeScript',
              stars: 14,
              description: 'Double-entry expense ledger API with PostgreSQL and Drizzle ORM',
              updatedAt: yesterdayIso,
              url: 'https://github.com/aarav-dev/payflow-ledger',
              hasTestsIndicator: true,
            },
            {
              name: 'campus-queue-boot',
              language: 'Java',
              stars: 7,
              description: 'Spring Boot clinic appointment queue with priority triage',
              updatedAt: twoDaysAgoIso,
              url: 'https://github.com/aarav-dev/campus-queue-boot',
              hasTestsIndicator: true,
            },
          ],
        },
        createdAt: twoDaysAgoIso,
      },
    ],
    milestones: [
      {
        id: 'ms-1',
        targetRole: 'Backend Software Engineer',
        horizon: '90d',
        weekNumber: 1,
        taskType: 'THEORY',
        title: 'Master 1D & 2D Dynamic Programming State Transitions',
        description:
          'Study memoization vs tabulation patterns across Knapsack, LCS, and Coin Change to close the 44% PKG gap.',
        skillTag: 'Dynamic Programming',
        status: 'IN_PROGRESS',
      },
      {
        id: 'ms-2',
        targetRole: 'Backend Software Engineer',
        horizon: '90d',
        weekNumber: 1,
        taskType: 'BUILD',
        title: 'Implement Token-Bucket Rate Limiter with Redis',
        description:
          'Add Redis-backed sliding window rate limiting and Dockerfile to payflow-ledger so GitHub verifies Redis & Docker.',
        skillTag: 'System Design & Caching',
        status: 'TODO',
      },
      {
        id: 'ms-3',
        targetRole: 'Backend Software Engineer',
        horizon: '90d',
        weekNumber: 1,
        taskType: 'CHECKPOINT',
        title: 'Complete Timed System Design Mock Interview (Caching & Sharding)',
        description:
          'Achieve >= 75/100 rubric score focusing on cache stampede mitigation and consistent hashing.',
        skillTag: 'System Design & Caching',
        status: 'TODO',
      },
      {
        id: 'ms-4',
        targetRole: 'Backend Software Engineer',
        horizon: '90d',
        weekNumber: 2,
        taskType: 'THEORY',
        title: 'PostgreSQL EXPLAIN ANALYZE & Composite Index Tuning',
        description:
          'Benchmark sequential scans vs covering B+ Tree indexes on 500k synthetic ledger rows.',
        skillTag: 'PostgreSQL & Indexing',
        status: 'DONE',
      },
      {
        id: 'ms-5',
        targetRole: 'Backend Software Engineer',
        horizon: '90d',
        weekNumber: 2,
        taskType: 'BUILD',
        title: 'Quantify Latency Benchmarks & Ship Resume v3',
        description:
          'Run k6 load test against PayFlow API, capture p95 numbers, and replace [INSERT_METRIC] placeholders.',
        skillTag: 'REST APIs & Auth Security',
        status: 'TODO',
      },
      {
        id: 'ms-6',
        targetRole: 'Backend Software Engineer',
        horizon: '90d',
        weekNumber: 3,
        taskType: 'CHECKPOINT',
        title: 'Full-Loop Behavioral + DSA Mock Round',
        description:
          'Practice STAR stories under 145 WPM with fewer than 3 filler words per answer.',
        skillTag: 'Data Structures & Algorithms',
        status: 'TODO',
      },
    ],
    interviews: [
      {
        id: 'int-1',
        roundType: 'Technical',
        targetRole: 'Backend Software Engineer',
        mode: 'TEXT',
        overallScore: 66,
        technicalScore: 68,
        communicationScore: 70,
        confidenceScore: 64,
        starScore: 62,
        wpm: 138,
        fillerWords: 4,
        transcript: [
          {
            speaker: 'interviewer',
            text: 'How would you prevent double-spending when two concurrent requests try to withdraw from the same wallet balance in PostgreSQL?',
            timestamp: twoDaysAgoIso,
          },
          {
            speaker: 'candidate',
            text: 'I would wrap the balance check and update inside a SQL transaction using SELECT ... FOR UPDATE row-level locking, and enforce an idempotency key unique constraint so retried requests never execute twice.',
            timestamp: twoDaysAgoIso,
          },
        ],
        feedbackSummary:
          'Strong transactional intuition on row locks and idempotency keys. Needs deeper trade-off analysis on optimistic concurrency control (version columns) and read-replica lag.',
        strengths: ['Clear PostgreSQL locking primitives', 'Mentioned idempotency keys proactively'],
        weaknesses: ['Did not discuss deadlock ordering under multi-wallet transfers', 'Could tighten STAR framing'],
        createdAt: twoDaysAgoIso,
      },
      {
        id: 'int-2',
        roundType: 'System Design',
        targetRole: 'Backend Software Engineer',
        mode: 'VOICE',
        overallScore: 70,
        technicalScore: 65,
        communicationScore: 74,
        confidenceScore: 71,
        starScore: 70,
        wpm: 142,
        fillerWords: 3,
        transcript: [
          {
            speaker: 'interviewer',
            text: 'Design a rate-limited URL shortener handling 10,000 redirects per second with analytics.',
            timestamp: yesterdayIso,
          },
          {
            speaker: 'candidate',
            text: 'I would use Base62 encoded snowflake IDs, put Redis in front of PostgreSQL for read-heavy redirects with LRU eviction, and stream click analytics asynchronously through a queue.',
            timestamp: yesterdayIso,
          },
        ],
        feedbackSummary:
          'Solid high-level architecture and clear pacing (142 WPM). Probing 10x scale revealed gaps in cache-stampede protection and hot-key sharding.',
        strengths: ['Clean read/write separation', 'Well-paced spoken delivery'],
        weaknesses: ['Missed cache-stampede mitigation (singleflight/jitter)', 'No back-of-envelope storage math'],
        createdAt: yesterdayIso,
      },
    ],
    codingSubmissions: [
      {
        id: 'code-1',
        language: 'TypeScript',
        problemTitle: 'LRU Cache Implementation',
        code: `class LRUCache {
  private cap: number;
  private map = new Map<number, number>();
  constructor(capacity: number) { this.cap = capacity; }
  get(key: number): number {
    if (!this.map.has(key)) return -1;
    const val = this.map.get(key)!;
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }
  put(key: number, value: number): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.cap) {
      const oldest = this.map.keys().next().value!;
      this.map.delete(oldest);
    }
  }
}`,
        qualityScore: 84,
        timeBigO: 'O(1)',
        spaceBigO: 'O(capacity)',
        securityFlags: [],
        reviewSummary:
          'Clean O(1) leveraging JS Map insertion-order guarantees. Consider validating capacity > 0 in constructor.',
        createdAt: yesterdayIso,
      },
    ],
    projects: [
      {
        id: 'proj-1',
        title: 'PayFlow Double-Entry Ledger',
        domain: 'FinTech & Payments',
        stack: 'TypeScript · Express · PostgreSQL · Redis',
        qualityScore: 79,
        githubUrl: 'https://github.com/aarav-dev/payflow-ledger',
        blueprint: {
          marketGap:
            'Student group-expense apps store mutable balances instead of auditable double-entry journal rows, causing silent drift on partial settlements.',
          competitors: [
            {
              name: 'Splitwise',
              limitation: 'Paywalled daily entry limits and no webhook/API export for student clubs',
              differentiation: 'Open double-entry ledger with immutable audit log & UPI/Stripe settlement webhooks',
            },
          ],
          entities: [
            { name: 'accounts', fields: ['id (PK)', 'user_id (FK)', 'currency', 'balance_cents'], relations: ['1:N ledger_entries'] },
            { name: 'transactions', fields: ['id (PK)', 'idempotency_key (UNIQUE)', 'status', 'created_at'], relations: ['1:N ledger_entries'] },
            { name: 'ledger_entries', fields: ['id (PK)', 'tx_id (FK)', 'account_id (FK)', 'amount_cents'], relations: ['N:1 transactions'] },
          ],
          sqlDdl: `CREATE TABLE transactions (
  id BIGSERIAL PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'POSTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ledger_entries (
  id BIGSERIAL PRIMARY KEY,
  tx_id BIGINT NOT NULL REFERENCES transactions(id),
  account_id BIGINT NOT NULL,
  amount_cents BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
          apiEndpoints: [
            { method: 'POST', path: '/api/v1/transfers', description: 'Idempotent atomic debit/credit posting' },
            { method: 'GET', path: '/api/v1/accounts/:id/statement', description: 'Paginated ledger history with running balance' },
          ],
          folderTree: `payflow-ledger/
├── src/
│   ├── routes/transfers.ts
│   ├── services/ledgerEngine.ts
│   ├── db/schema.ts
│   └── middleware/idempotency.ts
└── tests/ledger.concurrency.test.ts`,
          weeklyPlan: [
            { week: 1, deliverable: 'PostgreSQL schema + idempotency middleware' },
            { week: 2, deliverable: 'Concurrency integration tests + k6 latency benchmarks' },
          ],
        },
        createdAt: twoDaysAgoIso,
      },
      {
        id: 'proj-2',
        title: 'CampusQueue Triage Engine',
        domain: 'Healthcare Operations',
        stack: 'Java · Spring Boot · React · PostgreSQL',
        qualityScore: 71,
        githubUrl: 'https://github.com/aarav-dev/campus-queue-boot',
        blueprint: {
          marketGap:
            'University clinics manage walk-ins on paper clipboards with zero wait-time visibility or urgency triage.',
          competitors: [
            {
              name: 'Generic Calendly',
              limitation: 'Cannot handle dynamic walk-in queues or nurse urgency overrides',
              differentiation: 'Real-time priority heap queue with SMS ETA notifications',
            },
          ],
          entities: [
            { name: 'clinic_visits', fields: ['id', 'student_id', 'triage_level', 'status', 'check_in_at'], relations: ['N:1 providers'] },
          ],
          sqlDdl: `CREATE TABLE clinic_visits (
  id SERIAL PRIMARY KEY,
  student_id TEXT NOT NULL,
  triage_level INT NOT NULL CHECK (triage_level BETWEEN 1 AND 5),
  status TEXT NOT NULL DEFAULT 'WAITING',
  check_in_at TIMESTAMPTZ DEFAULT NOW()
);`,
          apiEndpoints: [
            { method: 'POST', path: '/api/v1/queue/check-in', description: 'Register student walk-in with triage score' },
            { method: 'GET', path: '/api/v1/queue/live', description: 'Ordered live queue with dynamic ETA' },
          ],
          folderTree: `campus-queue/
├── backend/src/main/java/com/campus/queue/
└── frontend/src/components/LiveQueueBoard.tsx`,
          weeklyPlan: [
            { week: 1, deliverable: 'Priority queue service + PostgreSQL persistence' },
            { week: 2, deliverable: 'Live dashboard + doctor shift scheduling' },
          ],
        },
        createdAt: twoDaysAgoIso,
      },
    ],
    startups: [
      {
        id: 'st-1',
        name: 'LabSync AI',
        domain: 'Campus Lab Hardware Scheduling',
        targetMarket: 'Engineering Colleges & Makerspaces',
        canvas: {
          tarpitWarning:
            'Avoid building a generic student calendar app—universities only pay when tied to expensive equipment utilization, safety certification gating, and grant audit logs.',
          problem:
            'University electronics and robotics labs lose 35% of equipment uptime to double-bookings, untrained student damage, and untracked component inventory.',
          usp: 'Badge-gated equipment reservations paired with automated prerequisite micro-quizzes and maintenance telemetry.',
          icp: 'Lab Directors & Department Chairs at Tier-1/Tier-2 engineering universities managing 20+ oscilloscopes, 3D printers, or CNC units.',
          competitors: [
            { name: 'Google Sheets / Forms', weakness: 'Zero safety-cert enforcement or utilization analytics', edge: 'Automated certification gates & instant Dean audit reports' },
            { name: 'Enterprise LabVantage', weakness: '$50k+ pharma pricing, 6-month onboarding', edge: 'Self-serve $199/mo campus SaaS deployed in 1 afternoon' },
          ],
          pricingTiers: [
            { tier: 'Department Starter', price: '$149/mo', target: 'Single engineering lab', limits: 'Up to 30 instruments · 250 students' },
            { tier: 'Campus Scale', price: '$499/mo', target: 'Multi-department university', limits: 'Unlimited labs · SSO · Grant compliance exports' },
          ],
          unitEconomics: {
            estimatedCac: 650,
            monthlyArpu: 249,
            estimatedChurnPct: 3.5,
            ltv: 7114,
            ltvCacRatio: 10.9,
          },
          moscowMvp: {
            must: ['Instrument QR check-in/out', 'Safety quiz gating before booking', 'Conflict-free slot scheduler'],
            should: ['Broken equipment ticket alerts', 'Semester utilization CSV export'],
            could: ['RFID smart-plug power cutoff integration'],
            wont: ['Custom ERP procurement billing in v1'],
          },
          pitchSlides: [
            { slide: 1, title: 'Title & Hook', keyPoint: 'LabSync: Operating system for university engineering labs.' },
            { slide: 2, title: 'The $1.2B Broken Equipment Problem', keyPoint: 'Untrained bookings & idle oscilloscopes waste grant budgets.' },
            { slide: 3, title: 'Solution', keyPoint: 'QR + safety-gated booking in 60 seconds.' },
            { slide: 4, title: 'Why Now', keyPoint: 'ABET accreditation and hardware startups require verified lab logs.' },
            { slide: 5, title: 'Market Size', keyPoint: '18,000+ STEM universities globally ($420M initial SAM).' },
            { slide: 6, title: 'Product Walkthrough', keyPoint: 'Live demo: student passes safety check -> unlocks CNC slot.' },
            { slide: 7, title: 'Business Model', keyPoint: '$149–$499/mo per campus, 10.9x LTV:CAC.' },
            { slide: 8, title: 'Go-To-Market', keyPoint: 'Bottom-up via robotics clubs & lab TAs converting to Dept Chairs.' },
            { slide: 9, title: 'Competitive Moat', keyPoint: 'Campus-wide instrument & safety credential graph.' },
            { slide: 10, title: 'Traction & Ask', keyPoint: '3 pilot labs signed; raising $250k pre-seed for 25 campus deployments.' },
          ],
        },
        createdAt: yesterdayIso,
      },
    ],
    mentorFeedback: [
      {
        id: 'mf-1',
        mentorName: 'Prof. Meera Nair',
        studentName: 'Aarav Sharma',
        note: 'Your PostgreSQL & API fundamentals are strong, but System Design caching depth and Dynamic Programming are holding your FAANG-tier readiness back. Focus this week on 2 timed System Design mocks.',
        assignedTask: 'Complete Caching & Sharding System Design Mock + 10 DP flashcards by Friday',
        createdAt: yesterdayIso,
      },
    ],
    agentMessages: [
      {
        id: 'msg-welcome',
        role: 'assistant',
        activeAgent: 'MemoryAgent',
        intent: 'analytics',
        modelTier: 'gemini-4-hydrogen',
        content:
          'Welcome back, Aarav. Your Personal Knowledge Graph is synced across 6 core skills, 2 study documents, Resume v2.1, and 2 mock interviews.\n\n**Highest-ROI Focus Today:**\n1. **Dynamic Programming (44% mastery)** — 3 SM-2 flashcards are due for review.\n2. **System Design & Caching (52% mastery)** — Completing 2 timed mocks adds an estimated +4.2 pts to your Placement Score.\n3. **GitHub Verification** — Add a Dockerfile and Redis rate-limiter commit to `payflow-ledger` to verify those resume claims.\n\nAsk anything—I will automatically route your request to the right specialist agent and update your Knowledge Graph.',
        timestamp: nowIso,
      },
    ],
    cohortStudents: [
      {
        id: 'coh-1',
        name: 'Aarav Sharma',
        email: 'aarav.sharma@university.edu',
        track: 'Backend SWE',
        placementScore: 71.1,
        resumeScore: 78,
        skillScore: 64,
        interviewScore: 67.6,
        codingScore: 80.4,
        projectScore: 75,
        streakDays: 12,
        riskTag: 'System Design & DP Gap',
        weakestSkills: ['Dynamic Programming (44%)', 'System Design & Caching (52%)'],
        lastInterviewSummary: 'Good read/write separation; missed cache-stampede protection under 10x scale.',
      },
      {
        id: 'coh-2',
        name: 'Elena Rostova',
        email: 'elena.rostova@university.edu',
        track: 'Data / Backend Switcher',
        placementScore: 51.8,
        resumeScore: 61,
        skillScore: 54,
        interviewScore: 42,
        codingScore: 49,
        projectScore: 52,
        streakDays: 3,
        riskTag: 'At Risk (<55): Interview & Coding',
        weakestSkills: ['DSA Graphs (36%)', 'Behavioral STAR (42%)'],
        lastInterviewSummary: 'Hesitated on SQL window functions; speech pacing fast at 178 WPM with 9 fillers.',
      },
      {
        id: 'coh-3',
        name: 'Marcus Vance',
        email: 'marcus.vance@university.edu',
        track: 'Full-Stack / Indie Builder',
        placementScore: 66.4,
        resumeScore: 58,
        skillScore: 71,
        interviewScore: 64,
        codingScore: 68,
        projectScore: 83,
        streakDays: 9,
        riskTag: 'Stale Resume (-10% Penalty)',
        weakestSkills: ['ATS Quantification (58%)', 'Concurrency Locks (55%)'],
        lastInterviewSummary: 'Strong shipped portfolio projects; resume bullets lack latency & user metrics.',
      },
      {
        id: 'coh-4',
        name: 'Priya Menon',
        email: 'priya.menon@university.edu',
        track: 'Distributed Systems SWE',
        placementScore: 84.2,
        resumeScore: 88,
        skillScore: 85,
        interviewScore: 82,
        codingScore: 86,
        projectScore: 79,
        streakDays: 21,
        riskTag: 'Placement Ready',
        weakestSkills: ['Kubernetes Networking (72%)'],
        lastInterviewSummary: 'Excellent sharding math and crisp STAR framing across all 4 questions.',
      },
      {
        id: 'coh-5',
        name: 'Rohan Kulkarni',
        email: 'rohan.k@university.edu',
        track: 'Frontend / Product Eng',
        placementScore: 48.5,
        resumeScore: 55,
        skillScore: 49,
        interviewScore: 38,
        codingScore: 51,
        projectScore: 50,
        streakDays: 2,
        riskTag: 'At Risk (<55): Low Activity',
        weakestSkills: ['TypeScript Generics (41%)', 'Mock Interviews (38%)'],
        lastInterviewSummary: 'Only 1 mock interview completed; needs structured 30-day recovery sprint.',
      },
    ],
  };
}
