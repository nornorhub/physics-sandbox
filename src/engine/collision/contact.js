import { Vec3 } from '../math/vec3.js';

/**
 * Surfaces closer than this already count as a contact, in metres. The solver lets them
 * close the gap but no more, so objects land gently instead of first sinking in.
 */
export const CONTACT_MARGIN = 0.02;

/**
 * One direction in which the solver can push two bodies at a contact point.
 * The values are worked out once per step, to keep the solver's inner loop cheap.
 */
class Axis {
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
}

/** One spot where two bodies touch, or almost touch. */
export class ContactPoint {
  /** World position, halfway between the two surfaces. */
  position = new Vec3();
  /** How deep the bodies overlap, in metres. Negative means there's still a gap. */
  penetration = 0;
  /** Names the part of the shapes that touches, to recognise the same point next step. */
  featureId = 0;

  // Used by the solver.
  normal = new Axis();
  /** Two directions along the surface, for friction. */
  tangents = [new Axis(), new Axis()];
  /** How fast the bodies were closing in on each other when they met. */
  arrivalSpeed = 0;
  /** The speed along the normal that the solver aims for. */
  targetSpeed = 0;
  /** Total push so far to undo overlap. Kept apart from real pushes, so it adds no energy. */
  correctionImpulse = 0;
}

/** Describes how two bodies touch. */
export class Contact {
  bodyA = null;
  bodyB = null;
  /** Direction that pushes B away from A. */
  normal = new Vec3();
  points = [];
  pointCount = 0;
  /** Total twist so far that slows rolling. */
  rollingImpulse = new Vec3();
  /** The last step in which this pair was found. Used by the world. */
  lastStep = 0;

  #previousPoints = [];
  #previousCount = 0;

  /** Prepares for a new pair. Contacts and their points are reused, so memory isn't wasted. */
  reset(bodyA, bodyB) {
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    this.pointCount = 0;
    this.rollingImpulse.set(0, 0, 0);
    return this;
  }

  /** Starts a new step: remembers the old points, and makes room for new ones. */
  beginUpdate() {
    const points = this.#previousPoints;
    this.#previousPoints = this.points;
    this.#previousCount = this.pointCount;
    this.points = points;
    this.pointCount = 0;
  }

  /** Adds a point and returns it, so its position can be filled in. */
  addPoint(penetration, featureId = 0) {
    if (this.pointCount === this.points.length) this.points.push(new ContactPoint());
    const point = this.points[this.pointCount++];
    point.penetration = penetration;
    point.featureId = featureId;
    return point;
  }

  /**
   * Gives each point the pushes it ended with last step. Little changes between steps, so
   * that's a good first guess ("warm starting", design §5.4). It's what keeps stacks still.
   */
  endUpdate() {
    for (let i = 0; i < this.pointCount; i++) {
      const point = this.points[i];
      let old = null;
      for (let j = 0; j < this.#previousCount && !old; j++) {
        if (this.#previousPoints[j].featureId === point.featureId) old = this.#previousPoints[j];
      }
      point.normal.impulse = old ? old.normal.impulse : 0;
      point.tangents[0].impulse = old ? old.tangents[0].impulse : 0;
      point.tangents[1].impulse = old ? old.tangents[1].impulse : 0;
    }
  }
}
