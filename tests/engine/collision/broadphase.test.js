import { expect, test } from 'vitest';
import { RigidBody, Sphere, Vec3 } from '../../../src/engine/index.js';
import { findPairsBruteForce } from '../../../src/engine/collision/broadphase.js';

test('finds nearby pairs once each, and skips pairs that are both static', () => {
  const make = (x, mass) =>
    new RigidBody({ shape: new Sphere(1), mass, position: new Vec3(x, 0, 0) });
  const [a, b, c, d] = [make(0, 1), make(1.5, 1), make(3, 0), make(4, 0)];
  const pairs = [];
  findPairsBruteForce([a, b, c, d], (x, y) => pairs.push([x, y]));
  expect(pairs).toEqual([
    [a, b],
    [b, c],
  ]);
});
