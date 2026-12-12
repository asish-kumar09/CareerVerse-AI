import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApplicationsCsv,
  computeDailyTaskStats,
  computePipelineMetrics,
  computeTodayFocusMinutes,
  createBlankPersonalWorkspace,
  createDailyTask,
  formatTimerClock,
} from './productivity-engine.ts';
import type { FocusSession, JobApplication } from '../types/careerverse.ts';

test('createDailyTask validates non-empty title and computeDailyTaskStats tracks completion', () => {
  assert.throws(() => createDailyTask({ title: '   ' }), /Task title is required/);

  const t1 = createDailyTask({ title: 'Review Graph BFS/DFS', priority: 'HIGH', category: 'Coding' });
  const t2 = { ...createDailyTask({ title: 'Update resume', priority: 'MEDIUM' }), completed: true };

  const stats = computeDailyTaskStats([t1, t2]);
  assert.equal(stats.total, 2);
  assert.equal(stats.completed, 1);
  assert.equal(stats.remaining, 1);
  assert.equal(stats.highPriorityOpen, 1);
  assert.equal(stats.completionPct, 50);
});

test('computePipelineMetrics and buildApplicationsCsv accurately summarize job applications', () => {
  const apps: JobApplication[] = [
    {
      id: 'a1',
      company: 'Stripe',
      role: 'Backend Engineer',
      location: 'Remote',
      compensation: '$145k',
      stage: 'INTERVIEW',
      notes: 'Focus on ledger, retries',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'a2',
      company: 'Datadog',
      role: 'SWE',
      location: 'NYC',
      compensation: '$138k',
      stage: 'APPLIED',
      notes: 'Alumni referral',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'a3',
      company: 'Linear',
      role: 'Product Engineer',
      location: 'Remote',
      compensation: '$140k',
      stage: 'SAVED',
      notes: 'Tailor CV first',
      updatedAt: new Date().toISOString(),
    },
  ];

  const metrics = computePipelineMetrics(apps);
  assert.equal(metrics.total, 3);
  assert.equal(metrics.active, 3);
  assert.equal(metrics.interviews, 1);
  assert.equal(metrics.responseRatePct, 50); // 1 interview out of 2 submitted

  const csv = buildApplicationsCsv(apps);
  assert.match(csv, /^Company,Role,Stage,Location,Compensation/);
  assert.match(csv, /"Focus on ledger, retries"/);
});

test('computeTodayFocusMinutes filters to today and formatTimerClock zero-pads accurately', () => {
  const ref = new Date('2026-12-12T15:00:00Z');
  const sessions: FocusSession[] = [
    {
      id: 'f1',
      label: 'DP Practice',
      durationMinutes: 25,
      module: 'coding',
      completedAt: '2026-12-12T10:30:00Z',
    },
    {
      id: 'f2',
      label: 'Yesterday Study',
      durationMinutes: 50,
      module: 'study',
      completedAt: '2026-12-11T10:30:00Z',
    },
  ];

  assert.equal(computeTodayFocusMinutes(sessions, ref), 25);
  assert.equal(formatTimerClock(1500), '25:00');
  assert.equal(formatTimerClock(65), '01:05');
  assert.equal(formatTimerClock(-5), '00:00');
});

test('createBlankPersonalWorkspace initializes a clean personal workspace without demo clutter', () => {
  const ws = createBlankPersonalWorkspace({
    displayName: 'Asish Kumar',
    targetRole: 'Full-Stack Engineer',
    githubUsername: 'asish-dev',
    dailyFocusGoalMin: 120,
  });

  assert.equal(ws.profile.displayName, 'Asish Kumar');
  assert.equal(ws.profile.targetRole, 'Full-Stack Engineer');
  assert.equal(ws.profile.githubUsername, 'asish-dev');
  assert.equal(ws.profile.dailyFocusGoalMin, 120);
  assert.equal(ws.applications?.length, 0);
  assert.equal(ws.dailyTasks?.length, 0);
  assert.equal(ws.resumes.length, 0);
  assert.ok(ws.skills.length >= 3);
});
