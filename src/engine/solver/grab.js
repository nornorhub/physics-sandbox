import { Vec3 } from '../math/vec3.js';
import { Axis } from './axis.js';

/** How quickly the object catches up: the share of the distance it covers per second. */
const FOLLOW_RATE = 15;

/** The fastest a held object moves, in m/s. This also limits how hard you can throw. */
export const MAX_FOLLOW_SPEED = 14;

/** The strongest pull, as an acceleration in m/s². Light and heavy objects feel the same. */
const MAX_PULL = 300;

/** How quickly a held object stops spinning and swinging. Higher is quicker. */
const SPIN_DAMPING = 20;

/** The anchor is pulled at its centre. It's static, so that makes no difference. */
const ZERO = new Vec3();

/**
 * Pulls one spot of a body towards a target, like an elastic string (design §8). It's solved
 * together with the contacts, so a held object still bumps into others.
 */
export class Grab {
  /** Where to pull to, in world space. Change this to move the object. */
  target = new Vec3();

  #localPoint = new Vec3();
  #offset = new Vec3();
  #axes = [new Axis(), new Axis(), new Axis()];
  #targetVelocity = new Vec3();
  #maxImpulse = 0;
  #anchor;

  /**
   * @param {import('../body.js').RigidBody} body
   * @param {Vec3} point The spot to hold, in world space.
   * @param {import('../body.js').RigidBody} anchor A static body, used as the other end.
   */
  constructor(body, point, anchor) {
    this.body = body;
    this.target.copy(point);
    this.#anchor = anchor;
    this.#localPoint.subVectors(point, body.position);
    body.rotation.transformTransposed(this.#localPoint);
    this.#axes[0].direction.set(1, 0, 0);
    this.#axes[1].direction.set(0, 1, 0);
    this.#axes[2].direction.set(0, 0, 1);
  }

  /** @param {number} dt */
  prepare(dt) {
    const { body } = this;
    body.rotation.transform(this.#offset.copy(this.#localPoint));
    for (const axis of this.#axes) {
      axis.prepare(this.#anchor, body, ZERO, this.#offset);
      axis.impulse = 0;
    }

    this.#targetVelocity
      .subVectors(this.target, body.position)
      .sub(this.#offset)
      .scale(FOLLOW_RATE)
      .clampLength(MAX_FOLLOW_SPEED);
    this.#maxImpulse = body.mass * MAX_PULL * dt;
    body.angularVelocity.scale(Math.exp(-SPIN_DAMPING * dt));
  }

  solve() {
    for (let i = 0; i < 3; i++) {
      const axis = this.#axes[i];
      const before = axis.impulse;
      const missing = this.#targetVelocity.getComponent(i) - axis.speed(this.#anchor, this.body);
      const total = before + axis.mass * missing;
      axis.impulse = Math.min(Math.max(total, -this.#maxImpulse), this.#maxImpulse);
      axis.push(this.#anchor, this.body, axis.impulse - before);
    }
  }
}
