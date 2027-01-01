import { Vec3 } from '../math/vec3.js';

/** Slower hits than this don't bounce. Otherwise resting objects would never settle. In m/s. */
const BOUNCE_THRESHOLD = 0.5;

/**
 * When bodies already move apart faster than this, in m/s, last step's push isn't repeated.
 * Repeating the big push of an impact, right after the bounce, would add energy.
 */
const SEPARATING_SPEED = 0.5;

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
 * @param {import('./grab.js').Grab | null} grab What the user is holding.
 */
export function solveContacts(contacts, dt, iterations, grab) {
  // Every contact must see the speeds from before any pushes, so this needs its own loop.
  for (const contact of contacts) setTargets(contact, dt);
  for (const contact of contacts) warmStart(contact);
  grab?.prepare(dt);

  for (let i = 0; i < iterations; i++) {
    grab?.solve(); // before the contacts, so that walls and floors win from the pull
    // Going back and forth lets pushes travel through a stack quickly in both directions.
    if (i % 2 === 0) {
      for (let j = 0; j < contacts.length; j++) solve(contacts[j]);
    } else {
      for (let j = contacts.length - 1; j >= 0; j--) solve(contacts[j]);
    }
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
    point.normal.prepare(bodyA, bodyB, offsetA, offsetB);
    point.tangents[0].prepare(bodyA, bodyB, offsetA, offsetB);
    point.tangents[1].prepare(bodyA, bodyB, offsetA, offsetB);
    point.correctionImpulse = 0;
    point.arrivalSpeed = -point.normal.speed(bodyA, bodyB);
    if (point.arrivalSpeed < -SEPARATING_SPEED) {
      point.normal.impulse = 0;
      point.tangents[0].impulse = 0;
      point.tangents[1].impulse = 0;
    }
  }
}

/** Decides for each point whether the bodies bounce, stop, or may still close a gap. */
function setTargets({ bodyA, bodyB, points, pointCount }, dt) {
  const restitution = Math.max(bodyA.restitution, bodyB.restitution);

  for (let i = 0; i < pointCount; i++) {
    const point = points[i];
    const gap = Math.max(-point.penetration, 0);
    const willTouch = -point.normal.speed(bodyA, bodyB) * dt >= gap;
    const bounces = willTouch && point.arrivalSpeed > BOUNCE_THRESHOLD;
    // Across a gap, they may approach just fast enough to close it in this step.
    point.targetSpeed = bounces ? restitution * point.arrivalSpeed : -gap / dt;
  }
}

/** Picks two directions along the surface. The same normal always gives the same two. */
function setTangents(normal, tangent1, tangent2) {
  if (Math.abs(normal.x) > 0.57) tangent1.set(normal.y, -normal.x, 0);
  else tangent1.set(0, normal.z, -normal.y);
  tangent1.normalize();
  tangent2.crossVectors(normal, tangent1);
}

function twist(bodyA, bodyB, impulse) {
  bodyA.angularVelocity.sub(bodyA.invInertiaWorld.transform(scratch.copy(impulse)));
  bodyB.angularVelocity.add(bodyB.invInertiaWorld.transform(scratch.copy(impulse)));
}

function warmStart({ bodyA, bodyB, points, pointCount, rollingImpulse }) {
  for (let i = 0; i < pointCount; i++) {
    const { normal, tangents } = points[i];
    normal.push(bodyA, bodyB, normal.impulse);
    tangents[0].push(bodyA, bodyB, tangents[0].impulse);
    tangents[1].push(bodyA, bodyB, tangents[1].impulse);
  }
  twist(bodyA, bodyB, rollingImpulse);
}

function solve(contact) {
  const { bodyA, bodyB, points, pointCount } = contact;
  const friction = Math.sqrt(bodyA.friction * bodyB.friction);

  for (let i = 0; i < pointCount; i++) {
    const { normal, tangents } = points[i];
    solveFriction(tangents, friction * normal.impulse, bodyA, bodyB);
  }

  // The points of one contact affect each other a lot. Solving them in order always favours
  // the last one, which makes towers sway. Going there and back evens that out.
  for (let i = 0; i < pointCount; i++) solveNormal(points[i], bodyA, bodyB);
  for (let i = pointCount - 2; i >= 0; i--) solveNormal(points[i], bodyA, bodyB);

  solveRolling(contact);
}

/** Stops the bodies from moving into each other at one point, or makes them bounce. */
function solveNormal({ normal, targetSpeed }, bodyA, bodyB) {
  // The total may shrink, but never below zero: contacts push, they don't pull.
  const before = normal.impulse;
  const change = normal.mass * (targetSpeed - normal.speed(bodyA, bodyB));
  normal.impulse = Math.max(before + change, 0);
  normal.push(bodyA, bodyB, normal.impulse - before);
}

/** Resists sliding, up to a limit that grows with how hard the surfaces press together. */
function solveFriction(tangents, limit, bodyA, bodyB) {
  const t1 = tangents[0];
  const t2 = tangents[1];
  const before1 = t1.impulse;
  const before2 = t2.impulse;
  t1.impulse -= t1.mass * t1.speed(bodyA, bodyB);
  t2.impulse -= t2.mass * t2.speed(bodyA, bodyB);

  const total = Math.sqrt(t1.impulse * t1.impulse + t2.impulse * t2.impulse);
  if (total > limit) {
    t1.impulse *= limit / total;
    t2.impulse *= limit / total;
  }
  t1.push(bodyA, bodyB, t1.impulse - before1);
  t2.push(bodyA, bodyB, t2.impulse - before2);
}

/**
 * Slows rolling. A perfectly round, perfectly hard ball would roll forever. Real ones don't,
 * because they and the ground give way a little.
 */
function solveRolling({ bodyA, bodyB, points, pointCount, rollingImpulse }) {
  const a = bodyA.shape.rollingResistance;
  const b = bodyB.shape.rollingResistance;
  // Use the smaller ball's value. Otherwise small balls would stick to big ones.
  const resistance = a && b ? Math.min(a, b) : a || b;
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
    const separating = Math.max(axis.speed(bodyA, bodyB), 0);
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
