/**
 * Finds every pair of bodies whose bounding boxes overlap, by comparing each body with every
 * other one. Simple and easy to trust. M6 adds a faster version (design §5.2).
 * @param {import('../body.js').RigidBody[]} bodies
 * @param {(a: object, b: object) => void} onPair
 */
export function findPairsBruteForce(bodies, onPair) {
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.isStatic && b.isStatic) continue;
      if (a.aabb.overlaps(b.aabb)) onPair(a, b);
    }
  }
}
