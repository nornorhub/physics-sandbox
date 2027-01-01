// Bodies that have come to rest are put to sleep, so they cost almost no time (design §5.5).
//
// This happens per island: a group of bodies that touch each other, directly or through
// others. If one box of a tower moves, the others may have to move too, so a whole island
// sleeps and wakes together. Static bodies, such as the floor, don't join islands.

/** Slower than this counts as resting, in m/s and radians per second. */
const REST_SPEED = 0.06;
const REST_SPIN = 0.1;

/** An island must rest for this long before it falls asleep, in seconds. */
const TIME_TO_SLEEP = 0.5;

/**
 * Finds the islands, and wakes every island with at least one body that's awake.
 * @param {import('./body.js').RigidBody[]} bodies
 * @param {import('./collision/contact.js').Contact[]} contacts
 */
export function updateIslands(bodies, contacts) {
  for (const body of bodies) body.islandParent = body;

  for (const { bodyA, bodyB } of contacts) {
    if (bodyA.isStatic || bodyB.isStatic) continue;
    const rootA = findRoot(bodyA);
    const rootB = findRoot(bodyB);
    if (rootA !== rootB) rootB.islandParent = rootA;
  }

  for (const body of bodies) body.islandFlag = false; // true if the island has an awake body
  for (const body of bodies) {
    if (!body.isStatic && !body.sleeping) findRoot(body).islandFlag = true;
  }
  for (const body of bodies) {
    if (body.sleeping && findRoot(body).islandFlag) body.wake();
  }
}

/**
 * Puts islands to sleep that have been resting long enough. Uses the islands from the last
 * `updateIslands` call.
 * @param {import('./body.js').RigidBody[]} bodies
 * @param {number} dt
 */
export function putRestingToSleep(bodies, dt) {
  for (const body of bodies) body.islandFlag = true; // true while everyone in it is resting
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    const isResting =
      body.linearVelocity.lengthSq() < REST_SPEED ** 2 &&
      body.angularVelocity.lengthSq() < REST_SPIN ** 2;
    body.restTime = isResting ? body.restTime + dt : 0;
    if (body.restTime < TIME_TO_SLEEP) findRoot(body).islandFlag = false;
  }
  for (const body of bodies) {
    if (!body.isStatic && !body.sleeping && findRoot(body).islandFlag) body.sleep();
  }
}

/** Every island has one body that stands for it. Follows the links from any member to it. */
function findRoot(body) {
  while (body.islandParent !== body) {
    body.islandParent = body.islandParent.islandParent; // a shortcut for next time
    body = body.islandParent;
  }
  return body;
}
