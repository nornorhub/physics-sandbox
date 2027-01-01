import { Vec3 } from '../../math/vec3.js';
import { CONTACT_MARGIN } from '../contact.js';

const corner = new Vec3();

/**
 * Plane (A) against box (B). Every corner that touches the plane becomes a contact point:
 * one when the box stands on a corner, two on an edge, and four when it lies flat.
 * @param {import('../contact.js').Contact} contact
 */
export function collidePlaneBox(contact) {
  const plane = contact.bodyA.shape;
  const { shape: box, position, rotation } = contact.bodyB;
  contact.normal.copy(plane.normal);

  for (let i = 0; i < 8; i++) {
    rotation.transform(box.getCorner(i, corner)).add(position);
    const distance = plane.distanceTo(corner);
    if (distance > CONTACT_MARGIN) continue;
    contact
      .addPoint(-distance, i)
      .position.copy(corner)
      .addScaled(plane.normal, -distance / 2);
  }
}
