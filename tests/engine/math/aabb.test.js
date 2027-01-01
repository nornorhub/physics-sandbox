import { describe, expect, test } from 'vitest';
import { AABB, Vec3 } from '../../../src/engine/index.js';
import { expectVec } from '../helpers.js';

const box = (x, y, z) => new AABB().setFromCenter(new Vec3(x, y, z), 1, 1, 1);

describe('AABB', () => {
  test('setFromCenter', () => {
    const b = new AABB().setFromCenter(new Vec3(1, 2, 3), 1, 2, 3);
    expectVec(b.min, [0, 0, 0]);
    expectVec(b.max, [2, 4, 6]);
  });

  test('overlapping, touching and contained boxes overlap', () => {
    expect(box(0, 0, 0).overlaps(box(1, 1, 1))).toBe(true);
    expect(box(0, 0, 0).overlaps(box(2, 0, 0))).toBe(true);
    expect(box(0, 0, 0).overlaps(new AABB().setFromCenter(new Vec3(), 0.1, 0.1, 0.1))).toBe(true);
  });

  test.each([
    ['x', [2.1, 0, 0]],
    ['y', [0, 2.1, 0]],
    ['z', [0, 0, 2.1]],
  ])('a gap on the %s axis alone is enough to separate them', (_, [x, y, z]) => {
    expect(box(0, 0, 0).overlaps(box(x, y, z))).toBe(false);
    expect(box(x, y, z).overlaps(box(0, 0, 0))).toBe(false);
  });
});
