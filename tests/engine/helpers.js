import { expect } from 'vitest';

/** Checks a vector against [x, y, z], allowing for tiny rounding errors. */
export function expectVec(v, [x, y, z], digits = 9) {
  expect(v.x).toBeCloseTo(x, digits);
  expect(v.y).toBeCloseTo(y, digits);
  expect(v.z).toBeCloseTo(z, digits);
}
