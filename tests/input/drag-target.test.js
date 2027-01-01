import { Plane, Ray, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { findDragTarget } from '../../src/input/drag-target.js';

/** The camera looks along -z from `height`, at an object 5 metres away. */
function drag(height, pointerSlope, lowest) {
  const ray = new Ray(new Vector3(0, height, 5), new Vector3(0, pointerSlope, -1).normalize());
  const plane = new Plane(new Vector3(0, 0, -1), 0); // through z = 0
  const out = new Vector3();
  expect(findDragTarget(ray, plane, lowest, out)).toBe(true);
  return out;
}

describe('findDragTarget', () => {
  test('follows the pointer across the plane', () => {
    const target = drag(2, 0.2, 0.5);
    expect(target.y).toBeCloseTo(3);
    expect(target.z).toBeCloseTo(0);
  });

  test('slides towards the camera along the floor', () => {
    const target = drag(2, -0.5, 0.5); // would be at y = -0.5
    expect(target.y).toBeCloseTo(0.5);
    expect(target.z).toBeCloseTo(2);
  });

  test.each([0.01, 0.05, 0.2])(
    'small movements stay small with the camera %f m higher',
    (above) => {
      const target = drag(0.9 + above, -(above + 0.01) / 5, 0.9); // 1 cm too low
      expect(target.y).toBeCloseTo(0.9);
      expect(target.z).toBeGreaterThan(0);
      expect(target.z).toBeLessThan(0.05);
    },
  );

  test('with the camera below the held spot, it stays at the same distance', () => {
    for (const slope of [-0.5, -0.01, 0.01]) {
      const target = drag(0.6, slope, 0.9);
      expect(target.y).toBeCloseTo(0.9);
      expect(target.z).toBeCloseTo(0);
    }
  });
});
