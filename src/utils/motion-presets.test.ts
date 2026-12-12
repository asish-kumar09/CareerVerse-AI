import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getModuleMotionPreset,
  isInteractiveControlMeta,
} from './motion-presets.ts';
import type { ModuleId } from '../types/careerverse.ts';

test('isInteractiveControlMeta detects buttons, links, tabs, and click ancestors', () => {
  assert.equal(isInteractiveControlMeta({ tagName: 'button' }), true);
  assert.equal(isInteractiveControlMeta({ tagName: 'A' }), true);
  assert.equal(isInteractiveControlMeta({ tagName: 'div', role: 'tab' }), true);
  assert.equal(
    isInteractiveControlMeta({ tagName: 'span', hasClickAncestor: true }),
    true,
  );
  assert.equal(
    isInteractiveControlMeta({ tagName: 'div', hasClickAncestor: false }),
    false,
  );
});

test('getModuleMotionPreset returns distinct entrance definitions for all 13 modules', () => {
  const modules: ModuleId[] = [
    'overview',
    'applications',
    'spatial',
    'agents',
    'study',
    'coding',
    'resume',
    'career',
    'interview',
    'placement',
    'project',
    'startup',
    'mentor',
  ];

  const labels = new Set<string>();
  for (const mod of modules) {
    const preset = getModuleMotionPreset(mod);
    assert.equal(preset.id, mod);
    assert.equal(preset.animate.opacity, 1);
    labels.add(preset.label);
  }
  assert.equal(labels.size, modules.length);
});
