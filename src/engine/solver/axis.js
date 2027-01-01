import { Vec3 } from '../math/vec3.js';

/**
 * One direction in which the solver can push two bodies, at a point they share.
 * The values are worked out once per step, to keep the solver's inner loop cheap.
 */
export class Axis {
  direction = new Vec3();
  /** How much a push in this direction turns each body: offset × direction. */
  turnA = new Vec3();
  turnB = new Vec3();
  /** The same, with each body's inertia applied: the change in spin per unit of push. */
  spinA = new Vec3();
  spinB = new Vec3();
  /** How heavy the two bodies feel in this direction at this point. */
  mass = 0;
  /** Total push so far this step, in kg·m/s. */
  impulse = 0;

  /** Call after setting `direction`. The offsets go from each body's centre to the point. */
  prepare(bodyA, bodyB, offsetA, offsetB) {
    this.turnA.crossVectors(offsetA, this.direction);
    this.turnB.crossVectors(offsetB, this.direction);
    bodyA.invInertiaWorld.transform(this.spinA.copy(this.turnA));
    bodyB.invInertiaWorld.transform(this.spinB.copy(this.turnB));
    this.mass =
      1 / (bodyA.invMass + bodyB.invMass + this.turnA.dot(this.spinA) + this.turnB.dot(this.spinB));
  }

  /** How fast B moves away from A along this axis, at the shared point. */
  speed(bodyA, bodyB) {
    return (
      this.direction.dot(bodyB.linearVelocity) -
      this.direction.dot(bodyA.linearVelocity) +
      this.turnB.dot(bodyB.angularVelocity) -
      this.turnA.dot(bodyA.angularVelocity)
    );
  }

  /** Pushes B along the axis, and A the opposite way. */
  push(bodyA, bodyB, impulse) {
    bodyA.linearVelocity.addScaled(this.direction, -impulse * bodyA.invMass);
    bodyA.angularVelocity.addScaled(this.spinA, -impulse);
    bodyB.linearVelocity.addScaled(this.direction, impulse * bodyB.invMass);
    bodyB.angularVelocity.addScaled(this.spinB, impulse);
  }
}
