import { describe, expect, test } from 'vitest';
import { RigidBody, Sphere, Vec3 } from '../../../src/engine/index.js';
import { Contact } from '../../../src/engine/collision/contact.js';
import { collide } from '../../../src/engine/collision/narrowphase/index.js';
import { expectVec } from '../helpers.js';

function touch(positionB) {
  const contact = new Contact().reset(
    new RigidBody({ shape: new Sphere(1), position: new Vec3(1, 1, 1) }),
    new RigidBody({ shape: new Sphere(2), position: positionB }),
  );
  collide(contact);
  return contact;
}

describe('sphere against sphere', () => {
  test('no contact when apart', () => {
    expect(touch(new Vec3(1, 4.1, 1)).pointCount).toBe(0);
  });

  test('overlap, direction from A to B, and position', () => {
    const contact = touch(new Vec3(1, 1, 3.5));
    expect(contact.pointCount).toBe(1);
    expect(contact.points[0].penetration).toBeCloseTo(0.5);
    expectVec(contact.normal, [0, 0, 1]);
    expectVec(contact.points[0].position, [1, 1, 1.75]); // halfway between the surfaces
  });

  test('balls in exactly the same place still get a direction', () => {
    const contact = touch(new Vec3(1, 1, 1));
    expect(contact.normal.length()).toBeCloseTo(1);
    expect(contact.points[0].penetration).toBeCloseTo(3);
  });
});
