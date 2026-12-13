import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContinuationSummary,
  createDefaultJourneyMeta,
  evaluateQuickStartProgress,
  formatPlanBadge,
  getWorkspaceAccessSummary,
} from './onboarding-billing.ts';
import { createBlankPersonalWorkspace } from './productivity-engine.ts';

test('getWorkspaceAccessSummary confirms 100% Free Forever unlimited student access', () => {
  const access = getWorkspaceAccessSummary();
  assert.equal(access.label, 'Free Forever');
  assert.equal(access.priceDisplay, '$0');
  assert.equal(access.unlimited, true);
  assert.equal(access.maxUploadMb, 100);
  assert.equal(formatPlanBadge(), 'Free Forever');
});

test('evaluateQuickStartProgress tracks fresh user onboarding progress accurately', () => {
  const blank = createBlankPersonalWorkspace({
    displayName: 'New Student',
    targetRole: 'Backend Software Engineer',
    githubUsername: '',
    dailyFocusGoalMin: 90,
  });
  const freshMeta = createDefaultJourneyMeta(true);
  assert.equal(freshMeta.onboardingCompleted, false);

  const initial = evaluateQuickStartProgress(blank, freshMeta);
  assert.equal(initial.completedCount, 0);
  assert.equal(initial.percent, 0);
  assert.equal(initial.allComplete, false);

  const completedMeta = { ...freshMeta, onboardingCompleted: true };
  const updated = evaluateQuickStartProgress(
    {
      ...blank,
      dailyTasks: [
        {
          id: 't1',
          title: 'Solve 2 graph problems',
          priority: 'HIGH',
          category: 'Coding',
          completed: false,
          createdAt: new Date().toISOString(),
        },
      ],
    },
    completedMeta,
  );
  assert.equal(updated.completedCount, 2);
  assert.equal(updated.percent, 50);
});

test('buildContinuationSummary recommends resuming the returning user last module and highlights live workload', () => {
  const ws = createBlankPersonalWorkspace({
    displayName: 'Returning Dev',
    targetRole: 'Full-Stack Software Engineer',
    githubUsername: 'devhandle',
    dailyFocusGoalMin: 90,
  });
  ws.dailyTasks = [
    {
      id: 't1',
      title: 'Review SQL indexes',
      priority: 'HIGH',
      category: 'Study',
      completed: false,
      createdAt: new Date().toISOString(),
    },
  ];
  ws.applications = [
    {
      id: 'a1',
      company: 'Stripe',
      role: 'Software Engineer',
      location: 'Remote',
      compensation: '$145k',
      stage: 'INTERVIEW',
      notes: 'System design round',
      updatedAt: new Date().toISOString(),
    },
  ];

  const meta = {
    onboardingCompleted: true,
    guideDismissed: true,
    visitCount: 4,
    lastModule: 'coding' as const,
    lastActiveAt: new Date().toISOString(),
  };

  const summary = buildContinuationSummary(ws, meta);
  assert.equal(summary.resumeModule, 'coding');
  assert.equal(summary.resumeLabel, 'Resume Coding Mentor');
  assert.equal(summary.pendingTasksCount, 1);
  assert.equal(summary.activeAppsCount, 1);
  assert.equal(summary.nextInterviewCompany, 'Stripe');
  assert.match(summary.subline, /Stripe in Interview stage/);
});
