import { describe, expect, test } from 'vitest';
import { Mat3, Quat, Vec3 } from '../../../src/engine/index.js';
import { expectVec } from '../helpers.js';

const Y = new Vec3(0, 1, 0);
const Z = new Vec3(0, 0, 1);

function rotate(q, v) {
  return new Mat3().setFromQuat(q).transform(v);
}

describe('Quat', () => {
  test('the default does not rotate anything', () => {
    expectVec(rotate(new Quat(), new Vec3(1, 2, 3)), [1, 2, 3]);
  });

  test('a quarter turn around z moves x onto y', () => {
    const q = new Quat().setFromAxisAngle(Z, Math.PI / 2);
    expectVec(rotate(q, new Vec3(1, 0, 0)), [0, 1, 0]);
  });

  test('a * b rotates by b first, then a', () => {
    const a = new Quat().setFromAxisAngle(Y, Math.PI / 2);
    const b = new Quat().setFromAxisAngle(Z, Math.PI / 2);
    const both = new Quat().multiplyQuats(a, b);
    const expected = rotate(a, rotate(b, new Vec3(1, 2, 3)));
    expectVec(rotate(both, new Vec3(1, 2, 3)), [expected.x, expected.y, expected.z]);
  });

  test('multiplyQuats works when the result is also an input', () => {
    const q = new Quat().setFromAxisAngle(Z, Math.PI / 4);
    q.multiplyQuats(q, q);
    expectVec(rotate(q, new Vec3(1, 0, 0)), [0, 1, 0]);
  });

  test('integrate turns at the given speed and stays length 1', () => {
    const q = new Quat();
    const steps = 1000;
    for (let i = 0; i < steps; i++) q.integrate(new Vec3(0, 0, Math.PI / 2), 1 / steps);
    expectVec(rotate(q, new Vec3(1, 0, 0)), [0, 1, 0], 5);
    expect(Math.hypot(q.x, q.y, q.z, q.w)).toBeCloseTo(1, 12);
  });

  test('integrate uses world axes, even when already rotated', () => {
    // Lying on its side, then turned around the world's y axis.
    const q = new Quat().setFromAxisAngle(Z, Math.PI / 2);
    const expected = new Quat().multiplyQuats(new Quat().setFromAxisAngle(Y, 0.001), q);
    q.integrate(new Vec3(0, 1, 0), 0.001);
    for (const key of ['x', 'y', 'z', 'w']) expect(q[key]).toBeCloseTo(expected[key], 8);
  });

  test('normalizing an all-zero quaternion gives "not rotated"', () => {
    expect(new Quat(0, 0, 0, 0).normalize()).toEqual(new Quat());
  });
});

describe('Mat3', () => {
  const rotation = new Mat3().setFromQuat(
    new Quat().setFromAxisAngle(new Vec3(1, 2, 3).normalize(), 0.7),
  );

  test('transformTransposed undoes a rotation', () => {
    const v = rotation.transformTransposed(rotation.transform(new Vec3(1, 2, 3)));
    expectVec(v, [1, 2, 3]);
  });

  test('getColumn gives the rotated axes', () => {
    const expected = rotation.transform(new Vec3(0, 1, 0));
    expectVec(rotation.getColumn(1, new Vec3()), [expected.x, expected.y, expected.z]);
  });

  test('setRotatedDiagonal matches rotating back, scaling, and rotating again', () => {
    const inertia = new Mat3().setRotatedDiagonal(rotation, new Vec3(1, 2, 3));
    const expected = rotation.transformTransposed(new Vec3(4, 5, 6));
    expected.set(expected.x * 1, expected.y * 2, expected.z * 3);
    rotation.transform(expected);
    expectVec(inertia.transform(new Vec3(4, 5, 6)), [expected.x, expected.y, expected.z]);
  });
});
