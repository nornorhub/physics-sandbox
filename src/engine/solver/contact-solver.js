import { Vec3 } from '../math/vec3.js';

/** Slower hits than this don't bounce. Otherwise resting objects would never settle. In m/s. */
const BOUNCE_THRESHOLD = 0.5;

/** Overlap that is left alone, in metres, so that resting objects stay in contact. */
const SLOP = 0.005;

/** The share of the remaining overlap that is undone in each step. */
const CORRECTION_RATE = 0.2;

/** Limit on how fast overlapping bodies are moved apart, in m/s, so they don't shoot away. */
const MAX_CORRECTION_SPEED = 3;

const offsetA = new Vec3();
const offsetB = new Vec3();
const scratch = new Vec3();
const spin = new Vec3();

/**
 * Gets contacts ready. Call this before gravity is added to the speeds: a bounce should give
 * back the speed an object arrived with. Including this step's gravity would make fully
 * bouncy objects jump higher every time.
 * @param {import('../collision/contact.js').Contact[]} contacts
 */
export function prepareContacts(contacts) {
  for (const contact of contacts) prepare(contact);
}

/**
 * Solves all contacts with sequential impulses (design §5.4): small pushes at every contact,
 * repeated several times. Each push slightly disturbs its neighbours, and with every round
 * the whole pile gets closer to an answer that suits all contacts at once.
 *
 * @param {import('../collision/contact.js').Contact[]} contacts
 * @param {number} dt
 * @param {number} iterations More rounds make stacks firmer, but cost more time.
 */
export function solveContacts(contacts, dt, iterations) {
  // Every contact must see the speeds from before any pushes, so this needs its own loop.
  for (const contact of contacts) setTargets(contact, dt);
  for (const contact of contacts) warmStart(contact);

  for (let i = 0; i < iterations; i++) {
    for (const contact of contacts) solve(contact);
  }
  for (let i = 0; i < iterations; i++) {
    for (const contact of contacts) correctOverlap(contact, dt);
  }
}

function prepare(contact) {
  const { bodyA, bodyB, normal } = contact;

  for (let i = 0; i < contact.pointCount; i++) {
    const point = contact.points[i];
    offsetA.subVectors(point.position, bodyA.position);
    offsetB.subVectors(point.position, bodyB.position);

    point.normal.direction.copy(normal);
    setTangents(normal, point.tangents[0].direction, point.tangents[1].direction);
    prepareAxis(point.normal, bodyA, bodyB);
    prepareAxis(point.tangents[0], bodyA, bodyB);
    prepareAxis(point.tangents[1], bodyA, bodyB);
    point.correctionImpulse = 0;
    point.arrivalSpeed = -speedAlong(point.normal, bodyA, bodyB);
  }
}

/** Decides for each point whether the bodies bounce, stop, or may still close a gap. */
function setTargets({ bodyA, bodyB, points, pointCount }, dt) {
  const restitution = Math.max(bodyA.restitution, bodyB.restitution);

  for (let i = 0; i < pointCount; i++) {
    const point = points[i];
    const gap = Math.max(-point.penetration, 0);
    const willTouch = -speedAlong(point.normal, bodyA, bodyB) * dt >= gap;
    const bounces = willTouch && point.arrivalSpeed > BOUNCE_THRESHOLD;
    // Across a gap, they may approach just fast enough to close it in this step.
    point.targetSpeed = bounces ? restitution * point.arrivalSpeed : -gap / dt;
  }
}

/** Fills in an axis whose direction is already set, using offsetA and offsetB. */
function prepareAxis(axis, bodyA, bodyB) {
  axis.turnA.crossVectors(offsetA, axis.direction);
  axis.turnB.crossVectors(offsetB, axis.direction);
  bodyA.invInertiaWorld.transform(axis.spinA.copy(axis.turnA));
  bodyB.invInertiaWorld.transform(axis.spinB.copy(axis.turnB));
  axis.mass =
    1 / (bodyA.invMass + bodyB.invMass + axis.turnA.dot(axis.spinA) + axis.turnB.dot(axis.spinB));
}

/** Picks two directions along the surface. The same normal always gives the same two. */
function setTangents(normal, tangent1, tangent2) {
  if (Math.abs(normal.x) > 0.57) tangent1.set(normal.y, -normal.x, 0);
  else tangent1.set(0, normal.z, -normal.y);
  tangent1.normalize();
  tangent2.crossVectors(normal, tangent1);
}

/** How fast B moves away from A along an axis, at the contact point. */
function speedAlong(axis, bodyA, bodyB) {
  return (
    axis.direction.dot(bodyB.linearVelocity) -
    axis.direction.dot(bodyA.linearVelocity) +
    axis.turnB.dot(bodyB.angularVelocity) -
    axis.turnA.dot(bodyA.angularVelocity)
  );
}

/** Pushes B along the axis, and A the opposite way. */
function push(axis, bodyA, bodyB, impulse) {
  bodyA.linearVelocity.addScaled(axis.direction, -impulse * bodyA.invMass);
  bodyA.angularVelocity.addScaled(axis.spinA, -impulse);
  bodyB.linearVelocity.addScaled(axis.direction, impulse * bodyB.invMass);
  bodyB.angularVelocity.addScaled(axis.spinB, impulse);
}

function twist(bodyA, bodyB, impulse) {
  bodyA.angularVelocity.sub(bodyA.invInertiaWorld.transform(scratch.copy(impulse)));
  bodyB.angularVelocity.add(bodyB.invInertiaWorld.transform(scratch.copy(impulse)));
}

function warmStart({ bodyA, bodyB, points, pointCount, rollingImpulse }) {
  for (let i = 0; i < pointCount; i++) {
    const { normal, tangents } = points[i];
    push(normal, bodyA, bodyB, normal.impulse);
    push(tangents[0], bodyA, bodyB, tangents[0].impulse);
    push(tangents[1], bodyA, bodyB, tangents[1].impulse);
  }
  twist(bodyA, bodyB, rollingImpulse);
}

function solve(contact) {
  const { bodyA, bodyB, points, pointCount } = contact;
  const friction = Math.sqrt(bodyA.friction * bodyB.friction);

  for (let i = 0; i < pointCount; i++) {
    const { normal, tangents } = points[i];
    solveFriction(tangents, friction * normal.impulse, bodyA, bodyB);

    // The total may shrink, but never below zero: contacts push, they don't pull.
    const before = normal.impulse;
    const change = normal.mass * (points[i].targetSpeed - speedAlong(normal, bodyA, bodyB));
    normal.impulse = Math.max(before + change, 0);
    push(normal, bodyA, bodyB, normal.impulse - before);
  }

  solveRolling(contact);
}

/** Resists sliding, up to a limit that grows with how hard the surfaces press together. */
function solveFriction([t1, t2], limit, bodyA, bodyB) {
  const before1 = t1.impulse;
  const before2 = t2.impulse;
  t1.impulse -= t1.mass * speedAlong(t1, bodyA, bodyB);
  t2.impulse -= t2.mass * speedAlong(t2, bodyA, bodyB);

  const total = Math.hypot(t1.impulse, t2.impulse);
  if (total > limit) {
    t1.impulse *= limit / total;
    t2.impulse *= limit / total;
  }
  push(t1, bodyA, bodyB, t1.impulse - before1);
  push(t2, bodyA, bodyB, t2.impulse - before2);
}

/**
 * Slows rolling. A perfectly round, perfectly hard ball would roll forever. Real ones don't,
 * because they and the ground give way a little.
 */
function solveRolling({ bodyA, bodyB, points, pointCount, rollingImpulse }) {
  const resistance = Math.max(bodyA.shape.rollingResistance, bodyB.shape.rollingResistance);
  if (resistance === 0) return;

  let pressure = 0;
  for (let i = 0; i < pointCount; i++) pressure += points[i].normal.impulse;

  spin.subVectors(bodyB.angularVelocity, bodyA.angularVelocity);
  const speed = spin.length();
  const before = offsetA.copy(rollingImpulse);
  if (speed > 1e-9) {
    spin.scale(1 / speed);
    const invInertia =
      bodyA.invInertiaWorld.transform(scratch.copy(spin)).dot(spin) +
      bodyB.invInertiaWorld.transform(scratch.copy(spin)).dot(spin);
    rollingImpulse.addScaled(spin, -speed / invInertia);
  }
  rollingImpulse.clampLength(resistance * pressure);
  twist(bodyA, bodyB, offsetB.subVectors(rollingImpulse, before));
}

/**
 * Moves overlapping bodies apart. This uses separate speeds that only last for one step.
 * Adding them to the real speeds would make objects jump out of each other.
 */
function correctOverlap({ bodyA, bodyB, points, pointCount }, dt) {
  for (let i = 0; i < pointCount; i++) {
    const { normal: axis, penetration } = points[i];
    if (penetration <= SLOP) continue;

    // Bodies that already move apart, such as after a bounce, need less help or none.
    // Lifting them as well would give them extra height, and so extra energy.
    const separating = Math.max(speedAlong(axis, bodyA, bodyB), 0);
    const wanted =
      Math.min(((penetration - SLOP) * CORRECTION_RATE) / dt, MAX_CORRECTION_SPEED) - separating;
    const speed =
      axis.direction.dot(bodyB.correctionVelocity) -
      axis.direction.dot(bodyA.correctionVelocity) +
      axis.turnB.dot(bodyB.correctionSpin) -
      axis.turnA.dot(bodyA.correctionSpin);

    const before = points[i].correctionImpulse;
    points[i].correctionImpulse = Math.max(before + axis.mass * (wanted - speed), 0);
    const change = points[i].correctionImpulse - before;

    bodyA.correctionVelocity.addScaled(axis.direction, -change * bodyA.invMass);
    bodyA.correctionSpin.addScaled(axis.spinA, -change);
    bodyB.correctionVelocity.addScaled(axis.direction, change * bodyB.invMass);
    bodyB.correctionSpin.addScaled(axis.spinB, change);
  }
}
