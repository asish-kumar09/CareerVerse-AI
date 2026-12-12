import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePointerTilt,
  computeStagePose,
  resolveCanvasPerformance,
} from './spatial-3d-math';

test('computeStagePose hits 50% full exploded separation and rejoins by 75%', () => {
  const hero = computeStagePose(0, { isMobile: false, reducedMotion: false });
  assert.equal(hero.stageName, 'hero');
  assert.equal(hero.explodeFactor, 0);
  assert.equal(hero.scale, 1.3);

  const exploded = computeStagePose(0.5, { isMobile: false, reducedMotion: false });
  assert.equal(exploded.stageName, 'exploded');
  assert.equal(exploded.explodeFactor, 1);

  const rejoined = computeStagePose(0.75, { isMobile: false, reducedMotion: false });
  assert.equal(rejoined.explodeFactor, 0);

  const specs = computeStagePose(1, { isMobile: false, reducedMotion: false });
  assert.equal(specs.stageName, 'specs');
  assert.equal(specs.offsetX, 0);
});

test('computeStagePose stops scroll rotation when reducedMotion is enabled', () => {
  const p1 = computeStagePose(0.25, { isMobile: false, reducedMotion: true });
  const p2 = computeStagePose(0.85, { isMobile: false, reducedMotion: true });
  assert.equal(p1.rotY, p2.rotY);
  assert.equal(p1.explodeFactor, 0);
});

test('resolveCanvasPerformance enforces dpr=1 and no shadows under 768px or on software WebGL', () => {
  const phone = resolveCanvasPerformance(390, 3, false);
  assert.deepEqual(phone, { dpr: 1, enableShadows: false, isMobile: true });

  const softwareDesktop = resolveCanvasPerformance(1440, 2, true);
  assert.deepEqual(softwareDesktop, { dpr: 1, enableShadows: false, isMobile: false });

  const gpuDesktop = resolveCanvasPerformance(1440, 2, false);
  assert.deepEqual(gpuDesktop, { dpr: 1.5, enableShadows: true, isMobile: false });
});

test('computePointerTilt clamps normalized pointer angles safely', () => {
  const corner = computePointerTilt(2, -2, 6);
  assert.deepEqual(corner, { tiltX: 6, tiltY: 6 });
});
