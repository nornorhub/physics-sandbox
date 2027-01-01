import { Vec3 } from '../../math/vec3.js';
import { CONTACT_MARGIN } from '../contact.js';

const center = new Vec3();
const closest = new Vec3();
const outward = new Vec3();

/**
 * Sphere (A) against box (B). Works along the box's own axes, where the closest point of the
 * box is simply the sphere's centre with each coordinate limited to the box's size.
 * @param {import('../contact.js').Contact} contact
 */
export function collideSphereBox(contact) {
  const { bodyA: sphere, bodyB: box } = contact;
  const { radius } = sphere.shape;
  const { halfExtents } = box.shape;

  box.rotation.transformTransposed(center.subVectors(sphere.position, box.position));
  for (let i = 0; i < 3; i++) {
    const limit = halfExtents.getComponent(i);
    closest.setComponent(i, Math.min(Math.max(center.getComponent(i), -limit), limit));
  }

  // From the box towards the sphere's centre.
  let distance = outward.subVectors(center, closest).length();
  if (distance > radius + CONTACT_MARGIN) return;

  if (distance > 1e-9) outward.scale(1 / distance);
  else distance = -leaveThroughNearestFace(halfExtents);

  const penetration = radius - distance;
  box.rotation.transform(outward);
  box.rotation.transform(closest).add(box.position);
  contact.normal.copy(outward).scale(-1);
  contact
    .addPoint(penetration)
    .position.copy(closest)
    .addScaled(outward, -penetration / 2);
}

/**
 * For when the sphere's centre is inside the box. Points `outward` to the nearest face, moves
 * `closest` onto that face, and returns how far away it is.
 */
function leaveThroughNearestFace(halfExtents) {
  let axis = 0;
  let depth = Infinity;
  for (let i = 0; i < 3; i++) {
    const depthHere = halfExtents.getComponent(i) - Math.abs(center.getComponent(i));
    if (depthHere < depth) {
      depth = depthHere;
      axis = i;
    }
  }
  const side = center.getComponent(axis) < 0 ? -1 : 1;
  outward.set(0, 0, 0).setComponent(axis, side);
  closest.setComponent(axis, side * halfExtents.getComponent(axis));
  return depth;
}
