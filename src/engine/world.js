import { SweepAndPrune } from './collision/broadphase.js';
import { Contact } from './collision/contact.js';
import { collide, isOrdered } from './collision/narrowphase/index.js';
import { RigidBody } from './body.js';
import { Vec3 } from './math/vec3.js';
import { Sphere } from './shapes/sphere.js';
import { putRestingToSleep, updateIslands } from './sleeping.js';
import { Grab, MAX_FOLLOW_SPEED } from './solver/grab.js';
import { prepareContacts, solveContacts } from './solver/contact-solver.js';

/**
 * Faster objects could pass through each other between two steps (design §5.6), and very
 * fast spins can't be simulated accurately. In m/s and radians per second.
 */
const MAX_SPEED = 50;
const MAX_SPIN = 50;

/**
 * Each step is done in this many smaller ones. For the same amount of work, more small steps
 * keep tall stacks much steadier than more solver rounds do (design §5.1).
 */
const SUBSTEPS = 2;

const scratch = new Vec3();

/** Holds all the bodies and moves time forward (design §4 and §5.1). */
export class World {
  #nextId = 1;
  #stepCount = 0;
  /** Contacts by pair, so each step can continue from the one before. */
  #contactsByPair = new Map();
  /** The contacts that need solving: all except those between sleeping bodies. */
  #activeContacts = [];
  #broadphase = new SweepAndPrune();
  /** Used contacts, ready for new pairs. */
  #pool = [];
  #grab = null;
  #grabAnchor = new RigidBody({ shape: new Sphere(1), mass: 0 });

  /**
   * @param {object} [options]
   * @param {Vec3} [options.gravity]
   * @param {number} [options.iterations] More solver rounds make stacks firmer, but cost time.
   * @param {number} [options.airResistance] The share of their speed that objects lose per
   *   second. A little (0.3) lets tall, swaying towers come to rest.
   */
  constructor({ gravity = new Vec3(0, -9.81, 0), iterations = 8, airResistance = 0 } = {}) {
    /** In m/s². */
    this.gravity = gravity.clone();
    this.iterations = iterations;
    this.airResistance = airResistance;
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
    this.#broadphase.add(body);
    body.wake();
    return body;
  }

  /** @param {import('./body.js').RigidBody} body */
  removeBody(body) {
    const index = this.bodies.indexOf(body);
    if (index === -1) return;
    this.bodies.splice(index, 1);
    this.#broadphase.remove(body);
    if (this.#grab?.body === body) this.release();
    for (const contact of this.#contactsByPair.values()) {
      if (contact.bodyA !== body && contact.bodyB !== body) continue;
      // Whatever rested on this body must notice that it's gone.
      contact.bodyA.wake();
      contact.bodyB.wake();
      this.#contactsByPair.delete(contact.key);
    }
    this.contacts = this.contacts.filter((c) => c.bodyA !== body && c.bodyB !== body);
  }

  /**
   * Wakes everything up. Call this after changing gravity, friction or other settings, or
   * after moving a static body.
   */
  wakeAll() {
    for (const body of this.bodies) body.wake();
  }

  /**
   * Takes hold of a body. Move the `target` of the returned grab to drag it around.
   * Only one body can be held at a time.
   * @param {import('./body.js').RigidBody} body
   * @param {Vec3} point The spot to hold, in world space.
   */
  grab(body, point) {
    body.wake();
    this.#grab = new Grab(body, point, this.#grabAnchor);
    return this.#grab;
  }

  /** Lets go of the held body. It keeps its speed, which is what throws it. */
  release() {
    // When held by its edge, the body can swing faster than the spot that's being held.
    this.#grab?.body.linearVelocity.clampLength(MAX_FOLLOW_SPEED);
    this.#grab = null;
  }

  /**
   * Moves the world forward in time. Always use the same `dt`, so that the same start
   * gives the same result on every device (NFR-6).
   * @param {number} dt In seconds.
   */
  step(dt) {
    this.#grab?.body.wake(); // a held object never sleeps

    for (const body of this.bodies) {
      body.prevPosition.copy(body.position);
      body.prevOrientation.copy(body.orientation);
    }
    for (let i = 0; i < SUBSTEPS; i++) this.#substep(dt / SUBSTEPS);
    for (const body of this.bodies) {
      body.force.set(0, 0, 0);
      body.torque.set(0, 0, 0);
    }
  }

  #substep(dt) {
    this.#stepCount++;

    this.#broadphase.findPairs(this.#updateContact);
    this.#collectContacts();
    updateIslands(this.bodies, this.contacts);
    this.#collectActiveContacts();
    prepareContacts(this.#activeContacts);

    for (const body of this.bodies) {
      if (isAwake(body)) this.#updateVelocity(body, dt);
    }
    solveContacts(this.#activeContacts, dt, this.iterations, this.#grab);

    for (const body of this.bodies) {
      if (isAwake(body)) this.#updatePosition(body, dt);
    }
    putRestingToSleep(this.bodies, dt);
  }

  #updateVelocity(body, dt) {
    const keep = 1 - this.airResistance * dt;
    body.linearVelocity
      .scale(keep)
      .addScaled(this.gravity, dt)
      .addScaled(body.force, body.invMass * dt)
      .clampLength(MAX_SPEED);
    body.angularVelocity
      .scale(keep)
      .addScaled(body.invInertiaWorld.transform(scratch.copy(body.torque)), dt)
      .clampLength(MAX_SPIN);
  }

  #updatePosition(body, dt) {
    // Speed was updated first, and the new speed is used here. This order ("semi-implicit
    // Euler") is what keeps the simulation from slowly gaining energy (design §5.1).
    scratch.copy(body.linearVelocity).add(body.correctionVelocity);
    body.position.addScaled(scratch, dt);
    scratch.copy(body.angularVelocity).add(body.correctionSpin);
    body.orientation.integrate(scratch, dt);
    body.correctionVelocity.set(0, 0, 0);
    body.correctionSpin.set(0, 0, 0);
    body.updateDerived();
  }

  #updateContact = (a, b) => {
    if (!isOrdered(a, b)) {
      this.#updateContact(b, a);
      return;
    }

    const key = a.id * 2 ** 26 + b.id;
    let contact = this.#contactsByPair.get(key);
    if (!contact) {
      contact = (this.#pool.pop() ?? new Contact()).reset(a, b);
      contact.key = key;
      this.#contactsByPair.set(key, contact);
    }

    contact.beginUpdate();
    collide(contact);
    contact.endUpdate();
    contact.lastStep = this.#stepCount;
  };

  /**
   * Lists this step's contacts, and forgets pairs that are no longer close. Pairs that don't
   * move weren't checked, but still touch. Keeping them lets a stack wake up without a jolt.
   */
  #collectContacts() {
    this.contacts.length = 0;
    for (const contact of this.#contactsByPair.values()) {
      const wasChecked = contact.lastStep === this.#stepCount;
      const isIdle = !isAwake(contact.bodyA) && !isAwake(contact.bodyB);
      if (wasChecked || isIdle) {
        if (contact.pointCount > 0) this.contacts.push(contact);
      } else {
        if (contact.pointCount > 0) {
          // They were touching until now, so one may have been resting on the other.
          contact.bodyA.wake();
          contact.bodyB.wake();
        }
        this.#contactsByPair.delete(contact.key);
        this.#pool.push(contact);
      }
    }
  }

  #collectActiveContacts() {
    this.#activeContacts.length = 0;
    for (const contact of this.contacts) {
      if (isAwake(contact.bodyA) || isAwake(contact.bodyB)) this.#activeContacts.push(contact);
    }
  }
}

function isAwake(body) {
  return !body.isStatic && !body.sleeping;
}
