import { describe, expect, test } from 'vitest';
import { AABB, Mat3, Plane, Sphere, Vec3 } from '../../../src/engine/index.js';
import { expectVec } from '../helpers.js';

describe('Sphere', () => {
  test('inertia is 2/5 m r²', () => {
    expectVec(new Sphere(2).computeInertia(10, new Vec3()), [16, 16, 16]);
  });

  test('bounding box', () => {
    const box = new Sphere(0.5).computeAABB(new Vec3(1, 2, 3), new Mat3(), new AABB());
    expectVec(box.min, [0.5, 1.5, 2.5]);
    expectVec(box.max, [1.5, 2.5, 3.5]);
  });
});

describe('Plane', () => {
  test('distance is positive in front and negative behind', () => {
    const plane = new Plane(new Vec3(0, 1, 0), 2);
    expect(plane.distanceTo(new Vec3(5, 5, 5))).toBe(3);
    expect(plane.distanceTo(new Vec3(5, 0, 5))).toBe(-2);
  });

  test('its bounding box overlaps everything', () => {
    const box = new Plane(new Vec3(0, 1, 0)).computeAABB(new Vec3(), new Mat3(), new AABB());
    const far = new AABB().setFromCenter(new Vec3(1e6, -1e6, 1e6), 1, 1, 1);
    expect(box.overlaps(far)).toBe(true);
  });
});
