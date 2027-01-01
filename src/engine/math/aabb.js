import { Vec3 } from './vec3.js';

/**
 * An axis-aligned bounding box: the smallest upright box around an object. Comparing two of
 * these is much cheaper than comparing the real shapes, so it's used as a first check (design §5.2).
 */
export class AABB {
  constructor(min = new Vec3(), max = new Vec3()) {
    this.min = min;
    this.max = max;
  }

  /** Sets the box from its centre and its half-size on each axis. */
  setFromCenter(center, halfX, halfY, halfZ) {
    this.min.set(center.x - halfX, center.y - halfY, center.z - halfZ);
    this.max.set(center.x + halfX, center.y + halfY, center.z + halfZ);
    return this;
  }

  /** Makes the box bigger on every side. @param {number} margin */
  expand(margin) {
    this.min.set(this.min.x - margin, this.min.y - margin, this.min.z - margin);
    this.max.set(this.max.x + margin, this.max.y + margin, this.max.z + margin);
    return this;
  }

  /** True if the boxes overlap or touch. @param {AABB} other */
  overlaps(other) {
    return (
      this.min.x <= other.max.x &&
      this.max.x >= other.min.x &&
      this.min.y <= other.max.y &&
      this.max.y >= other.min.y &&
      this.min.z <= other.max.z &&
      this.max.z >= other.min.z
    );
  }
}
