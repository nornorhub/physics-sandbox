import { collideBoxBox } from './box-box.js';
import { collidePlaneBox } from './plane-box.js';
import { collidePlaneSphere } from './plane-sphere.js';
import { collideSphereBox } from './sphere-box.js';
import { collideSphereSphere } from './sphere-sphere.js';

/** Shapes in a pair are always given in this order, so each pair needs only one function. */
const ORDER = { plane: 0, sphere: 1, box: 2 };

const COLLIDERS = {
  plane: { sphere: collidePlaneSphere, box: collidePlaneBox },
  sphere: { sphere: collideSphereSphere, box: collideSphereBox },
  box: { box: collideBoxBox },
};

/** True if `a` must come before `b` in a contact. */
export function isOrdered(a, b) {
  const difference = ORDER[a.shape.type] - ORDER[b.shape.type];
  return difference === 0 ? a.id < b.id : difference < 0;
}

/**
 * Finds exactly where a contact's two bodies touch. Leaves `pointCount` at 0 if they don't.
 * @param {import('../contact.js').Contact} contact
 */
export function collide(contact) {
  COLLIDERS[contact.bodyA.shape.type][contact.bodyB.shape.type](contact);
}
