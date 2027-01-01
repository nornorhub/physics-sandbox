/** A ball. */
export class Sphere {
  /** @param {number} radius In metres. */
  constructor(radius) {
    this.type = 'sphere';
    this.radius = radius;
    /** How strongly rolling is slowed. Larger values stop balls sooner. In metres. */
    this.rollingResistance = 0.05 * radius;
  }

  /**
   * How hard the shape is to spin around each of its own axes.
   * @param {number} mass In kilograms.
   * @param {import('../math/vec3.js').Vec3} out
   */
  computeInertia(mass, out) {
    const inertia = 0.4 * mass * this.radius * this.radius;
    return out.set(inertia, inertia, inertia);
  }

  /**
   * @param {import('../math/vec3.js').Vec3} position
   * @param {import('../math/mat3.js').Mat3} _rotation Not needed: a ball looks the same from every side.
   * @param {import('../math/aabb.js').AABB} out
   */
  computeAABB(position, _rotation, out) {
    return out.setFromCenter(position, this.radius, this.radius, this.radius);
  }
}
