/**
 * An endless flat surface, such as the floor. Everything behind it counts as solid.
 * Planes can only be static. They ignore their body's position and rotation: `normal`
 * and `offset` are in world space.
 */
export class Plane {
  /**
   * @param {import('../math/vec3.js').Vec3} normal Direction the surface faces. Must have length 1.
   * @param {number} offset Distance from the world's origin, along the normal.
   */
  constructor(normal, offset = 0) {
    this.type = 'plane';
    this.normal = normal.clone();
    this.offset = offset;
    this.rollingResistance = 0;
  }

  /** @param {import('../math/vec3.js').Vec3} point */
  distanceTo(point) {
    return this.normal.dot(point) - this.offset;
  }

  /** A plane never ends, so its bounding box covers everything. */
  computeAABB(_position, _rotation, out) {
    out.min.set(-Infinity, -Infinity, -Infinity);
    out.max.set(Infinity, Infinity, Infinity);
    return out;
  }
}
