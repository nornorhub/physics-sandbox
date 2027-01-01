import { Vec3 } from '../math/vec3.js';

/** Slower hits than this don't bounce. Otherwise resting objects would never settle. In m/s. */
const BOUNCE_THRESHOLD = 1;

/** Overlap that is left alone, in metres, so that resting objects stay in contact. */
const SLOP = 0.005;

const relativeVelocity = new Vec3();

/**
 * Stops two bodies from moving into each other, and makes them bounce.
 * This first version ignores friction and spin. M2 replaces it with sequential impulses.
 * @param {import('../collision/contact.js').Contact} contact
 */
export function solveContact({ bodyA, bodyB, normal, points }) {
  const invMass = bodyA.invMass + bodyB.invMass;
  const speed = relativeVelocity.subVectors(bodyB.linearVelocity, bodyA.linearVelocity).dot(normal);

  if (speed < 0) {
    const restitution =
      speed < -BOUNCE_THRESHOLD ? Math.max(bodyA.restitution, bodyB.restitution) : 0;
    const impulse = (-(1 + restitution) * speed) / invMass;
    bodyA.linearVelocity.addScaled(normal, -impulse * bodyA.invMass);
    bodyB.linearVelocity.addScaled(normal, impulse * bodyB.invMass);
  }

  const correction = Math.max(points[0].penetration - SLOP, 0) / invMass;
  bodyA.position.addScaled(normal, -correction * bodyA.invMass);
  bodyB.position.addScaled(normal, correction * bodyB.invMass);
}
