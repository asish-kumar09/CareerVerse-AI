import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Layers } from 'lucide-react';
import type { ModuleId, PlacementReport, WorkspaceState } from '../types/careerverse.ts';

gsap.registerPlugin(ScrollTrigger);

const LazyInteractive3DCore = lazy(() => import('./Interactive3DCore.tsx'));

interface SpatialShowcaseViewProps {
  workspace: WorkspaceState;
  placementReport: PlacementReport;
  onNavigate: (mod: ModuleId) => void;
}

export const SpatialShowcaseView: React.FC<SpatialShowcaseViewProps> = ({
  workspace,
  placementReport,
  onNavigate,
}) => {
  const storyContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef(0);
  const [activeBeat, setActiveBeat] = useState<'hero' | 'signal' | 'exploded' | 'comfort' | 'specs'>('hero');
  const [explodeFactor, setExplodeFactor] = useState<number | null>(null);

  useEffect(() => {
    const container = storyContainerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      scrollProgressRef.current = 0;
      return;
    }

    const trigger = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1,
      onUpdate: (self) => {
        const p = self.progress;
        scrollProgressRef.current = p;
        if (p < 0.2) {
          setActiveBeat('hero');
          setExplodeFactor(null);
        } else if (p < 0.42) {
          setActiveBeat('signal');
          setExplodeFactor(null);
        } else if (p < 0.65) {
          setActiveBeat('exploded');
          setExplodeFactor(null);
        } else if (p < 0.85) {
          setActiveBeat('comfort');
          setExplodeFactor(null);
        } else {
          setActiveBeat('specs');
          setExplodeFactor(null);
        }
      },
    });

    return () => {
      trigger.kill();
    };
  }, []);

  const jumpToStage = (id: string, beat: typeof activeBeat, progress: number) => {
    scrollProgressRef.current = progress;
    setActiveBeat(beat);
    setExplodeFactor(beat === 'exploded' ? 1 : 0);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div ref={storyContainerRef} className="relative">
        {/* Sticky 3D Stage: On phones sits above text; on desktop sits pinned behind non-overlapping copy columns */}
      <div className="sticky top-16 z-10 mb-8 h-[320px] w-full sm:h-[420px] lg:h-[calc(100vh-6rem)]">
        <Suspense
          fallback={
            <div className="cv-canvas-shell flex h-full w-full items-center justify-center rounded-2xl">
              <span className="font-mono text-xs text-[#8B8F9A]">
                Initializing 3D Studio Viewport…
              </span>
            </div>
          }
        >
          <LazyInteractive3DCore
            skills={workspace.skills}
            placementScore={placementReport.overallPlacementScore}
            scrollProgressRef={scrollProgressRef}
            explodeOverride={explodeFactor}
            mode="showcase"
            showControls={false}
            className="h-full w-full"
          />
        </Suspense>
      </div>

      {/* Scroll Story Beats — pointer-events-none wrapper so canvas stays draggable; pointer-events-auto on cards */}
      <div className="pointer-events-none relative z-20 space-y-24 pb-28 lg:-mt-[calc(100vh-8rem)] lg:space-y-44">
        {/* 0%: Hero */}
        <section
          id="stage-hero"
          className="flex min-h-[55vh] items-center lg:min-h-[82vh]"
        >
          <div className="cv-surface-3d pointer-events-auto max-w-md rounded-2xl p-7 sm:p-8">
            <p className="font-mono text-xs text-[#7CE3FF]">
              01 · CareerVerse Spatial Architecture
            </p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#F4F4F5] sm:text-5xl">
              Your career graph, rendered in real time.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#8B8F9A]">
              Every study flashcard, code audit, resume bullet, and voice interview
              updates one unified interactive skill model.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="cv-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-3 text-sm whitespace-nowrap"
              >
                Open Live Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToStage('stage-exploded', 'exploded', 0.5)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-[#12151C]/90 px-4 py-3 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#7CE3FF]/45 whitespace-nowrap"
              >
                <Layers className="h-4 w-4 text-[#7CE3FF]" />
                Explode Architecture
              </button>
            </div>
          </div>
        </section>

        {/* 25%: Side Profile — Signal & Precision */}
        <section
          id="stage-signal"
          className="flex min-h-[55vh] items-center lg:min-h-[80vh] lg:justify-end"
        >
          <div className="cv-surface-3d pointer-events-auto max-w-md rounded-2xl p-7 sm:p-8">
            <p className="font-mono text-xs text-[#7CE3FF]">
              02 · Verifiable Readiness
            </p>
            <h2 className="mt-3 text-2xl font-bold text-[#F4F4F5] sm:text-3xl">
              Zero noise. Pure verifiable readiness.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#8B8F9A]">
              RAG study citations, deterministic heuristic placement scoring, and
              GitHub commit verification eliminate guesswork. Currently tracking{' '}
              <span className="font-mono text-[#F4F4F5] tabular-nums">
                {workspace.skills.length}
              </span>{' '}
              live skill nodes at{' '}
              <span className="font-mono text-[#7CE3FF] tabular-nums">
                {placementReport.overallPlacementScore}/100
              </span>{' '}
              overall readiness.
            </p>
          </div>
        </section>

        {/* 50%: Exploded View — Parts Separated with Aligned Labels */}
        <section
          id="stage-exploded"
          className="flex min-h-[60vh] items-center lg:min-h-[85vh]"
        >
          <div className="cv-surface-3d pointer-events-auto max-w-md rounded-2xl p-7 sm:p-8">
            <p className="font-mono text-xs text-[#7CE3FF]">
              03 · Architecture Breakdown
            </p>
            <h2 className="mt-3 text-2xl font-bold text-[#F4F4F5] sm:text-3xl">
              Three precision layers working as one.
            </h2>
            <div className="mt-5 divide-y divide-white/8 text-sm">
              <div className="py-3 first:pt-0">
                <p className="font-mono text-xs font-semibold text-[#7CE3FF]">
                  Layer A · Knowledge Core (PKG)
                </p>
                <p className="mt-1 text-xs text-[#8B8F9A]">
                  PostgreSQL-persisted mastery graph synced across every workspace action.
                </p>
              </div>
              <div className="py-3">
                <p className="font-mono text-xs font-semibold text-[#7CE3FF]">
                  Layer B · Skill Gimbal (SM-2 &amp; Audits)
                </p>
                <p className="mt-1 text-xs text-[#8B8F9A]">
                  Spaced-repetition flashcards, OWASP code reviews, and Google XYZ resume rewrites.
                </p>
              </div>
              <div className="py-3 last:pb-0">
                <p className="font-mono text-xs font-semibold text-[#7CE3FF]">
                  Layer C · Agent Array (10 Specialists)
                </p>
                <p className="mt-1 text-xs text-[#8B8F9A]">
                  IntentRouter dispatches Study, Coding, Interview, Project, Startup, and Analytics agents.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 75%: Rejoined — Ergonomic Focus & Comfort */}
        <section
          id="stage-comfort"
          className="flex min-h-[55vh] items-center lg:min-h-[80vh] lg:justify-end"
        >
          <div className="cv-surface-3d pointer-events-auto max-w-md rounded-2xl p-7 sm:p-8">
            <p className="font-mono text-xs text-[#7CE3FF]">
              04 · Studio-Quiet Daily Flow
            </p>
            <h2 className="mt-3 text-2xl font-bold text-[#F4F4F5] sm:text-3xl">
              Built for deep focus, not notification fatigue.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#8B8F9A]">
              Calm graphite surfaces, tactile keyboard navigation via Quick Jump,
              and time-boxed Pomodoro study sprints keep you in flow across your{' '}
              <span className="font-mono text-[#F4F4F5] tabular-nums">
                {workspace.profile.streakDays}-day
              </span>{' '}
              streak.
            </p>
          </div>
        </section>

        {/* 100%: Two-Column Specs + Closing CTA */}
        <section id="stage-specs" className="pt-8">
          <div className="cv-surface-3d pointer-events-auto rounded-2xl p-7 sm:p-10">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-xs text-[#7CE3FF]">
                  05 · Technical Specifications
                </p>
                <h2 className="mt-2 text-2xl font-bold text-[#F4F4F5] sm:text-3xl">
                  Engineered for real placement outcomes.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('agents')}
                className="cv-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-3 text-sm whitespace-nowrap shrink-0"
              >
                Start Multi-Agent Session
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-4 sm:grid-cols-2">
              {[
                ['Orchestration Engine', '10 Specialized AI Agents · IntentRouter + PKG Memory'],
                ['Persistence Layer', 'Cloud SQL PostgreSQL (13 relational tables) + GDPR JSON'],
                ['Placement Heuristic', 'Deterministic weighted model + EWMA interview trajectory'],
                ['3D Rendering Pipeline', 'Procedural Three.js PBR · RoomEnvironment IBL · DPR [1, 1.5]'],
                ['Accessibility & Motion', 'Reduced-motion still mode · WebGL SVG schematic fallback'],
                ['Active Target Track', `${workspace.profile.targetRole} · ${workspace.milestones.length} Roadmap Milestones`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col gap-1 border-b border-white/8 py-3"
                >
                  <span className="font-mono text-xs text-[#8B8F9A]">{label}</span>
                  <span className="text-sm font-medium text-[#F4F4F5]">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Top-layer sticky bottom stage jump dock (always clickable above story beats) */}
      <div className="pointer-events-none sticky bottom-4 z-30 flex justify-center">
        <div className="cv-dock-3d pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-xl px-2 py-1.5">
          {(
            [
              ['stage-hero', 'hero', 0, '01 Hero'],
              ['stage-signal', 'signal', 0.25, '02 Signal'],
              ['stage-exploded', 'exploded', 0.5, '03 Exploded'],
              ['stage-comfort', 'comfort', 0.75, '04 Flow'],
              ['stage-specs', 'specs', 1, '05 Specs'],
            ] as const
          ).map(([domId, beat, prog, label]) => (
            <button
              key={beat}
              type="button"
              onClick={() => jumpToStage(domId, beat, prog)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeBeat === beat
                  ? 'bg-[#7CE3FF] text-[#0B0C10]'
                  : 'text-[#8B8F9A] hover:bg-white/5 hover:text-[#F4F4F5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
