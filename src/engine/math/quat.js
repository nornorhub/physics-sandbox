/**
 * A rotation, stored as a unit quaternion. Unlike three separate angles, quaternions
 * have no awkward positions where turning stops working ("gimbal lock", design §2).
 *
 * Like Vec3, methods change the quaternion itself and return it.
 */
export class Quat {
  /** The default (0, 0, 0, 1) means "not rotated". */
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }

  set(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }

  /** @param {Quat} q */
  copy(q) {
    return this.set(q.x, q.y, q.z, q.w);
  }

  clone() {
    return new Quat(this.x, this.y, this.z, this.w);
  }

  /**
   * @param {import('./vec3.js').Vec3} axis Direction to turn around. Must have length 1.
   * @param {number} angle In radians.
   */
  setFromAxisAngle(axis, angle) {
    const s = Math.sin(angle / 2);
    return this.set(axis.x * s, axis.y * s, axis.z * s, Math.cos(angle / 2));
  }

  /** Sets this to `a * b`, which means "rotate by b, then by a". */
  multiplyQuats(a, b) {
    return this.set(
      a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
      a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
      a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    );
  }

  /** Scales back to length 1. Rounding errors slowly change the length, which would distort shapes. */
  normalize() {
    const length = Math.sqrt(this.x ** 2 + this.y ** 2 + this.z ** 2 + this.w ** 2);
    if (length === 0) return this.set(0, 0, 0, 1);
    return this.set(this.x / length, this.y / length, this.z / length, this.w / length);
  }

  /**
   * Turns by an angular velocity for a short time.
   * @param {import('./vec3.js').Vec3} angularVelocity In radians per second, in world space.
   * @param {number} dt In seconds.
   */
  integrate(angularVelocity, dt) {
    const { x, y, z, w } = this;
    const hx = angularVelocity.x * dt * 0.5;
    const hy = angularVelocity.y * dt * 0.5;
    const hz = angularVelocity.z * dt * 0.5;
    return this.set(
      x + hx * w + hy * z - hz * y,
      y + hy * w + hz * x - hx * z,
      z + hz * w + hx * y - hy * x,
      w - hx * x - hy * y - hz * z,
    ).normalize();
  }
}
