/**
 * A 3×3 matrix. The engine uses it for rotations and for inertia (how hard a body is to spin).
 *
 * `e` holds the numbers row by row: e[0] e[1] e[2] is the top row.
 */
export class Mat3 {
  /** Starts as the identity matrix, which changes nothing. */
  constructor() {
    this.e = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }

  set(a, b, c, d, e, f, g, h, i) {
    const m = this.e;
    m[0] = a;
    m[1] = b;
    m[2] = c;
    m[3] = d;
    m[4] = e;
    m[5] = f;
    m[6] = g;
    m[7] = h;
    m[8] = i;
    return this;
  }

  /** Sets this to the same rotation as a quaternion. @param {import('./quat.js').Quat} q */
  setFromQuat(q) {
    const { x, y, z, w } = q;
    return this.set(
      1 - 2 * (y * y + z * z),
      2 * (x * y - w * z),
      2 * (x * z + w * y),
      2 * (x * y + w * z),
      1 - 2 * (x * x + z * z),
      2 * (y * z - w * x),
      2 * (x * z - w * y),
      2 * (y * z + w * x),
      1 - 2 * (x * x + y * y),
    );
  }

  /**
   * Sets this to `R * D * Rᵀ`: a body's inertia, turned from the body's own axes to world axes.
   * @param {Mat3} rotation R. Must not be this matrix.
   * @param {import('./vec3.js').Vec3} diagonal The three values on D's diagonal.
   */
  setRotatedDiagonal(rotation, diagonal) {
    const r = rotation.e;
    const { x, y, z } = diagonal;
    const m = this.e;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        m[i * 3 + j] =
          r[i * 3] * x * r[j * 3] +
          r[i * 3 + 1] * y * r[j * 3 + 1] +
          r[i * 3 + 2] * z * r[j * 3 + 2];
      }
    }
    return this;
  }

  /** Multiplies `v` by this matrix, changing `v`. @param {import('./vec3.js').Vec3} v */
  transform(v) {
    const m = this.e;
    return v.set(
      m[0] * v.x + m[1] * v.y + m[2] * v.z,
      m[3] * v.x + m[4] * v.y + m[5] * v.z,
      m[6] * v.x + m[7] * v.y + m[8] * v.z,
    );
  }

  /** Multiplies `v` by this matrix flipped over its diagonal. For a rotation, that undoes `transform`. */
  transformTransposed(v) {
    const m = this.e;
    return v.set(
      m[0] * v.x + m[3] * v.y + m[6] * v.z,
      m[1] * v.x + m[4] * v.y + m[7] * v.z,
      m[2] * v.x + m[5] * v.y + m[8] * v.z,
    );
  }

  /** Copies column 0, 1 or 2 into `out`. For a rotation, that's the body's x, y or z axis. */
  getColumn(i, out) {
    const m = this.e;
    return out.set(m[i], m[i + 3], m[i + 6]);
  }
}
