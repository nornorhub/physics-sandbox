import { describe, expect, test } from 'vitest';
import { Vec3, World } from '../../src/engine/index.js';
import { expectVec } from './helpers.js';
import { addBall, run, worldWithFloor } from './scene.js';

describe('grabbing', () => {
  test('a held ball follows the target and hangs still there', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 0.5, 0]);
    world.grab(ball, ball.position).target.set(2, 3, -1);
    run(world, 2);
    expectVec(ball.position, [2, 3, -1], 3);
    expect(ball.linearVelocity.length()).toBeLessThan(0.01);
  });

  test('the spot you grabbed is what follows the target', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 0.5, 0]);
    world.grab(ball, new Vec3(0.5, 0.5, 0)).target.set(0, 4, 0);
    run(world, 15);
    expectVec(ball.position, [0, 3.5, 0], 1); // hanging from its edge
  });

  test('a moving target throws the ball, and a still one drops it', () => {
    const world = new World();
    const ball = addBall(world, [0, 5, 0]);
    const grab = world.grab(ball, ball.position);
    run(world, 0.5, () => (grab.target.x += 8 / 60));
    world.release();
    expect(ball.linearVelocity.x).toBeGreaterThan(7);
    expect(ball.linearVelocity.x).toBeLessThan(8.5);

    const again = world.grab(ball, ball.position);
    again.target.set(ball.position.x, ball.position.y, 0);
    run(world, 1);
    world.release();
    expect(ball.linearVelocity.length()).toBeLessThan(0.01);
  });

  test('a ball can not be pulled through the floor', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 2, 0]);
    world.grab(ball, ball.position).target.set(0, -3, 0);
    let lowest = Infinity;
    run(world, 3, () => (lowest = Math.min(lowest, ball.position.y)));
    expect(lowest).toBeGreaterThan(0.3);
    expect(ball.position.y).toBeGreaterThan(0.45);
  });

  test('a held ball pushes others away', () => {
    const world = worldWithFloor();
    const held = addBall(world, [0, 0.5, 0]);
    const other = addBall(world, [1.5, 0.5, 0]);
    world.grab(held, held.position).target.set(2, 0.5, 0);
    run(world, 2);
    expect(other.position.x).toBeGreaterThan(2.9);
  });

  test('removing a held ball lets go of it', () => {
    const world = worldWithFloor();
    const ball = addBall(world, [0, 2, 0]);
    world.grab(ball, ball.position);
    world.removeBody(ball);
    world.step(1 / 60);
    expectVec(ball.linearVelocity, [0, 0, 0]);
  });
});
