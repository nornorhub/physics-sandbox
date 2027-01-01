/**
 * A 3D vector: a position, a direction, a speed, and so on.
 *
 * Methods change the vector itself and return it, so calls can be chained. That avoids
 * creating thousands of short-lived objects per second, which makes phones stutter
 * (design §4). Use `clone()` when you need a separate copy.
 */
export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  /** @param {Vec3} v */
  copy(v) {
    return this.set(v.x, v.y, v.z);
  }

  clone() {
    return new Vec3(this.x, this.y, this.z);
  }

  /** @param {Vec3} v */
  add(v) {
    return this.set(this.x + v.x, this.y + v.y, this.z + v.z);
  }

  /** @param {Vec3} v */
  sub(v) {
    return this.set(this.x - v.x, this.y - v.y, this.z - v.z);
  }

  /** Sets this to `a - b`. */
  subVectors(a, b) {
    return this.set(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  /** @param {number} s */
  scale(s) {
    return this.set(this.x * s, this.y * s, this.z * s);
  }

  /** Adds `v * s`, e.g. `position.addScaled(velocity, dt)`. */
  addScaled(v, s) {
    return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s);
  }

  /** @param {Vec3} v */
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  /** Sets this to `a × b`, which is perpendicular to both. `a` or `b` may be this vector. */
  crossVectors(a, b) {
    return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  }

  lengthSq() {
    return this.dot(this);
  }

  length() {
    return Math.sqrt(this.lengthSq());
  }

  /** Makes the length 1, keeping the direction. A zero vector has no direction, so it stays zero. */
  normalize() {
    const length = this.length();
    return length > 0 ? this.scale(1 / length) : this;
  }

  /** Shortens the vector if it's longer than `max`. */
  clampLength(max) {
    const length = this.length();
    return length > max ? this.scale(max / length) : this;
  }

  /** The x, y or z component, by index 0, 1 or 2. */
  getComponent(i) {
    return i === 0 ? this.x : i === 1 ? this.y : this.z;
  }

  setComponent(i, value) {
    if (i === 0) this.x = value;
    else if (i === 1) this.y = value;
    else this.z = value;
    return this;
  }
}
