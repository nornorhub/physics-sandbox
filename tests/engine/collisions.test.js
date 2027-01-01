import { describe, expect, test } from 'vitest';
import { Sphere, Vec3, World } from '../../src/engine/index.js';
import { expectVec } from './helpers.js';
import { addBall, DT, energy, run, worldWithFloor } from './scene.js';

const noGravity = () => new World({ gravity: new Vec3() });
const momentum = (bodies) =>
  bodies.reduce((sum, b) => sum.addScaled(b.linearVelocity, b.mass), new Vec3());

describe('balls hitting balls', () => {
  test('equal, fully bouncy balls swap speeds in a head-on hit', () => {
    const world = noGravity();
    const a = addBall(world, [-2, 0, 0], { restitution: 1 });
    const b = addBall(world, [2, 0, 0], { restitution: 1 });
    a.linearVelocity.set(3, 0, 0);
    b.linearVelocity.set(-2, 0, 0);
    run(world, 2);
    expectVec(a.linearVelocity, [-2, 0, 0], 6);
    expectVec(b.linearVelocity, [3, 0, 0], 6);
  });

  test('balls with no bounciness move on together', () => {
    const world = noGravity();
    const a = addBall(world, [-1, 0, 0], { restitution: 0, mass: 3 });
    const b = addBall(world, [1, 0, 0], { restitution: 0, mass: 1 });
    a.linearVelocity.set(4, 0, 0);
    run(world, 2);
    expectVec(a.linearVelocity, [3, 0, 0], 6);
    expectVec(b.linearVelocity, [3, 0, 0], 6);
  });

  test('a glancing hit keeps momentum and spin in balance, and makes no energy', () => {
    const world = noGravity();
    const a = addBall(world, [-2, 0.3, 0.1], { mass: 2, restitution: 1 });
    const b = addBall(world, [0, 0, 0], { mass: 5, restitution: 1 });
    a.linearVelocity.set(6, 0, 0);
    a.angularVelocity.set(1, 2, 3);
    const bodies = [a, b];
    const angularMomentum = () =>
      bodies.reduce((sum, body) => {
        const moving = new Vec3().crossVectors(body.position, body.linearVelocity);
        return sum
          .addScaled(moving, body.mass)
          .addScaled(body.angularVelocity, 1 / body.invInertiaLocal.x);
      }, new Vec3());

    const before = { momentum: momentum(bodies), spin: angularMomentum(), energy: energy(world) };
    run(world, 1);
    expect(b.linearVelocity.length()).toBeGreaterThan(1);
    expectVec(momentum(bodies), [before.momentum.x, before.momentum.y, before.momentum.z], 9);
    const after = angularMomentum();
    expectVec(after, [before.spin.x, before.spin.y, before.spin.z], 1);
    expect(energy(world)).toBeLessThanOrEqual(before.energy + 1e-9);
  });

  test('overlapping balls separate gently instead of shooting apart', () => {
    const world = noGravity();
    const a = addBall(world, [0, 0, 0]);
    const b = addBall(world, [0.2, 0, 0]);
    run(world, 3);
    expect(b.position.x - a.position.x).toBeGreaterThan(0.99);
    expect(a.linearVelocity.length()).toBeLessThan(0.01);
  });
});

describe('friction', () => {
  test('a sliding ball starts to roll, then slows to a stop', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 0.5, 0]);
    ball.linearVelocity.set(5, 0, 0);

    run(world, 1);
    // Sliding turns into rolling once 2/7 of the speed is gone. Rolling means speed = spin × radius.
    expect(ball.linearVelocity.x).toBeGreaterThan(2.5);
    expect(ball.linearVelocity.x).toBeLessThan((5 * 5) / 7 + 0.1);
    expect(-ball.angularVelocity.z * 0.5).toBeCloseTo(ball.linearVelocity.x, 2);

    run(world, 30);
    expect(ball.linearVelocity.length()).toBeLessThan(0.001);
    expect(ball.angularVelocity.length()).toBeLessThan(0.001);
  });

  test('without friction, a sliding ball never starts to spin', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 0.5, 0], { friction: 0 });
    ball.linearVelocity.set(5, 0, 0);
    run(world, 0.5);
    expect(ball.linearVelocity.x).toBeCloseTo(5, 6);
  });
});

test('a small ball rolls off a much larger one', () => {
  const world = new World();
  addBall(world, [0, 0, 0], { shape: new Sphere(5), mass: 0 });
  const ball = addBall(world, [1.8, 4.9, 0], { shape: new Sphere(0.2) });
  run(world, 5);
  expect(ball.position.y).toBeLessThan(0);
});

describe('energy and stability', () => {
  test('a fully bouncy ball does not bounce higher and higher', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 3, 0], { restitution: 1 });
    let highest = 0;
    run(world, 5);
    run(world, 55, () => (highest = Math.max(highest, ball.position.y)));
    expect(highest).toBeLessThan(3.001);
    expect(highest).toBeGreaterThan(2.9);
  });

  test('a pile of 50 balls settles without exploding', () => {
    const world = worldWithFloor();
    const balls = [];
    for (let i = 0; i < 50; i++) {
      const spot = [(i % 3) * 0.7 + i * 0.001, 1 + i * 0.5, ((i * 7) % 3) * 0.7];
      balls.push(addBall(world, spot, { restitution: 0.4 }));
    }
    const start = energy(world);
    let highestEnergy = 0;
    run(world, 30, () => (highestEnergy = Math.max(highestEnergy, energy(world))));

    expect(highestEnergy).toBeLessThanOrEqual(start * 1.001);
    for (const ball of balls) {
      expect(ball.linearVelocity.length()).toBeLessThan(0.05);
      expect(ball.position.y).toBeGreaterThan(0.48);
    }
  });

  test('speed is limited', () => {
    const world = new World();
    const ball = addBall(world, [0, 0, 0]);
    ball.linearVelocity.set(1000, 0, 0);
    ball.angularVelocity.set(0, 1000, 0);
    world.step(DT);
    expect(ball.linearVelocity.length()).toBeCloseTo(50);
    expect(ball.angularVelocity.length()).toBeCloseTo(50);
  });
});
