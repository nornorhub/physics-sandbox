import { Contact } from './collision/contact.js';
import { collide, isOrdered } from './collision/narrowphase/index.js';
import { Vec3 } from './math/vec3.js';
import { solveContact } from './solver/contact-solver.js';

const scratch = new Vec3();

/** Holds all the bodies and moves time forward (design §4 and §5.1). */
export class World {
  #nextId = 1;
  /** Used contacts, kept for the next step so new ones aren't created all the time. */
  #pool = [];

  /** @param {{ gravity?: Vec3 }} [options] */
  constructor({ gravity = new Vec3(0, -9.81, 0) } = {}) {
    /** In m/s². */
    this.gravity = gravity.clone();
    /** Use addBody and removeBody to change this list. */
    this.bodies = [];
    /** Everything that touched during the last step. Read-only. */
    this.contacts = [];
  }

  /** @param {import('./body.js').RigidBody} body */
  addBody(body) {
    if (this.bodies.includes(body)) throw new Error('The body is already in the world');
    body.id = this.#nextId++;
    this.bodies.push(body);
    return body;
  }

  /** @param {import('./body.js').RigidBody} body */
  removeBody(body) {
    const index = this.bodies.indexOf(body);
    if (index === -1) return;
    this.bodies.splice(index, 1);
    this.contacts = this.contacts.filter((c) => c.bodyA !== body && c.bodyB !== body);
  }

  /**
   * Moves the world forward in time. Always use the same `dt`, so that the same start
   * gives the same result on every device (NFR-6).
   * @param {number} dt In seconds.
   */
  step(dt) {
    for (const body of this.bodies) {
      body.prevPosition.copy(body.position);
      body.prevOrientation.copy(body.orientation);
      if (!body.isStatic) this.#integrateVelocity(body, dt);
    }

    this.#findContacts();
    for (const contact of this.contacts) solveContact(contact);

    for (const body of this.bodies) {
      if (body.isStatic) continue;
      // Speed was updated first, and the new speed is used here. This order ("semi-implicit
      // Euler") is what keeps the simulation from slowly gaining energy (design §5.1).
      body.position.addScaled(body.linearVelocity, dt);
      body.orientation.integrate(body.angularVelocity, dt);
      body.updateDerived();
    }
  }

  #integrateVelocity(body, dt) {
    body.linearVelocity.addScaled(this.gravity, dt).addScaled(body.force, body.invMass * dt);
    body.angularVelocity.addScaled(body.invInertiaWorld.transform(scratch.copy(body.torque)), dt);
    body.force.set(0, 0, 0);
    body.torque.set(0, 0, 0);
  }

  #findContacts() {
    this.#pool.push(...this.contacts);
    this.contacts.length = 0;

    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        if ((a.isStatic && b.isStatic) || !a.aabb.overlaps(b.aabb)) continue;

        const contact = this.#pool.pop() ?? new Contact();
        if (isOrdered(a, b)) contact.reset(a, b);
        else contact.reset(b, a);

        collide(contact);
        (contact.pointCount > 0 ? this.contacts : this.#pool).push(contact);
      }
    }
  }
}
