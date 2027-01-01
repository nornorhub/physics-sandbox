import { describe, expect, test } from 'vitest';
import { AABB, Box, Mat3, Quat, RigidBody, Sphere, Vec3 } from '../../src/engine/index.js';
import { Contact } from '../../src/engine/collision/contact.js';
import { collide } from '../../src/engine/collision/narrowphase/index.js';
import { expectVec } from './helpers.js';
import { addBall, addBox, run, worldWithFloor } from './scene.js';

const turned = (x, y, z, angle) =>
  new Quat().setFromAxisAngle(new Vec3(x, y, z).normalize(), angle);

describe('Box', () => {
  const box = new Box(new Vec3(1, 2, 3));

  test('inertia is m/12 × (sum of the two other sides squared)', () => {
    expectVec(box.computeInertia(12, new Vec3()), [16 + 36, 4 + 36, 4 + 16]);
  });

  test('the bounding box grows when the box is turned', () => {
    const rotation = new Mat3().setFromQuat(turned(0, 0, 1, Math.PI / 4));
    const aabb = box.computeAABB(new Vec3(5, 0, 0), rotation, new AABB());
    const reach = 3 / Math.SQRT2;
    expectVec(aabb.min, [5 - reach, -reach, -3]);
    expectVec(aabb.max, [5 + reach, reach, 3]);
  });
});

describe('box against floor', () => {
  const touching = (options) => {
    const world = worldWithFloor();
    const box = addBox(world, [0, 0, 0], options);
    const contact = new Contact().reset(world.bodies[0], box);
    return (height) => {
      box.position.y = height;
      contact.beginUpdate();
      collide(contact);
      return contact;
    };
  };

  test('lying flat gives 4 points', () => {
    const contact = touching()(0.49);
    expect(contact.pointCount).toBe(4);
    for (const point of contact.points) expect(point.penetration).toBeCloseTo(0.01);
    expect(new Set(contact.points.map((p) => p.featureId)).size).toBe(4);
  });

  test('on an edge gives 2 points, and floating gives none', () => {
    const at = touching({ orientation: turned(1, 0, 0, Math.PI / 4) });
    expect(at(0.7).pointCount).toBe(2);
    expect(at(0.8).pointCount).toBe(0);
  });

  test.each([1, 2, 3, 4, 5, 6])('a box dropped at an angle comes to rest flat (%i)', (n) => {
    const world = worldWithFloor();
    const box = addBox(world, [0, 4, 0], {
      orientation: turned(Math.sin(n), Math.cos(n * 2), Math.sin(n * 3), n),
      restitution: 0.2,
    });
    run(world, 10);
    expect(box.position.y).toBeGreaterThan(0.49);
    expect(box.position.y).toBeLessThan(0.501);
    expect(box.linearVelocity.length()).toBeLessThan(0.001);
    expect(box.angularVelocity.length()).toBeLessThan(0.001);
  });

  test('a sliding box is stopped by friction after v² / 2μg', () => {
    const world = worldWithFloor();
    const box = addBox(world, [0, 0.15, 0], { shape: new Box(new Vec3(0.5, 0.15, 0.5)) });
    box.linearVelocity.set(4, 0, 0);
    run(world, 3);
    expect(box.position.x).toBeCloseTo(16 / (2 * 0.5 * 9.81), 0);
    expect(box.linearVelocity.length()).toBeLessThan(0.001);
  });
});

describe('ball against box', () => {
  const touch = (position) => {
    const contact = new Contact().reset(
      new RigidBody({ shape: new Sphere(1), position }),
      new RigidBody({ shape: new Box(new Vec3(2, 2, 2)), orientation: turned(0, 1, 0, 0) }),
    );
    collide(contact);
    return contact;
  };

  test('on a face', () => {
    const contact = touch(new Vec3(0.5, 2.9, 0));
    expectVec(contact.normal, [0, -1, 0]);
    expect(contact.points[0].penetration).toBeCloseTo(0.1);
    expectVec(contact.points[0].position, [0.5, 1.95, 0]);
  });

  test('on a corner', () => {
    const offset = 0.9 / Math.sqrt(3);
    const contact = touch(new Vec3(2 + offset, 2 + offset, 2 + offset));
    expect(contact.points[0].penetration).toBeCloseTo(0.1);
    expectVec(contact.normal, [-1 / Math.sqrt(3), -1 / Math.sqrt(3), -1 / Math.sqrt(3)]);
  });

  test('not touching, although the bounding boxes overlap', () => {
    expect(touch(new Vec3(2.8, 2.8, 0)).pointCount).toBe(0);
  });

  test('with the centre inside, it leaves through the nearest face', () => {
    const contact = touch(new Vec3(-1.5, 0.2, 0.1));
    expectVec(contact.normal, [1, 0, 0]);
    expect(contact.points[0].penetration).toBeCloseTo(1.5);
  });

  test('a ball lands on a box and pushes it', () => {
    const world = worldWithFloor();
    const box = addBox(world, [0, 0.5, 0]);
    const ball = addBall(world, [-3, 0.5, 0]);
    ball.linearVelocity.set(8, 0, 0);
    run(world, 5);
    expect(box.position.x).toBeGreaterThan(0.3);
    expect(ball.position.x).toBeLessThan(box.position.x - 0.9);
  });
});
