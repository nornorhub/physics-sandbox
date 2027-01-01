import { describe, expect, test } from 'vitest';
import { Vec3 } from '../../src/engine/index.js';
import { addBall, addBox, DT, run, worldWithFloor } from './scene.js';

const tower = (world, x, height) =>
  Array.from({ length: height }, (_, i) => addBox(world, [x, 0.5 + i, 0]));
const asleep = (bodies) => bodies.every((body) => body.sleeping);

describe('sleeping', () => {
  test('resting bodies fall asleep and stop completely', () => {
    const world = worldWithFloor();
    const boxes = tower(world, 0, 5);
    run(world, 0.4);
    expect(asleep(boxes)).toBe(false);
    run(world, 3);
    expect(asleep(boxes)).toBe(true);
    const heights = boxes.map((box) => box.position.y);
    run(world, 10);
    expect(boxes.map((box) => box.position.y)).toEqual(heights);
  });

  test('touching one box wakes the whole tower, but not its neighbour', () => {
    const world = worldWithFloor();
    const [left, right] = [tower(world, 0, 4), tower(world, 5, 4)];
    run(world, 4);
    const ball = addBall(world, [-3, 3.5, 0]);
    ball.linearVelocity.set(10, 0, 0);
    let wokeTogether = false;
    for (let i = 0; i < 30 && !wokeTogether; i++) {
      world.step(DT);
      const awake = left.filter((box) => !box.sleeping).length;
      expect([0, 4]).toContain(awake);
      wokeTogether = awake === 4;
    }
    expect(wokeTogether).toBe(true);
    expect(asleep(right)).toBe(true);
  });

  test('waking up causes no visible jolt', () => {
    const world = worldWithFloor();
    const boxes = tower(world, 0, 5);
    run(world, 4);
    boxes[2].wake();
    let fastest = 0;
    run(world, 0.3, () => {
      for (const box of boxes) fastest = Math.max(fastest, box.linearVelocity.length());
    });
    expect(boxes[0].sleeping).toBe(false);
    expect(fastest).toBeLessThan(0.06); // still slow enough to count as resting
  });

  test('a body falls when what it slept on is removed', () => {
    const world = worldWithFloor();
    const boxes = tower(world, 0, 3);
    run(world, 4);
    world.removeBody(boxes[0]);
    run(world, 3);
    expect(boxes[1].position.y).toBeCloseTo(0.5, 1);
    expect(boxes[2].position.y).toBeCloseTo(1.5, 1);
  });

  test('a body falls when what it slept on is moved away by hand', () => {
    const world = worldWithFloor();
    const boxes = tower(world, 0, 2);
    run(world, 4);
    boxes[0].position.x = 5;
    boxes[0].updateDerived();
    boxes[0].wake();
    run(world, 3);
    expect(boxes[1].position.y).toBeCloseTo(0.5, 1);
  });

  test('a held body never sleeps, and grabbing or pushing wakes it', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 0.5, 0]);
    run(world, 2);
    expect(ball.sleeping).toBe(true);
    const grab = world.grab(ball, ball.position);
    run(world, 3);
    expect(ball.sleeping).toBe(false);
    grab.target.y = 3;
    run(world, 1);
    expect(ball.position.y).toBeCloseTo(3, 1);
    world.release();
    run(world, 5);
    expect(ball.sleeping).toBe(true);
    ball.applyImpulse(new Vec3(2, 0, 0), ball.position);
    world.step(DT);
    expect(ball.linearVelocity.x).toBeGreaterThan(1);
  });

  test('a ball at the top of its flight does not fall asleep', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 0.5, 0]);
    ball.linearVelocity.set(0, 8, 0);
    run(world, 5, () => {
      if (ball.position.y > 0.6) expect(ball.sleeping).toBe(false);
    });
  });

  test('sleeping contacts stay listed, for the debug view', () => {
    const world = worldWithFloor();
    tower(world, 0, 2);
    run(world, 5);
    expect(world.contacts.map((contact) => contact.pointCount)).toEqual([4, 4]);
  });
});
