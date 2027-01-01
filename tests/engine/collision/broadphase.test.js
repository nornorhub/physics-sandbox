import { expect, test } from 'vitest';
import { Plane, RigidBody, Sphere, Vec3 } from '../../../src/engine/index.js';
import { findPairsBruteForce, SweepAndPrune } from '../../../src/engine/collision/broadphase.js';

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

test('sweep-and-prune finds the same pairs as brute force, while bodies move', () => {
  let seed = 7;
  const random = (min, max) => {
    seed = (seed * 16807) % 2147483647;
    return min + (seed / 2147483647) * (max - min);
  };
  const sweep = new SweepAndPrune();
  let bodies = [];
  const add = () => {
    const shape = new Sphere(random(0.2, 1.5));
    const body = new RigidBody({ shape, mass: random(0, 1) < 0.2 ? 0 : 1 });
    body.position.set(random(-8, 8), random(-8, 8), random(-8, 8));
    body.sleeping = !body.isStatic && random(0, 1) < 0.2;
    body.id = bodies.length ? bodies.at(-1).id + 1 : 1;
    bodies.push(body);
    sweep.add(body);
  };
  const floor = new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)), mass: 0 });
  floor.id = 0;
  bodies.push(floor);
  sweep.add(floor);
  for (let i = 0; i < 60; i++) add();

  let total = 0;
  for (let round = 0; round < 100; round++) {
    for (const body of bodies) {
      body.position.x += random(-1, 1);
      body.updateDerived();
    }
    if (round % 5 === 0) {
      sweep.remove(bodies[10]);
      bodies = bodies.filter((_, i) => i !== 10);
      add();
      bodies.at(-1).updateDerived();
    }
    const collect = (find) => {
      const pairs = [];
      find((a, b) => pairs.push([a.id, b.id].sort((x, y) => x - y).join('-')));
      return pairs.sort();
    };
    const expected = collect((onPair) => findPairsBruteForce(bodies, onPair));
    expect(collect((onPair) => sweep.findPairs(onPair))).toEqual(expected);
    total += expected.length;
  }
  expect(total).toBeGreaterThan(1000);
});
