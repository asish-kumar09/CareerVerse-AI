import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CheckCircle2, ChevronDown, Menu, X } from 'lucide-react';
import { MotionScrollReveal, STUDIO_EASE } from './MotionPrimitives.tsx';

interface LandingHomePageProps {
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

const HERO_IMG = '/src/assets/images/hero_architectural_studio_1797147825467.jpg';
const REVIEW_IMG = '/src/assets/images/editorial_code_review_1797147824457.jpg';
const INTERVIEW_IMG = '/src/assets/images/editorial_interview_prep_1797147826042.jpg';

const WORKFLOW_STEPS = [
  {
    index: '01',
    title: 'Define your target engineering role',
    detail:
      'Create an account and anchor your workspace to a concrete role—Backend, Full-Stack, ML, or Systems—along with your daily focus budget and GitHub profile.',
    artifact: 'Personal Knowledge Graph initialized',
  },
  {
    index: '02',
    title: 'Run daily execution and application tracking',
    detail:
      'Work through prioritized daily prep queues with a built-in Pomodoro timer while moving real company applications across Wishlist, Applied, OA, Interview, and Offer.',
    artifact: 'CSV pipeline export & focus streak log',
  },
  {
    index: '03',
    title: 'Verify knowledge, code, and resume evidence',
    detail:
      'Upload lecture notes for grounded RAG Q&A and SM-2 spaced repetition, run static OWASP + Big-O code checks, and cross-verify resume claims against public GitHub repos.',
    artifact: 'Audited resume versions & mastery deltas',
  },
  {
    index: '04',
    title: 'Rehearse interviews and forecast readiness',
    detail:
      'Complete timed text or voice mock interviews graded on technical rigor and STAR structure, then inspect your transparent 5-factor placement readiness forecast.',
    artifact: 'Deterministic score & 14-day recovery sprint',
  },
];

const READINESS_WEIGHTS = [
  { label: 'Resume ATS & Evidence', weight: '25%', basis: 'Latest version score with freshness decay after 30 days' },
  { label: 'Role-Required Skills', weight: '25%', basis: 'Weighted mastery across your Personal Knowledge Graph' },
  { label: 'Mock Interview Trend', weight: '20%', basis: 'Recent technical, STAR, and communication evaluations' },
  { label: 'Coding Consistency', weight: '15%', basis: '30-day active coding cadence plus static review quality' },
  { label: 'Shipped Projects', weight: '15%', basis: 'Architecture quality of documented portfolio builds' },
];

const FAQ_ITEMS = [
  {
    q: 'Why do I need an account before opening the workspace?',
    a: 'Every skill update, flashcard schedule, job application, resume version, and interview transcript is tied directly to your private account in PostgreSQL so your progress stays isolated and synced across sessions.',
  },
  {
    q: 'How is the placement readiness score calculated?',
    a: 'It uses a deterministic five-factor formula—never a black-box guess. Resume ATS quality (25%), role-required skill mastery (25%), mock interview performance (20%), coding consistency (15%), and project quality (15%) combine transparently with clear improvement priorities.',
  },
  {
    q: 'Can I export or erase my workspace data later?',
    a: 'Yes. Inside your workspace settings you can download a complete GDPR JSON archive of all your records at any time, or permanently erase your account and associated records with one confirmation.',
  },
  {
    q: 'Is CareerVerse AI really 100% free with no subscriptions?',
    a: 'Yes. Every module—AI study RAG tutoring, coding mentor reviews, resume and GitHub verification, voice and text mock interviews, and placement readiness scoring—is completely free with no credit card, subscription fees, or usage paywalls.',
  },
  {
    q: 'Does CareerVerse AI work with both email sign-up and Google?',
    a: 'Yes. You can register directly with an email address and password, or sign in with your Google account. Both options unlock the complete workspace for free.',
  },
];

export const LandingHomePage: React.FC<LandingHomePageProps> = ({ onOpenAuth }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [reviewImgFailed, setReviewImgFailed] = useState(false);
  const [interviewImgFailed, setInterviewImgFailed] = useState(false);
  const reduced = useReducedMotion();

  return (
    <div id="top" data-testid="landing-home" className="min-h-screen bg-[#F8F9FB] text-[#0F1419]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E2E6ED] bg-[#F8F9FB]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6 lg:px-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#0F1419] whitespace-nowrap shrink-0"
          >
            CareerVerse AI
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525C6A]"
          >
            <a
              href="#capabilities"
              className="transition-colors hover:text-[#0F1419] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-[#0F1419] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#readiness"
              className="transition-colors hover:text-[#0F1419] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Readiness Model
            </a>
            <a
              href="#free-access"
              className="transition-colors hover:text-[#0F1419] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Free Access
            </a>
            <a
              href="#faq"
              className="transition-colors hover:text-[#0F1419] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="transition-colors hover:text-[#0F1419] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Log In
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="cv-btn-3d rounded-lg px-4 py-2 text-sm whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E6ED] bg-white text-[#0F1419] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E2E6ED] bg-white px-6 py-4 md:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-3 text-sm font-medium text-[#0F1419]">
              <a href="#capabilities" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Capabilities
              </a>
              <a href="#workflow" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Workflow
              </a>
              <a href="#readiness" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Readiness Model
              </a>
              <a href="#free-access" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Free Access
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                FAQ
              </a>
              <div className="mt-2 flex items-center gap-3 border-t border-[#E2E6ED] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('login');
                  }}
                  className="flex-1 rounded-lg border border-[#CBD3DF] bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#0F1419]"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('signup');
                  }}
                  className="cv-btn-3d flex-1 rounded-lg px-4 py-2.5 text-center text-sm"
                >
                  Create Account
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* Editorial Hero Section */}
        <section className="mx-auto max-w-[1200px] px-6 pt-12 pb-16 lg:px-8 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy Column */}
            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.55, ease: STUDIO_EASE }}
              className="flex flex-col justify-between lg:col-span-6"
            >
              <div>
                <p className="text-sm font-medium text-[#525C6A]">
                  Engineering Career Studio <span aria-hidden="true">·</span> Placement &amp; Study Workspace
                </p>
                <h1 className="mt-5 font-display text-[clamp(2.45rem,4.5vw,3.9rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#0F1419]">
                  Prepare for software offers with measurable clarity.
                </h1>
                <p className="mt-6 max-w-[54ch] text-base leading-relaxed text-[#525C6A] sm:text-lg">
                  One disciplined workspace for students and early-career engineers. Organize daily
                  study queues, track every internship application, audit resumes against real
                  GitHub repositories, and rehearse technical interviews before recruiting season.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-4">
                  <motion.button
                    type="button"
                    whileHover={reduced ? undefined : { y: -1 }}
                    whileTap={reduced ? undefined : { scale: 0.99 }}
                    onClick={() => onOpenAuth('signup')}
                    className="cv-btn-3d inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm sm:text-base whitespace-nowrap shrink-0"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={reduced ? undefined : { y: -1 }}
                    whileTap={reduced ? undefined : { scale: 0.99 }}
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#CBD3DF] bg-white px-5 py-3 text-sm font-semibold text-[#0F1419] transition-colors hover:border-[#0F1419] sm:text-base whitespace-nowrap shrink-0"
                  >
                    Sign In to Workspace
                  </motion.button>
                </div>
              </div>

              <p className="mt-10 border-t border-[#E2E6ED] pt-5 text-xs text-[#525C6A]">
                Private PostgreSQL persistence per account <span aria-hidden="true">·</span> Full GDPR JSON export anytime <span aria-hidden="true">·</span> Sign in with Email or Google
              </p>
            </motion.div>

            {/* Right Editorial Photograph */}
            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: reduced ? 0 : 0.65, delay: reduced ? 0 : 0.08, ease: STUDIO_EASE }}
              className="lg:col-span-6"
            >
              <div className="h-full overflow-hidden rounded-xl border border-[#E2E6ED] bg-white">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMG}
                    alt="Minimalist daylight engineering study desk with laptop and system design notebook"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full min-h-[280px] w-full object-cover transition-transform duration-700 hover:scale-[1.02] lg:min-h-[430px]"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col justify-end bg-[#EAEEF5] p-8">
                    <p className="font-display text-2xl font-semibold text-[#0F1419]">
                      Focused Engineering Study
                    </p>
                    <p className="mt-2 text-sm text-[#525C6A]">
                      Structured systems design, spaced repetition, and application tracking.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* Full-width Architectural Proof Strip below Hero */}
          <MotionScrollReveal delay={0.1}>
            <div className="mt-14 grid grid-cols-2 border-y border-[#E2E6ED] py-7 lg:grid-cols-4">
              <div className="pr-4">
                <p className="font-mono text-2xl font-semibold text-[#0F1419] tabular-nums">13</p>
                <p className="mt-1 text-sm text-[#525C6A]">Connected study &amp; career instruments</p>
              </div>
              <div className="border-l border-[#E2E6ED] pl-4 pr-4">
                <p className="font-mono text-2xl font-semibold text-[#0F1419] tabular-nums">SM-2</p>
                <p className="mt-1 text-sm text-[#525C6A]">Adaptive spaced-repetition scheduling</p>
              </div>
              <div className="mt-6 border-t border-[#E2E6ED] pt-5 pr-4 lg:mt-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                <p className="font-mono text-2xl font-semibold text-[#0F1419] tabular-nums">5-Factor</p>
                <p className="mt-1 text-sm text-[#525C6A]">Deterministic placement readiness model</p>
              </div>
              <div className="mt-6 border-t border-l border-[#E2E6ED] pt-5 pl-4 lg:mt-0 lg:border-t-0 lg:pt-0 lg:pl-6">
                <p className="font-mono text-2xl font-semibold text-[#0F1419] tabular-nums">OWASP</p>
                <p className="mt-1 text-sm text-[#525C6A]">Static code security &amp; Big-O auditing</p>
              </div>
            </div>
          </MotionScrollReveal>
        </section>

        {/* Asymmetric Editorial Capabilities Section */}
        <section id="capabilities" className="border-t border-[#E2E6ED] bg-white py-20 lg:py-28">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#1D4ED8]">Workspace Capabilities</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#0F1419] sm:text-4xl">
                Built like an engineering notebook, not a generic chat wrapper.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#525C6A]">
                Each module reads from and writes back to your Personal Knowledge Graph, keeping
                your study notes, coding drills, resume evidence, and recruiting pipeline aligned.
              </p>
            </div>

            {/* Asymmetric Pair 1: 7 + 5 */}
            <div className="mt-14 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
              <div className="overflow-hidden rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] lg:col-span-7">
                {!reviewImgFailed ? (
                  <img
                    src={REVIEW_IMG}
                    alt="Two engineers reviewing system architecture blueprints on paper in a sunlit studio"
                    referrerPolicy="no-referrer"
                    onError={() => setReviewImgFailed(true)}
                    className="h-full min-h-[280px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[280px] items-end bg-[#EAEEF5] p-8">
                    <p className="font-display text-xl font-semibold text-[#0F1419]">
                      Code &amp; Resume Verification
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-8 lg:col-span-5">
                <div>
                  <p className="font-mono text-xs text-[#525C6A]">01 / EXECUTION &amp; PROOF</p>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-[#0F1419]">
                    Daily Execution, Job Pipeline &amp; Resume Verification
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#525C6A]">
                    Replace scattered spreadsheets and sticky notes with one structured daily loop.
                  </p>

                  <dl className="mt-6 space-y-4 border-t border-[#E2E6ED] pt-5 text-sm">
                    <div>
                      <dt className="font-semibold text-[#0F1419]">Daily Command &amp; Focus Timer</dt>
                      <dd className="mt-0.5 text-[#525C6A]">
                        Priority task queue paired with a persistent 25/50-minute deep-work timer.
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#0F1419]">Job Application Pipeline</dt>
                      <dd className="mt-0.5 text-[#525C6A]">
                        Track roles across Wishlist, Applied, OA, Interview, Offer, and export clean CSVs.
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#0F1419]">ATS Resume &amp; GitHub Audit</dt>
                      <dd className="mt-0.5 text-[#525C6A]">
                        Match resume bullets to real GitHub languages and rewrite vague claims in Google XYZ format.
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-8 pt-4 border-t border-[#E2E6ED]">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                  >
                    Open your execution workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Asymmetric Pair 2: 5 + 7 */}
            <div className="mt-8 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
              <div className="order-2 flex flex-col justify-between rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] p-8 lg:order-1 lg:col-span-5">
                <div>
                  <p className="font-mono text-xs text-[#525C6A]">02 / MASTERY &amp; INTERVIEWS</p>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-[#0F1419]">
                    Grounded Study RAG, Code Reviews &amp; Mock Interviews
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#525C6A]">
                    Turn passive reading into retained technical fluency and calm interview delivery.
                  </p>

                  <dl className="mt-6 space-y-4 border-t border-[#E2E6ED] pt-5 text-sm">
                    <div>
                      <dt className="font-semibold text-[#0F1419]">Study Assistant &amp; SM-2 Cards</dt>
                      <dd className="mt-0.5 text-[#525C6A]">
                        Ask citation-grounded questions over your own notes and schedule recall intervals automatically.
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#0F1419]">Coding Mentor &amp; OWASP Pre-Check</dt>
                      <dd className="mt-0.5 text-[#525C6A]">
                        Inspect time/space Big-O complexity and catch common injection or secret patterns early.
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[#0F1419]">Timed Mock Interviewer &amp; 3D Skill Graph</dt>
                      <dd className="mt-0.5 text-[#525C6A]">
                        Rehearse Technical, System Design, or HR rounds and inspect your skill coverage visually.
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-8 pt-4 border-t border-[#E2E6ED]">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                  >
                    Start studying with your account
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="order-1 overflow-hidden rounded-xl border border-[#E2E6ED] bg-[#F8F9FB] lg:order-2 lg:col-span-7">
                {!interviewImgFailed ? (
                  <img
                    src={INTERVIEW_IMG}
                    alt="Software engineer sketching distributed system architecture on a glass whiteboard"
                    referrerPolicy="no-referrer"
                    onError={() => setInterviewImgFailed(true)}
                    className="h-full min-h-[280px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[280px] items-end bg-[#EAEEF5] p-8">
                    <p className="font-display text-xl font-semibold text-[#0F1419]">
                      Structured Technical Interviews
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Numbered 01–04 Workflow Section */}
        <section id="workflow" className="border-t border-[#E2E6ED] bg-[#F8F9FB] py-20 lg:py-28">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <p className="text-sm font-medium text-[#1D4ED8]">How It Works</p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#0F1419]">
                  Four disciplined steps from onboarding to offer.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#525C6A]">
                  Sign up once to unlock your full personal studio. Nothing is shown until you
                  authenticate, keeping every application note and interview score strictly private.
                </p>
              </div>

              <div className="divide-y divide-[#E2E6ED] border-y border-[#E2E6ED] lg:col-span-8">
                {WORKFLOW_STEPS.map((step) => (
                  <div
                    key={step.index}
                    className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-12 sm:items-start"
                  >
                    <div className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums sm:col-span-2">
                      {step.index}.
                    </div>
                    <div className="sm:col-span-7">
                      <h3 className="font-sans text-base font-semibold text-[#0F1419]">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#525C6A]">
                        {step.detail}
                      </p>
                    </div>
                    <div className="text-xs font-medium text-[#525C6A] sm:col-span-3 sm:text-right">
                      {step.artifact}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Readiness Formula Section */}
        <section id="readiness" className="border-t border-[#E2E6ED] bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-[#1D4ED8]">Readiness Model</p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#0F1419]">
                  A transparent placement formula you can actually audit.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#525C6A]">
                  Instead of opaque predictions, CareerVerse AI scores your readiness from five
                  verifiable work streams and highlights the exact bottleneck holding back your next
                  10 points.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-xl border border-[#E2E6ED] bg-[#F8F9FB]">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E6ED] bg-white text-xs font-semibold text-[#525C6A]">
                        <th className="px-5 py-3.5">Readiness Component</th>
                        <th className="px-5 py-3.5 text-right">Weight</th>
                        <th className="hidden px-5 py-3.5 sm:table-cell">Evidence Basis</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E6ED]">
                      {READINESS_WEIGHTS.map((row) => (
                        <tr key={row.label} className="bg-[#F8F9FB]">
                          <td className="px-5 py-3.5 font-medium text-[#0F1419]">{row.label}</td>
                          <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#1D4ED8] tabular-nums">
                            {row.weight}
                          </td>
                          <td className="hidden px-5 py-3.5 text-xs text-[#525C6A] sm:table-cell">
                            {row.basis}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 100% Free Forever Open Access Section */}
        <section id="free-access" className="border-t border-[#E2E6ED] bg-[#F8F9FB] py-20 lg:py-24">
          <div className="mx-auto max-w-[1000px] px-6 lg:px-8">
            <MotionScrollReveal>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-sm font-medium text-[#1D4ED8]">Open Student Access</p>
                  <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#0F1419]">
                    100% Free Forever. No credit card, no paywalls.
                  </h2>
                </div>
                <div className="font-mono text-sm font-semibold text-[#1D4ED8] self-start sm:self-end">
                  $0 / forever · Unlimited access
                </div>
              </div>

              <div className="mt-10 rounded-xl border border-[#E2E6ED] bg-white p-7 sm:p-9">
                <div className="flex flex-col justify-between gap-6 border-b border-[#E2E6ED] pb-7 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-baseline gap-3">
                      <h3 className="font-display text-2xl font-semibold text-[#0F1419]">
                        Complete CareerVerse Workspace
                      </h3>
                      <span className="font-mono text-2xl font-semibold text-[#1D4ED8]">$0</span>
                    </div>
                    <p className="mt-2 max-w-xl text-sm text-[#525C6A]">
                      Every student account gets full, unrestricted access to all 13 engineering career tools—backed by your private PostgreSQL workspace.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="cv-btn-3d inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm whitespace-nowrap"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-7 grid grid-cols-1 gap-x-8 gap-y-3.5 text-sm text-[#0F1419] md:grid-cols-2">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    Unlimited AI mentor &amp; grounded RAG study Q&amp;A
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    Unlimited Resume ATS &amp; GitHub cross-audits
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    Unlimited voice &amp; text Mock Interviews with STAR rubrics
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    Static OWASP + Big-O code reviews &amp; Socratic hints
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    Full Job Pipeline Kanban, Pomodoro focus &amp; CSV export
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    100MB study note uploads &amp; 1-click GDPR JSON export
                  </div>
                </div>
              </div>
            </MotionScrollReveal>
          </div>
        </section>

        {/* Honest FAQ Section */}
        <section id="faq" className="border-t border-[#E2E6ED] bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-[820px] px-6 lg:px-8">
            <MotionScrollReveal>
              <p className="text-sm font-medium text-[#1D4ED8]">Frequently Asked Questions</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#0F1419]">
                Account access, free usage, data ownership, and scoring.
              </h2>

              <div className="mt-8 divide-y divide-[#E2E6ED] border-y border-[#E2E6ED]">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="py-5">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-[#0F1419]"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#525C6A] transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            transition={{ duration: reduced ? 0 : 0.22, ease: STUDIO_EASE }}
                            className="overflow-hidden"
                          >
                            <p className="mt-3 max-w-[68ch] text-sm leading-relaxed text-[#525C6A]">
                              {item.a}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </MotionScrollReveal>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="border-t border-[#E2E6ED] bg-white py-20">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-8">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0F1419]">
                Ready to enter your CareerVerse workspace?
              </h2>
              <p className="mt-2 text-sm text-[#525C6A]">
                Create an account in seconds or sign back in to continue where you left off.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-lg border border-[#CBD3DF] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F1419] transition-colors hover:border-[#0F1419] whitespace-nowrap"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="cv-btn-3d inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm whitespace-nowrap"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="border-t border-[#E2E6ED] bg-[#F8F9FB] py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-6 text-xs text-[#525C6A] sm:flex-row sm:items-center lg:px-8">
          <p>© {new Date().getFullYear()} CareerVerse AI. Private student career workspace.</p>
          <div className="flex items-center gap-6">
            <a href="#capabilities" className="hover:text-[#0F1419]">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-[#0F1419]">
              Workflow
            </a>
            <a href="#readiness" className="hover:text-[#0F1419]">
              Readiness Model
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#0F1419]"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
