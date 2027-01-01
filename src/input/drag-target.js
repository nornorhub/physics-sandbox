/**
 * Seen from just above the floor, one pixel can span many metres of it. So for every metre that
 * the pointer goes too low, the object comes at most this many metres closer.
 */
const MAX_SLIDE = 4;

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

  const tooLow = lowest - out.y;
  out.y = lowest;

  // On its way to the plane, the ray passes the lowest allowed height. Slide to that spot.
  // If the camera itself is lower than that, there's no such spot, so stay at this distance.
  if (ray.origin.y > lowest) {
    const { x, y, z } = ray.direction;
    const slide = Math.min(tooLow / -y, (MAX_SLIDE * tooLow) / Math.hypot(x, z));
    out.x -= x * slide;
    out.z -= z * slide;
  }
  return true;
}
