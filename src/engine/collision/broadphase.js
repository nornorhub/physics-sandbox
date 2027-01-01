/** Pairs where neither body can move don't need checking. */
const isIdle = (body) => body.isStatic || body.sleeping;

/**
 * Finds every pair of bodies whose bounding boxes overlap, by comparing each body with every
 * other one. Too slow for many bodies, but easy to trust, so the tests compare the faster
 * version below with it.
 * @param {import('../body.js').RigidBody[]} bodies
 * @param {(a: object, b: object) => void} onPair
 */
export function findPairsBruteForce(bodies, onPair) {
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (isIdle(a) && isIdle(b)) continue;
      if (a.aabb.overlaps(b.aabb)) onPair(a, b);
    }
  }
}

/**
 * Finds the same pairs, but faster (design §5.2). It keeps the bodies sorted by their left
 * side. Going through them in that order, we can stop looking for partners as soon as a body
 * starts beyond the right side of the current one.
 */
export class SweepAndPrune {
  #sorted = [];

  add(body) {
    this.#sorted.push(body);
  }

  remove(body) {
    const index = this.#sorted.indexOf(body);
    if (index !== -1) this.#sorted.splice(index, 1);
  }

  /** @param {(a: object, b: object) => void} onPair */
  findPairs(onPair) {
    this.#sort();
    const bodies = this.#sorted;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      const right = a.aabb.max.x;
      const idle = isIdle(a);
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.aabb.min.x > right) break;
        if (idle && isIdle(b)) continue;
        if (a.aabb.overlaps(b.aabb)) onPair(a, b);
      }
    }
  }

  /** Insertion sort: very quick here, because the order hardly changes between steps. */
  #sort() {
    const bodies = this.#sorted;
    for (let i = 1; i < bodies.length; i++) {
      const body = bodies[i];
      const left = body.aabb.min.x;
      let j = i - 1;
      while (j >= 0 && bodies[j].aabb.min.x > left) {
        bodies[j + 1] = bodies[j];
        j--;
      }
      bodies[j + 1] = body;
    }
  }
}
