import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOrbKinematics,
  generatePinkOrbParticles,
  getPinkParticleColor,
  projectOrbParticle,
} from './pink-orb-math.ts';

describe('pink-orb-math (Motion.dev compact pink 3D particle sphere)', () => {
  it('generates deterministic shell, core, and outer halo particles on unit sphere', () => {
    const particlesA = generatePinkOrbParticles({
      shellCount: 120,
      coreCount: 24,
      haloCount: 18,
      seed: 42,
    });
    const particlesB = generatePinkOrbParticles({
      shellCount: 120,
      coreCount: 24,
      haloCount: 18,
      seed: 42,
    });

    assert.equal(particlesA.length, 162);
    assert.deepEqual(particlesA, particlesB);

    const layers = new Set(particlesA.map((p) => p.layer));
    assert.equal(layers.has('shell'), true);
    assert.equal(layers.has('core'), true);
    assert.equal(layers.has('halo'), true);

    for (const p of particlesA) {
      const mag = Math.hypot(p.x, p.y, p.z);
      assert.ok(Math.abs(mag - 1) < 1e-4, `Expected unit vector, got magnitude ${mag}`);
    }
  });

  it('lights the upper-left front crescent brighter than the lower-right back hemisphere', () => {
    const brightPoint = projectOrbParticle({
      particle: {
        x: -0.66,
        y: -0.58,
        z: 0.48,
        layer: 'shell',
        baseSize: 1,
        phase: 0,
        radialFactor: 1,
      },
      rotY: 0,
      rotX: 0,
      centerX: 42,
      centerY: 42,
      radius: 21,
    });

    const shadowPoint = projectOrbParticle({
      particle: {
        x: 0.66,
        y: 0.58,
        z: -0.48,
        layer: 'shell',
        baseSize: 1,
        phase: 0,
        radialFactor: 1,
      },
      rotY: 0,
      rotX: 0,
      centerX: 42,
      centerY: 42,
      radius: 21,
    });

    assert.ok(brightPoint.luminance > shadowPoint.luminance + 0.4);
    assert.ok(brightPoint.alpha > shadowPoint.alpha);
    assert.ok(brightPoint.size > shadowPoint.size);
  });

  it('expands shell and halo particles outward during click pulse burst', () => {
    const particle = {
      x: 1,
      y: 0,
      z: 0,
      layer: 'shell' as const,
      baseSize: 1,
      phase: 0,
      radialFactor: 1,
    };

    const resting = projectOrbParticle({
      particle,
      rotY: 0,
      rotX: 0,
      centerX: 42,
      centerY: 42,
      radius: 21,
      pulseExpand: 0,
    });
    const pulsed = projectOrbParticle({
      particle,
      rotY: 0,
      rotX: 0,
      centerX: 42,
      centerY: 42,
      radius: 21,
      pulseExpand: 0.85,
    });

    assert.ok(pulsed.px > resting.px + 4);
    assert.ok(pulsed.luminance >= resting.luminance);
  });

  it('maps luminance to luminous pink rgba strings', () => {
    assert.match(getPinkParticleColor(0.92, 0.95), /^rgba\(255, 232, 245,/);
    assert.match(getPinkParticleColor(0.65, 0.8), /^rgba\(255, 140, 206,/);
    assert.match(getPinkParticleColor(0.35, 0.6), /^rgba\(244, 72, 160,/);
    assert.match(getPinkParticleColor(0.1, 0.3), /^rgba\(176, 30, 102,/);
  });

  it('clamps compact orb coordinates safely inside viewport edges', () => {
    const mid = computeOrbKinematics({
      pointerX: 500,
      pointerY: 400,
      prevX: 470,
      prevY: 390,
      viewportWidth: 1440,
      viewportHeight: 900,
      orbBoxSize: 84,
    });
    assert.equal(mid.isMoving, true);
    assert.ok(mid.spinBoost > 0);
    assert.ok(mid.targetX > 500 && mid.targetX < 1440);

    const corner = computeOrbKinematics({
      pointerX: 1432,
      pointerY: 892,
      prevX: 1400,
      prevY: 880,
      viewportWidth: 1440,
      viewportHeight: 900,
      orbBoxSize: 84,
    });
    assert.ok(corner.targetX <= 1440 - 84 - 8);
    assert.ok(corner.targetY <= 900 - 84 - 8);
    assert.ok(corner.targetX >= 8 && corner.targetY >= 8);
  });
});
