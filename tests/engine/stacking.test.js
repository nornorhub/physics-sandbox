import { describe, expect, test } from 'vitest';
import { Box, Quat, Vec3 } from '../../src/engine/index.js';
import { addBall, addBox, energy, run, worldWithFloor } from './scene.js';

const still = (body) => body.linearVelocity.length() < 0.01 && body.angularVelocity.length() < 0.01;

describe('stacks', () => {
  test.each([
    [5, 5], // phones use 5 rounds, and computers 8
    [5, 8],
    [8, 5],
    [10, 8],
  ])('a tower of %i boxes stands still for 30 seconds (%i rounds)', (height, iterations) => {
    const world = worldWithFloor({ iterations, airResistance: 0.3 });
    // Slightly crooked, like a tower that somebody built by hand.
    const boxes = Array.from({ length: height }, (_, i) =>
      addBox(world, [Math.sin(i * 9) * 0.05, 0.5 + i * 1.02, Math.cos(i * 7) * 0.05], {
        orientation: new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.sin(i * 5) * 0.1),
        restitution: 0.2,
      }),
    );
    run(world, 2);
    const before = boxes.map((box) => box.position.clone());
    run(world, 30);
    expect(boxes.every((box) => box.sleeping)).toBe(true);
    boxes.forEach((box, i) => {
      expect(box.position.clone().sub(before[i]).length()).toBeLessThan(0.1);
      expect(box.position.y).toBeCloseTo(0.5 + i, 1);
      expect(still(box)).toBe(true);
    });
  });

  test('a fast ball knocks the tower over', () => {
    const world = worldWithFloor();
    const boxes = [0, 1, 2, 3, 4].map((i) => addBox(world, [0, 0.5 + i, 0]));
    const ball = addBall(world, [-4, 3, 0], { mass: 3 });
    ball.linearVelocity.set(12, 0, 0);
    run(world, 10);
    expect(boxes[4].position.y).toBeLessThan(3);
  });

  test('a box stays on a gentle slope and slides off a steep one', () => {
    const slide = (degrees) => {
      const world = worldWithFloor();
      const tilt = new Quat().setFromAxisAngle(new Vec3(0, 0, 1), (-degrees * Math.PI) / 180);
      const ramp = { shape: new Box(new Vec3(5, 0.5, 2)), mass: 0, orientation: tilt };
      const up = addBox(world, [0, 5, 0], ramp).rotation.getColumn(1, new Vec3());
      const box = addBox(world, [up.x, 5 + up.y, 0], { orientation: tilt, restitution: 0 });
      run(world, 1);
      return box.linearVelocity.length();
    };
    // Grip 0.5 holds up to atan(0.5) = 26.6°.
    expect(slide(20)).toBeLessThan(0.01);
    expect(slide(35)).toBeCloseTo(9.81 * (Math.sin(0.611) - 0.5 * Math.cos(0.611)), 0);
  });

  test('a heap of boxes and balls settles without gaining energy', () => {
    const world = worldWithFloor();
    for (let i = 0; i < 40; i++) {
      const spot = [(i % 3) * 0.8, 1 + i * 0.6, ((i * 7) % 3) * 0.8];
      const orientation = new Quat().setFromAxisAngle(new Vec3(0.6, 0, 0.8), i);
      if (i % 4 === 0) addBall(world, spot, { restitution: 0.4 });
      else addBox(world, spot, { orientation, restitution: 0.2 });
    }
    const start = energy(world);
    let highest = 0;
    run(world, 30, () => (highest = Math.max(highest, energy(world))));
    expect(highest).toBeLessThanOrEqual(start * 1.001);
    for (const body of world.bodies.slice(1)) {
      expect(body.position.y).toBeGreaterThan(0.45);
      expect(still(body)).toBe(true);
    }
  });
});
