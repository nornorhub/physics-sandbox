import { describe, expect, test } from 'vitest';
import { Plane, RigidBody, Sphere, Vec3 } from '../../../src/engine/index.js';
import { Contact } from '../../../src/engine/collision/contact.js';
import { collide } from '../../../src/engine/collision/narrowphase/index.js';
import { expectVec } from '../helpers.js';

function touch(normal, offset, position) {
  const contact = new Contact().reset(
    new RigidBody({ shape: new Plane(normal, offset), mass: 0 }),
    new RigidBody({ shape: new Sphere(1), position }),
  );
  collide(contact);
  return contact;
}

describe('plane against sphere', () => {
  test('no contact when the ball is above the floor', () => {
    expect(touch(new Vec3(0, 1, 0), 0, new Vec3(0, 1.1, 0)).pointCount).toBe(0);
  });

  test('overlap, direction and position', () => {
    const contact = touch(new Vec3(0, 1, 0), 0, new Vec3(3, 0.8, 4));
    expect(contact.pointCount).toBe(1);
    expect(contact.points[0].penetration).toBeCloseTo(0.2);
    expectVec(contact.normal, [0, 1, 0]);
    expectVec(contact.points[0].position, [3, -0.1, 4]);
  });

  test('works for a raised, sideways wall', () => {
    const contact = touch(new Vec3(-1, 0, 0), -5, new Vec3(4.5, 2, 0));
    expect(contact.points[0].penetration).toBeCloseTo(0.5);
    expectVec(contact.normal, [-1, 0, 0]);
  });

  test('a ball that is completely below the floor is still pushed up', () => {
    const contact = touch(new Vec3(0, 1, 0), 0, new Vec3(0, -5, 0));
    expect(contact.points[0].penetration).toBeCloseTo(6);
  });
});
