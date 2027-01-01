/**
 * Works out where a held object should go (design §8).
 *
 * It normally follows the pointer across a plane that faces the camera, so it stays at the same
 * distance. Where that plane would take it below the floor, it slides along the floor instead.
 *
 * @param {import('three').Ray} ray From the camera, through the pointer.
 * @param {import('three').Plane} dragPlane Faces the camera, and goes through the held spot.
 * @param {number} lowest How low the held spot may go: its height when the object rests on
 *   the floor.
 * @param {import('three').Vector3} out
 * @returns {boolean} False if there's no such place.
 */
export function findDragTarget(ray, dragPlane, lowest, out) {
  if (!ray.intersectPlane(dragPlane, out)) return false;
  if (out.y >= lowest) return true;

  if (ray.origin.y > lowest) {
    // On its way to the plane, the ray passes the lowest allowed height. Stop there.
    const distance = (lowest - ray.origin.y) / ray.direction.y;
    ray.at(distance, out);
  } else {
    // The camera itself is lower than that, so the ray never passes it in front of us.
    out.y = lowest;
  }
  return true;
}
