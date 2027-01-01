import { CONTACT_MARGIN } from './collision/contact.js';
import { AABB } from './math/aabb.js';
import { Mat3 } from './math/mat3.js';
import { Quat } from './math/quat.js';
import { Vec3 } from './math/vec3.js';

const scratch = new Vec3();

/**
 * An object that moves and spins without bending. A body with mass 0 is static: nothing
 * can move it, like the floor.
 */
export class RigidBody {
  /**
   * @param {object} options
   * @param {object} options.shape Sphere, Plane, …
   * @param {number} [options.mass] In kilograms. 0 makes the body static.
   * @param {Vec3} [options.position]
   * @param {Quat} [options.orientation]
   * @param {number} [options.restitution] Bounciness, from 0 (no bounce) to 1 (loses no speed).
   *   When two bodies hit each other, the bouncier one decides.
   * @param {number} [options.friction] Grip, from 0 (ice) to about 1 (rubber).
   */
  constructor({ shape, mass = 1, position, orientation, restitution = 0.5, friction = 0.5 }) {
    if (!(mass >= 0 && mass < Infinity)) throw new Error(`Invalid mass: ${mass}`);
    if (shape.type === 'plane' && mass !== 0) throw new Error('A plane must be static (mass 0)');

    /** Set by the world when the body is added. */
    this.id = 0;
    this.shape = shape;

    this.position = position ? position.clone() : new Vec3();
    this.orientation = orientation ? orientation.clone().normalize() : new Quat();
    this.linearVelocity = new Vec3();
    /** In radians per second. The direction is the axis the body turns around. */
    this.angularVelocity = new Vec3();

    /** Pushes and turns collected for the next step, then cleared. */
    this.force = new Vec3();
    this.torque = new Vec3();

    // Storing 1 / mass lets "can't be moved" be a plain 0 instead of infinity (design §2).
    this.mass = mass;
    this.invMass = mass === 0 ? 0 : 1 / mass;
    this.invInertiaLocal = new Vec3();
    if (mass > 0) {
      const inertia = shape.computeInertia(mass, scratch);
      this.invInertiaLocal.set(1 / inertia.x, 1 / inertia.y, 1 / inertia.z);
    }

    this.restitution = restitution;
    this.friction = friction;

    // Short-lived speeds that move overlapping bodies apart. Used by the solver.
    this.correctionVelocity = new Vec3();
    this.correctionSpin = new Vec3();

    // Worked out from the position and orientation by updateDerived().
    this.rotation = new Mat3();
    this.invInertiaWorld = new Mat3();
    this.aabb = new AABB();

    // Where the body was one step ago, so drawing can blend between steps (design §6).
    this.prevPosition = this.position.clone();
    this.prevOrientation = this.orientation.clone();

    this.updateDerived();
  }

  get isStatic() {
    return this.invMass === 0;
  }

  /** Makes sure the body takes part in the simulation. Does nothing until M6 adds sleeping. */
  wake() {}

  /** Call after changing the position or orientation by hand. The world does it every step. */
  updateDerived() {
    this.rotation.setFromQuat(this.orientation);
    this.invInertiaWorld.setRotatedDiagonal(this.rotation, this.invInertiaLocal);
    this.shape.computeAABB(this.position, this.rotation, this.aabb);
    this.aabb.expand(CONTACT_MARGIN / 2);
  }

  /**
   * Gives the body an instant kick at a point in the world. Off-centre kicks also make it spin.
   * @param {Vec3} impulse In kg·m/s.
   * @param {Vec3} point
   */
  applyImpulse(impulse, point) {
    this.linearVelocity.addScaled(impulse, this.invMass);
    scratch.subVectors(point, this.position).crossVectors(scratch, impulse);
    this.angularVelocity.add(this.invInertiaWorld.transform(scratch));
  }
}
