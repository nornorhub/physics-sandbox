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

  // The next two run tens of thousands of times per step. Writing out the sums, instead of
  // calling Vec3 methods, makes them faster and creates less garbage for the browser to clean up.

  /** How fast B moves away from A along this axis, at the shared point. */
  speed(bodyA, bodyB) {
    const { direction, turnA, turnB } = this;
    const moveA = bodyA.linearVelocity;
    const moveB = bodyB.linearVelocity;
    const spinA = bodyA.angularVelocity;
    const spinB = bodyB.angularVelocity;
    return (
      direction.x * (moveB.x - moveA.x) +
      direction.y * (moveB.y - moveA.y) +
      direction.z * (moveB.z - moveA.z) +
      (turnB.x * spinB.x + turnB.y * spinB.y + turnB.z * spinB.z) -
      (turnA.x * spinA.x + turnA.y * spinA.y + turnA.z * spinA.z)
    );
  }

  /** Pushes B along the axis, and A the opposite way. */
  push(bodyA, bodyB, impulse) {
    const { direction, spinA, spinB } = this;
    const a = impulse * bodyA.invMass;
    const b = impulse * bodyB.invMass;

    const moveA = bodyA.linearVelocity;
    moveA.x -= direction.x * a;
    moveA.y -= direction.y * a;
    moveA.z -= direction.z * a;
    const moveB = bodyB.linearVelocity;
    moveB.x += direction.x * b;
    moveB.y += direction.y * b;
    moveB.z += direction.z * b;

    const angularA = bodyA.angularVelocity;
    angularA.x -= spinA.x * impulse;
    angularA.y -= spinA.y * impulse;
    angularA.z -= spinA.z * impulse;
    const angularB = bodyB.angularVelocity;
    angularB.x += spinB.x * impulse;
    angularB.y += spinB.y * impulse;
    angularB.z += spinB.z * impulse;
  }
}
