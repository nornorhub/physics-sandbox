import { describe, expect, test } from 'vitest';
import { FIXED_DT, Loop } from '../../src/app/loop.js';
import { RigidBody, Sphere, Vec3, World } from '../../src/engine/index.js';

function createLoop() {
  const log = { steps: 0, alpha: null };
  const loop = new Loop({
    step: (dt) => {
      expect(dt).toBe(FIXED_DT);
      log.steps++;
    },
    render: (alpha) => (log.alpha = alpha),
  });
  return { loop, log };
}

describe('Loop', () => {
  test.each([30, 60, 90, 144])('runs 60 steps per second on a %i Hz screen', (hz) => {
    const { loop, log } = createLoop();
    for (let i = 0; i < hz * 10; i++) loop.advance(1 / hz);
    expect(Math.abs(log.steps - 600)).toBeLessThanOrEqual(1);
  });

  test('a falling body ends up in the same place at any frame rate', () => {
    const fall = (hz) => {
      const world = new World();
      const body = world.addBody(new RigidBody({ shape: new Sphere(1), position: new Vec3(0, 9) }));
      let steps = 0;
      const loop = new Loop({
        step: (dt) => {
          if (steps++ < 50) world.step(dt);
        },
        render: () => {},
      });
      for (let i = 0; i < hz * 2; i++) loop.advance(1 / hz);
      return body.position.y;
    };
    expect(fall(30)).toBe(fall(60));
    expect(fall(144)).toBe(fall(60));
  });

  test('alpha says how far we are between two steps', () => {
    const { loop, log } = createLoop();
    loop.advance(FIXED_DT * 1.25);
    expect(log.steps).toBe(1);
    expect(log.alpha).toBeCloseTo(0.25);
  });

  test('a very slow frame runs a limited number of steps and forgets the rest', () => {
    const { loop, log } = createLoop();
    loop.advance(0.25);
    expect(log.steps).toBe(4);
    expect(log.alpha).toBeLessThan(1);
    loop.advance(0);
    expect(log.steps).toBe(4);
  });

  test('while paused, time only moves with stepOnce', () => {
    const { loop, log } = createLoop();
    loop.advance(FIXED_DT / 2);
    loop.paused = true;
    loop.advance(1);
    expect(log.steps).toBe(0);
    expect(log.alpha).toBeCloseTo(1); // pausing shows the latest step
    loop.stepOnce();
    loop.advance(1);
    expect(log.steps).toBe(1);
    expect(log.alpha).toBeCloseTo(1); // shows the result of that step
  });

  test('timeScale slows time down', () => {
    const { loop, log } = createLoop();
    loop.timeScale = 0.5;
    for (let i = 0; i < 600; i++) loop.advance(1 / 60);
    expect(Math.abs(log.steps - 300)).toBeLessThanOrEqual(1);
  });
});
