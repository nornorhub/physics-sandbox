import { CONTACT_MARGIN } from '../contact.js';

/** @param {import('../contact.js').Contact} contact */
export function collideSphereSphere(contact) {
  const { bodyA, bodyB, normal } = contact;
  const radiusA = bodyA.shape.radius;
  const radiusB = bodyB.shape.radius;

  normal.subVectors(bodyB.position, bodyA.position);
  const distance = normal.length();
  const penetration = radiusA + radiusB - distance;
  if (penetration < -CONTACT_MARGIN) return;

  if (distance > 1e-9) normal.scale(1 / distance);
  else normal.set(0, 1, 0); // exactly the same spot, so any direction will do

  contact
    .addPoint(penetration)
    .position.copy(bodyA.position)
    .addScaled(normal, radiusA - penetration / 2);
}
