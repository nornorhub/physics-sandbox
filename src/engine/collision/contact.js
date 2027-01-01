import { Vec3 } from '../math/vec3.js';

/** One spot where two bodies touch. */
export class ContactPoint {
  constructor() {
    /** World position, halfway between the two surfaces. */
    this.position = new Vec3();
    /** How deep the bodies overlap, in metres. */
    this.penetration = 0;
  }
}

/** Describes how two bodies touch. */
export class Contact {
  constructor() {
    this.bodyA = null;
    this.bodyB = null;
    /** Direction that pushes B away from A. */
    this.normal = new Vec3();
    this.points = [];
    this.pointCount = 0;
  }

  /** Prepares a used contact for a new pair. Contact points are kept and reused. */
  reset(bodyA, bodyB) {
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    this.pointCount = 0;
    return this;
  }

  /** Adds a point and returns it, so its position can be filled in. */
  addPoint(penetration) {
    if (this.pointCount === this.points.length) this.points.push(new ContactPoint());
    const point = this.points[this.pointCount++];
    point.penetration = penetration;
    return point;
  }
}
