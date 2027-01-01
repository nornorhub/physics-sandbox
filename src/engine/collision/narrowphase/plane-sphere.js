import { CONTACT_MARGIN } from '../contact.js';

/**
 * Plane (A) against sphere (B).
 * @param {import('../contact.js').Contact} contact
 */
export function collidePlaneSphere(contact) {
  const plane = contact.bodyA.shape;
  const sphere = contact.bodyB.shape;
  const center = contact.bodyB.position;

  const distance = plane.distanceTo(center);
  const penetration = sphere.radius - distance;
  if (penetration < -CONTACT_MARGIN) return;

  contact.normal.copy(plane.normal);
  contact
    .addPoint(penetration)
    .position.copy(center)
    .addScaled(plane.normal, -(sphere.radius + distance) / 2);
}
