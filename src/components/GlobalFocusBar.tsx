import React, { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { formatTimerClock } from '../utils/productivity-engine.ts';

interface GlobalFocusBarProps {
  todayMinutes: number;
  dailyGoalMinutes: number;
  activeModuleLabel: string;
  onCompleteSession: (durationMinutes: number, label: string) => void;
}

const PRESETS = [15, 25, 50] as const;

export const GlobalFocusBar: React.FC<GlobalFocusBarProps> = ({
  todayMinutes,
  dailyGoalMinutes,
  activeModuleLabel,
  onCompleteSession,
}) => {
  const [presetMin, setPresetMin] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!completedRef.current) {
            completedRef.current = true;
            onCompleteSession(presetMin, `Deep Work · ${activeModuleLabel}`);
          }
          setRunning(false);
          return presetMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMin, activeModuleLabel, onCompleteSession]);

  const handleToggle = () => {
    completedRef.current = false;
    setRunning((prev) => !prev);
  };

  const handleReset = () => {
    setRunning(false);
    completedRef.current = false;
    setSecondsLeft(presetMin * 60);
  };

  const handleCyclePreset = () => {
    if (running) return;
    const nextIdx = (PRESETS.indexOf(presetMin as (typeof PRESETS)[number]) + 1) % PRESETS.length;
    const next = PRESETS[nextIdx];
    setPresetMin(next);
    setSecondsLeft(next * 60);
  };

  const handleLogElapsedNow = () => {
    const elapsedMin = Math.max(1, Math.round((presetMin * 60 - secondsLeft) / 60));
    onCompleteSession(elapsedMin, `Focus Sprint · ${activeModuleLabel}`);
    setRunning(false);
    setSecondsLeft(presetMin * 60);
  };

  const hasElapsed = secondsLeft < presetMin * 60;

  return (
    <div
      data-testid="global-focus-timer"
      className={`hidden items-center gap-2 rounded-lg border px-2.5 py-1 text-xs md:inline-flex whitespace-nowrap shrink-0 transition-colors ${
        running
          ? 'border-[#7CE3FF]/50 bg-[#7CE3FF]/10 text-[#F4F4F5]'
          : 'border-white/10 bg-[#12151C] text-[#C5C9D3]'
      }`}
    >
      <Timer className={`h-3.5 w-3.5 shrink-0 ${running ? 'text-[#7CE3FF]' : 'text-[#8B8F9A]'}`} />
      <button
        type="button"
        onClick={handleCyclePreset}
        disabled={running}
        title="Click to switch focus block duration (15m / 25m / 50m)"
        aria-label="Focus timer clock"
        className="font-mono text-xs font-semibold text-[#F4F4F5] tabular-nums disabled:cursor-default"
      >
        {formatTimerClock(secondsLeft)}
      </button>

      <button
        type="button"
        onClick={handleToggle}
        aria-label={running ? 'Pause focus timer' : 'Start focus timer'}
        className="rounded p-1 text-[#7CE3FF] hover:bg-white/10"
      >
        {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
      </button>

      {hasElapsed && (
        <>
          <button
            type="button"
            onClick={handleLogElapsedNow}
            aria-label="Log focus session now"
            title="Log elapsed focus time to daily goal"
            className="rounded p-1 text-emerald-300 hover:bg-emerald-500/15"
          >
            <Check className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset focus timer"
            className="rounded p-1 text-[#8B8F9A] hover:bg-white/10 hover:text-[#F4F4F5]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </>
      )}

      <span className="border-l border-white/10 pl-2 font-mono text-[11px] text-[#8B8F9A] tabular-nums">
        {todayMinutes}/{dailyGoalMinutes}m
      </span>
    </div>
  );
};
