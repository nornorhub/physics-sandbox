import { describe, expect, test } from 'vitest';
import { Plane, RigidBody, Sphere, Vec3 } from '../../src/engine/index.js';
import { expectVec } from './helpers.js';

const ball = (options) => new RigidBody({ shape: new Sphere(1), ...options });

describe('RigidBody', () => {
  test('mass 0 makes a static body that impulses cannot move', () => {
    const body = ball({ mass: 0 });
    expect(body.isStatic).toBe(true);
    body.applyImpulse(new Vec3(100, 100, 100), new Vec3(1, 0, 0));
    expectVec(body.linearVelocity, [0, 0, 0]);
    expectVec(body.angularVelocity, [0, 0, 0]);
  });

  test('a push through the centre moves it without spinning', () => {
    const body = ball({ mass: 2 });
    body.applyImpulse(new Vec3(4, 0, 0), body.position);
    expectVec(body.linearVelocity, [2, 0, 0]);
    expectVec(body.angularVelocity, [0, 0, 0]);
  });

  test('an off-centre push also spins it', () => {
    const body = ball({ mass: 2 }); // inertia = 0.4 * 2 * 1² = 0.8
    body.applyImpulse(new Vec3(4, 0, 0), new Vec3(0, 1, 0));
    expectVec(body.linearVelocity, [2, 0, 0]);
    expectVec(body.angularVelocity, [0, 0, -5]);
  });

  test('it copies the vectors it is given', () => {
    const position = new Vec3(1, 2, 3);
    const body = ball({ position });
    position.set(9, 9, 9);
    expectVec(body.position, [1, 2, 3]);
  });

  test('bad values are rejected', () => {
    expect(() => ball({ mass: -1 })).toThrow('Invalid mass');
    expect(() => ball({ mass: NaN })).toThrow('Invalid mass');
    expect(() => new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)) })).toThrow('static');
  });
});
