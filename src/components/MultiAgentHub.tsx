import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2, Send } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  MotionStaggerGroup,
  MotionStaggerItem,
  STUDIO_EASE,
} from './MotionPrimitives.tsx';
import type {
  AgentChatMessage,
  AgentIntent,
  KnowledgeDelta,
  PlacementReport,
  WorkspaceState,
} from '../types/careerverse.ts';

interface MultiAgentHubProps {
  workspace: WorkspaceState;
  placementReport: PlacementReport;
  onAppendMessage: (msg: AgentChatMessage) => void;
  onApplyDeltas: (deltas: KnowledgeDelta[]) => void;
  onConsumeQuota: (key: 'aiQueriesUsed') => void;
}

const AGENT_OPTIONS: { id: AgentIntent | 'auto'; label: string }[] = [
  { id: 'auto', label: 'Auto-Route' },
  { id: 'study', label: 'StudyAgent' },
  { id: 'coding', label: 'CodingAgent' },
  { id: 'resume', label: 'ResumeAgent' },
  { id: 'career', label: 'CareerAgent' },
  { id: 'interview', label: 'InterviewAgent' },
  { id: 'placement', label: 'PlacementAgent' },
  { id: 'project', label: 'ProjectAgent' },
  { id: 'startup', label: 'StartupAgent' },
  { id: 'analytics', label: 'AnalyticsAgent' },
];

const QUICK_PROMPTS = [
  'Why is my Placement Score currently capped and what should I do this week?',
  'Explain Banker’s Algorithm from my OS notes with a quick worked example.',
  'How do I close my Dynamic Programming mastery gap in 14 days?',
  'Audit my PayFlow Ledger project for FAANG backend resume impact.',
];

export const MultiAgentHub: React.FC<MultiAgentHubProps> = ({
  workspace,
  placementReport,
  onAppendMessage,
  onApplyDeltas,
  onConsumeQuota,
}) => {
  const reducedMotion = useReducedMotion();
  const [selectedAgent, setSelectedAgent] = useState<AgentIntent | 'auto'>('auto');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    setError(null);
    const userMsg: AgentChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };
    onAppendMessage(userMsg);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await authFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: content,
          forcedIntent: selectedAgent === 'auto' ? undefined : selectedAgent,
          targetRole: workspace.profile.targetRole,
          skills: workspace.skills,
          placementSummary: `Overall ${placementReport.overallPlacementScore}/100 (R:${placementReport.breakdown.resumeScore}, S:${placementReport.breakdown.skillScore}, I:${placementReport.breakdown.interviewScore}, C:${placementReport.breakdown.codingScore}, P:${placementReport.breakdown.projectScore})`,
          recentHistory: workspace.agentMessages.slice(-4).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          documents: workspace.documents.map((d) => ({
            title: d.title,
            content: d.content,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Agent request failed.');
      }

      const assistantMsg: AgentChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        intent: data.intent,
        activeAgent: data.activeAgent,
        modelTier: data.modelTier,
        citations: data.citations || [],
        knowledgeDeltas: data.knowledgeDeltas || [],
        timestamp: new Date().toISOString(),
      };
      onAppendMessage(assistantMsg);
      onConsumeQuota('aiQueriesUsed');
      if (data.knowledgeDeltas?.length) {
        onApplyDeltas(data.knowledgeDeltas);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI orchestrator.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionStaggerGroup className="space-y-6">
      <MotionStaggerItem className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F1419]">
            Multi-Agent Orchestrator
          </h1>
          <p className="mt-1 text-sm text-[#334155]">
            Routes every query across 10 specialized agents hydrated with your Personal Knowledge Graph and uploaded study notes.
          </p>
        </div>
        <p className="font-mono text-xs text-[#525C6A] tabular-nums">
          Context hydrated: {workspace.skills.length} skills · {workspace.documents.length} docs
        </p>
      </MotionStaggerItem>

      {/* Agent Selector Segmented Bar */}
      <MotionStaggerItem className="flex flex-wrap items-center gap-1.5 cv-surface-3d rounded-xl p-2">
        {AGENT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setSelectedAgent(opt.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedAgent === opt.id
                ? 'cv-btn-3d '
                : 'text-[#334155] hover:bg-white/8 hover:text-[#0F1419]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </MotionStaggerItem>

      {/* Conversation Transcript */}
      <MotionStaggerItem className="flex h-[540px] flex-col cv-surface-3d rounded-xl">
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {workspace.agentMessages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: STUDIO_EASE }}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="mb-1 flex items-center gap-2 text-xs text-[#525C6A]">
                <span className="font-medium text-[#334155]">
                  {msg.role === 'user' ? workspace.profile.displayName : msg.activeAgent || 'CareerVerse Agent'}
                </span>
                {msg.modelTier && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{msg.modelTier}</span>
                  </>
                )}
              </div>
              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'cv-btn-3d '
                    : 'border border-[#E2E6ED] bg-[#F8F9FB] text-[#0F1419]'
                }`}
              >
                {msg.content}
              </div>
              {msg.role === 'assistant' && msg.activeAgent && (
                <p className="mt-1 font-mono text-[11px] text-[#525C6A]">
                  Trace: IntentRouter ({msg.intent || 'general'}) → MemoryAgent (PKG) → {msg.activeAgent} → KnowledgeDelta
                </p>
              )}
              {msg.citations && msg.citations.length > 0 && (
                <p className="mt-1.5 font-mono text-xs text-[#525C6A]">
                  Citations: {msg.citations.join(' · ')}
                </p>
              )}
              {msg.knowledgeDeltas && msg.knowledgeDeltas.length > 0 && (
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  PKG Updated:{' '}
                  {msg.knowledgeDeltas
                    .map((d) => `${d.skill} (${d.delta >= 0 ? `+${d.delta}` : d.delta}%)`)
                    .join(' · ')}
                </p>
              )}
            </motion.div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-[#525C6A]">
              <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
              <span>Routing intent and hydrating Personal Knowledge Graph...</span>
            </div>
          )}
        </div>

        {/* Suggested Prompts */}
        <div className="border-t border-[#E2E6ED] bg-[#F8F9FB] px-4 py-2.5">
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={loading}
                className="rounded-lg border border-[#E2E6ED] bg-white px-2.5 py-1 text-xs text-[#334155] transition-colors hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="border-t border-[#E2E6ED] p-4"
        >
          {error && (
            <p className="mb-2 text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <input
              type="text"
              aria-label="Ask CareerVerse AI agents"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask StudyAgent, CodingAgent, ResumeAgent, or let Auto-Route decide..."
              className="flex-1 rounded-lg border border-[#E2E6ED] bg-white px-3.5 py-2.5 text-sm text-[#0F1419] placeholder:text-[#525C6A] focus:border-[#1D4ED8] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-2 rounded-lg cv-btn-3d px-4 py-2.5 text-sm font-medium  transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </button>
          </div>
        </form>
      </MotionStaggerItem>
    </MotionStaggerGroup>
  );
};
