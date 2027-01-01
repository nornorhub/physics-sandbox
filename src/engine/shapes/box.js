/** A rectangular block. */
export class Box {
  /** @param {import('../math/vec3.js').Vec3} halfExtents Half the width, height and depth, in metres. */
  constructor(halfExtents) {
    this.type = 'box';
    this.halfExtents = halfExtents.clone();
    this.rollingResistance = 0;
  }

  /**
   * How hard the shape is to spin around each of its own axes.
   * @param {number} mass In kilograms.
   * @param {import('../math/vec3.js').Vec3} out
   */
  computeInertia(mass, out) {
    const { x, y, z } = this.halfExtents;
    const third = mass / 3;
    return out.set(third * (y * y + z * z), third * (x * x + z * z), third * (x * x + y * y));
  }

  /**
   * @param {import('../math/vec3.js').Vec3} position
   * @param {import('../math/mat3.js').Mat3} rotation
   * @param {import('../math/aabb.js').AABB} out
   */
  computeAABB(position, rotation, out) {
    const { x, y, z } = this.halfExtents;
    const r = rotation.e;
    return out.setFromCenter(
      position,
      Math.abs(r[0]) * x + Math.abs(r[1]) * y + Math.abs(r[2]) * z,
      Math.abs(r[3]) * x + Math.abs(r[4]) * y + Math.abs(r[5]) * z,
      Math.abs(r[6]) * x + Math.abs(r[7]) * y + Math.abs(r[8]) * z,
    );
  }

  /**
   * One of the 8 corners, relative to the centre and along the box's own axes.
   * @param {number} index From 0 to 7. Each of its three bits picks a side: x, y and z.
   * @param {import('../math/vec3.js').Vec3} out
   */
  getCorner(index, out) {
    const { x, y, z } = this.halfExtents;
    return out.set(index & 1 ? x : -x, index & 2 ? y : -y, index & 4 ? z : -z);
  }
}
