import { describe, expect, test } from 'vitest';
import { Vec3 } from '../../../src/engine/index.js';
import { expectVec } from '../helpers.js';

describe('Vec3', () => {
  test('starts at zero', () => {
    expectVec(new Vec3(), [0, 0, 0]);
  });

  test('basic arithmetic changes the vector and returns it', () => {
    const v = new Vec3(1, 2, 3);
    expect(v.add(new Vec3(1, 1, 1))).toBe(v);
    expectVec(v, [2, 3, 4]);
    expectVec(v.sub(new Vec3(2, 2, 2)), [0, 1, 2]);
    expectVec(v.scale(3), [0, 3, 6]);
    expectVec(v.addScaled(new Vec3(1, 0, -1), 2), [2, 3, 4]);
    expectVec(v.subVectors(new Vec3(5, 5, 5), new Vec3(1, 2, 3)), [4, 3, 2]);
  });

  test('clone is a separate copy', () => {
    const a = new Vec3(1, 2, 3);
    const b = a.clone().set(9, 9, 9);
    expectVec(a, [1, 2, 3]);
    expectVec(b, [9, 9, 9]);
  });

  test('dot product', () => {
    expect(new Vec3(1, 2, 3).dot(new Vec3(4, -5, 6))).toBe(12);
  });

  test('cross product follows the right-hand rule', () => {
    expectVec(new Vec3().crossVectors(new Vec3(1, 0, 0), new Vec3(0, 1, 0)), [0, 0, 1]);
  });

  test('cross product works when the result is also an input', () => {
    const v = new Vec3(1, 2, 3);
    expectVec(v.crossVectors(v, new Vec3(4, 5, 6)), [-3, 6, -3]);
  });

  test('length and normalize', () => {
    const v = new Vec3(3, 0, 4);
    expect(v.length()).toBe(5);
    expect(v.lengthSq()).toBe(25);
    expectVec(v.normalize(), [0.6, 0, 0.8]);
  });

  test('normalizing a zero vector leaves it at zero', () => {
    expectVec(new Vec3().normalize(), [0, 0, 0]);
  });

  test('clampLength only shortens vectors that are too long', () => {
    expectVec(new Vec3(3, 0, 4).clampLength(10), [3, 0, 4]);
    expectVec(new Vec3(3, 0, 4).clampLength(2.5), [1.5, 0, 2]);
  });

  test('components by index', () => {
    const v = new Vec3(7, 8, 9);
    expect([0, 1, 2].map((i) => v.getComponent(i))).toEqual([7, 8, 9]);
    expectVec(v.setComponent(0, 1).setComponent(1, 2).setComponent(2, 3), [1, 2, 3]);
  });
});
