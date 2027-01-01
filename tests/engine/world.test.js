import { describe, expect, test } from 'vitest';
import { Plane, RigidBody, Sphere, Vec3, World } from '../../src/engine/index.js';
import { expectVec } from './helpers.js';

const DT = 1 / 60;

function worldWithFloor() {
  const world = new World();
  world.addBody(new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)), mass: 0, restitution: 0 }));
  return world;
}

function addBall(world, options) {
  return world.addBody(new RigidBody({ shape: new Sphere(0.5), ...options }));
}

function run(world, seconds, onStep = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    world.step(DT);
    onStep();
  }
}

describe('falling', () => {
  test('after 1 second, a falling body moves at 9.81 m/s', () => {
    const world = new World();
    const ball = addBall(world, { mass: 3 });
    run(world, 1);
    expectVec(ball.linearVelocity, [0, -9.81, 0]);
    // The exact distance is 4.905 m. Small steps give a tiny, known error.
    expect(ball.position.y).toBeCloseTo(-4.905, 0);
  });

  test('static bodies do not fall', () => {
    const world = new World();
    const body = addBall(world, { mass: 0, position: new Vec3(0, 5, 0) });
    run(world, 1);
    expectVec(body.position, [0, 5, 0]);
  });

  test('forces last for one step', () => {
    const world = new World({ gravity: new Vec3() });
    const ball = addBall(world, { mass: 2 });
    ball.force.set(120, 0, 0);
    ball.torque.set(0, 12, 0);
    run(world, 1);
    expectVec(ball.linearVelocity, [1, 0, 0]);
    expectVec(ball.angularVelocity, [0, 1, 0]);
    expectVec(ball.force, [0, 0, 0]);
  });
});

describe('landing on the floor', () => {
  test('each bounce is lower than the one before', () => {
    const world = worldWithFloor();
    const ball = addBall(world, { position: new Vec3(0, 5, 0), restitution: 0.7 });
    const peaks = [];
    let rising = false;
    run(world, 5, () => {
      const nowRising = ball.linearVelocity.y > 0;
      if (rising && !nowRising) peaks.push(ball.position.y - 0.5);
      rising = nowRising;
    });
    expect(peaks.length).toBeGreaterThan(3);
    expect(peaks[0]).toBeGreaterThan(4.5 * 0.49 * 0.85); // height scales with restitution²
    expect(peaks[0]).toBeLessThan(4.5 * 0.49 * 1.15);
    for (let i = 1; i < peaks.length; i++) expect(peaks[i]).toBeLessThan(peaks[i - 1]);
  });

  test('a ball comes to rest without shaking or sinking', () => {
    const world = worldWithFloor();
    const ball = addBall(world, { position: new Vec3(0, 3, 0) });
    run(world, 8);
    const heights = [];
    run(world, 2, () => heights.push(ball.position.y));
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.001);
    expect(heights[0]).toBeGreaterThan(0.48);
    expect(heights[0]).toBeLessThanOrEqual(0.5);
  });

  test('balls that land in the same spot do not break the simulation', () => {
    const world = worldWithFloor();
    const balls = [3, 3.2, 3.9].map((y) => addBall(world, { position: new Vec3(0, y, 0) }));
    run(world, 5);
    for (const ball of balls) expect(ball.position.y).toBeGreaterThan(0.48);
  });

  test('a ball with no bounciness stops at once', () => {
    const world = worldWithFloor();
    const ball = addBall(world, { position: new Vec3(0, 2, 0), restitution: 0 });
    let highest = 0;
    run(world, 1);
    run(world, 1, () => (highest = Math.max(highest, ball.position.y)));
    expect(highest).toBeLessThanOrEqual(0.5);
  });
});

describe('bodies', () => {
  test('get a unique id, and can be removed', () => {
    const world = worldWithFloor();
    const a = addBall(world, { position: new Vec3(0, 0.4, 0) });
    const b = addBall(world, { position: new Vec3(5, 0.4, 0) });
    expect(new Set(world.bodies.map((body) => body.id)).size).toBe(3);

    world.step(DT);
    expect(world.contacts.length).toBe(2);
    world.removeBody(a);
    expect(world.bodies).not.toContain(a);
    expect(world.contacts.map((c) => c.bodyB)).toEqual([b]);
  });

  test('cannot be added twice', () => {
    const world = new World();
    const ball = addBall(world, {});
    expect(() => world.addBody(ball)).toThrow('already');
  });

  test('the same start always gives exactly the same result', () => {
    const result = () => {
      const world = worldWithFloor();
      const ball = addBall(world, { position: new Vec3(0.1, 4, 0.2), restitution: 0.8 });
      run(world, 3);
      return ball.position;
    };
    expect(result()).toEqual(result());
  });
});
