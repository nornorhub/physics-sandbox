import { collidePlaneSphere } from './plane-sphere.js';
import { collideSphereSphere } from './sphere-sphere.js';

/** Shapes in a pair are always given in this order, so each pair needs only one function. */
const ORDER = { plane: 0, sphere: 1 };

const COLLIDERS = {
  plane: { sphere: collidePlaneSphere },
  sphere: { sphere: collideSphereSphere },
};

/** True if `a` must come before `b` in a contact. */
export function isOrdered(a, b) {
  const difference = ORDER[a.shape.type] - ORDER[b.shape.type];
  return difference === 0 ? a.id < b.id : difference < 0;
}

/**
 * Finds exactly where a contact's two bodies touch. Leaves `pointCount` at 0 if they don't,
 * or if this pair of shapes isn't supported yet.
 * @param {import('../contact.js').Contact} contact
 */
export function collide(contact) {
  COLLIDERS[contact.bodyA.shape.type]?.[contact.bodyB.shape.type]?.(contact);
}
