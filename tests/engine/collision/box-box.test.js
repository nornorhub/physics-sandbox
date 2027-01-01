import { describe, expect, test } from 'vitest';
import { Box, Quat, RigidBody, Vec3 } from '../../../src/engine/index.js';
import { Contact } from '../../../src/engine/collision/contact.js';
import { collide } from '../../../src/engine/collision/narrowphase/index.js';
import { expectVec } from '../helpers.js';

const turned = (x, y, z, angle) =>
  new Quat().setFromAxisAngle(new Vec3(x, y, z).normalize(), angle);
const cube = (position, orientation = new Quat(), halfExtents = new Vec3(1, 1, 1)) =>
  new RigidBody({ shape: new Box(halfExtents), position, orientation });

function touch(a, b) {
  const contact = new Contact().reset(a, b);
  collide(contact);
  return contact;
}
const pointsOf = (contact) => contact.points.slice(0, contact.pointCount);

describe('box against box', () => {
  test('face on face: 4 points around the area they share', () => {
    const contact = touch(cube(new Vec3()), cube(new Vec3(0.5, 1.99, 0)));
    expectVec(contact.normal, [0, 1, 0]);
    expect(contact.pointCount).toBe(4);
    for (const { position, penetration } of pointsOf(contact)) {
      expect(penetration).toBeCloseTo(0.01);
      expect(position.y).toBeCloseTo(0.995);
      expect(Math.abs(position.z)).toBeCloseTo(1);
      expect(Math.min(Math.abs(position.x - 1), Math.abs(position.x + 0.5))).toBeCloseTo(0);
    }
    expect(new Set(pointsOf(contact).map((p) => p.featureId)).size).toBe(4);
  });

  test('a small box on a big one works in both orders', () => {
    const big = cube(new Vec3(), new Quat(), new Vec3(5, 1, 5));
    const small = cube(new Vec3(3, 1.49, 3), turned(0, 1, 0, 0.3), new Vec3(0.5, 0.5, 0.5));
    for (const [a, b, up] of [
      [big, small, 1],
      [small, big, -1],
    ]) {
      const contact = touch(a, b);
      expectVec(contact.normal, [0, up, 0]);
      expect(contact.pointCount).toBe(4);
      for (const { position, penetration } of pointsOf(contact)) {
        expect(penetration).toBeCloseTo(0.01);
        expect(Math.hypot(position.x - 3, position.z - 3)).toBeCloseTo(Math.SQRT1_2);
      }
    }
  });

  test('turned 45° on top of each other: 8 points', () => {
    const contact = touch(
      cube(new Vec3()),
      cube(new Vec3(0, 1.99, 0), turned(0, 1, 0, Math.PI / 4)),
    );
    expect(contact.pointCount).toBe(8);
    expect(new Set(pointsOf(contact).map((p) => p.featureId)).size).toBe(8);
  });

  test('edge on a face gives 2 points, corner on a face gives 1', () => {
    const edge = touch(
      cube(new Vec3()),
      cube(new Vec3(0, 1 + Math.SQRT2 - 0.01, 0), turned(0, 0, 1, Math.PI / 4)),
    );
    expect(edge.pointCount).toBe(2);
    expectVec(edge.normal, [0, 1, 0]);

    const cornerDown = turned(1, 0, -1, Math.acos(1 / Math.sqrt(3)));
    const corner = touch(
      cube(new Vec3()),
      cube(new Vec3(0, 1 + Math.sqrt(3) - 0.01, 0), cornerDown),
    );
    expect(corner.pointCount).toBe(1);
    expectVec(corner.points[0].position, [0, 0.995, 0]);
  });

  test('two crossing edges give 1 point between them', () => {
    const a = cube(new Vec3(), turned(0, 0, 1, Math.PI / 4)); // an edge along z on top
    const b = cube(new Vec3(0.2, 2 * Math.SQRT2 - 0.02, 0.3), turned(1, 0, 0, Math.PI / 4));
    const contact = touch(a, b);
    expect(contact.pointCount).toBe(1);
    expectVec(contact.normal, [0, 1, 0]);
    expect(contact.points[0].penetration).toBeCloseTo(0.02);
    expectVec(contact.points[0].position, [0, Math.SQRT2 - 0.01, 0.3]);
  });

  test('apart, although the bounding boxes overlap', () => {
    const tilted = turned(0, 0, 1, Math.PI / 4);
    expect(touch(cube(new Vec3(), tilted), cube(new Vec3(1.7, 1.7, 0), tilted)).pointCount).toBe(0);
    // Only an edge-edge direction shows this gap.
    const a = cube(new Vec3(), turned(0, 0, 1, Math.PI / 4));
    const b = cube(new Vec3(0, 2 * Math.SQRT2 + 0.05, 0), turned(1, 0, 0, Math.PI / 4));
    expect(touch(a, b).pointCount).toBe(0);
  });

  /** Calls back for many random pairs of boxes that touch. Always the same ones. */
  function forRandomHits(callback) {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const between = (min, max) => min + random() * (max - min);
    const vec = (min, max) => new Vec3(between(min, max), between(min, max), between(min, max));
    const spin = () => turned(between(-1, 1), between(-1, 1), between(-1, 1), between(0, 6));
    let hits = 0;
    for (let i = 0; i < 3000; i++) {
      const a = cube(vec(-1, 1), spin(), vec(0.3, 1.5));
      const b = cube(vec(-1, 1), spin(), vec(0.3, 1.5));
      const contact = touch(a, b);
      if (contact.pointCount === 0) continue;
      hits++;
      callback(a, b, contact);
    }
    expect(hits).toBeGreaterThan(1000);
  }

  test('a shallow contact point always lies on both boxes', () => {
    const outside = (box, point) => {
      const local = box.rotation.transformTransposed(point.clone().sub(box.position));
      const { x, y, z } = box.shape.halfExtents;
      return Math.max(Math.abs(local.x) - x, Math.abs(local.y) - y, Math.abs(local.z) - z);
    };
    forRandomHits((a, b, { normal, points }) => {
      // Move them until they only just touch.
      const deepest = Math.max(...points.map((p) => p.penetration));
      b.position.addScaled(normal, deepest - 0.01);
      for (const { position } of pointsOf(touch(a, b))) {
        expect(outside(a, position)).toBeLessThan(0.03);
        expect(outside(b, position)).toBeLessThan(0.03);
      }
    });
  });

  test('pushing random overlapping boxes apart along the normal really separates them', () => {
    forRandomHits((a, b, contact) => {
      const deepest = Math.max(...pointsOf(contact).map((p) => p.penetration));
      b.position.addScaled(contact.normal, deepest + 0.03); // a little over the contact margin
      expect(touch(a, b).pointCount).toBe(0);
    });
  });
});
