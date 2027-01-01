import { Vec3 } from '../../math/vec3.js';
import { CONTACT_MARGIN } from '../contact.js';

/**
 * Another axis must be better by this much before it's chosen over an earlier one.
 * Otherwise tiny movements would make the contact jump back and forth between two axes.
 */
const AXIS_PREFERENCE = 0.005;

/** An edge contact's feature id: this, plus which two edges touch. Above all face ids. */
const EDGE_ID = 1 << 20;

const delta = new Vec3();
const axis = new Vec3();
const axesA = [new Vec3(), new Vec3(), new Vec3()];
const axesB = [new Vec3(), new Vec3(), new Vec3()];

/** The best axis found so far. Separation is the gap between the boxes, negative if they overlap. */
const best = { kind: 0, i: 0, j: 0, separation: 0, normal: new Vec3() };
const FACE_A = 0;
const FACE_B = 1;
const EDGES = 2;

/**
 * Box against box, with the Separating Axis Theorem (design §5.3).
 *
 * If you can look at two boxes from some direction and see a gap, they don't touch. For boxes,
 * only 15 directions need checking: 3 faces of each box, and the 9 combinations of their edges.
 * If none shows a gap, the one with the least overlap tells us how the boxes touch.
 *
 * @param {import('../contact.js').Contact} contact
 */
export function collideBoxBox(contact) {
  const { bodyA, bodyB } = contact;
  delta.subVectors(bodyB.position, bodyA.position);
  for (let i = 0; i < 3; i++) {
    bodyA.rotation.getColumn(i, axesA[i]);
    bodyB.rotation.getColumn(i, axesB[i]);
  }

  best.kind = FACE_A;
  best.separation = -Infinity;
  for (let i = 0; i < 3; i++) {
    if (!testAxis(axis.copy(axesA[i]), FACE_A, i, 0, bodyA, bodyB)) return;
  }
  for (let i = 0; i < 3; i++) {
    if (!testAxis(axis.copy(axesB[i]), FACE_B, i, 0, bodyA, bodyB)) return;
  }
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      axis.crossVectors(axesA[i], axesB[j]);
      // Parallel edges give no direction, and the faces cover that case already.
      const length = axis.length();
      if (length < 1e-3) continue;
      if (!testAxis(axis.scale(1 / length), EDGES, i, j, bodyA, bodyB)) return;
    }
  }

  contact.normal.copy(best.normal);
  if (best.kind === EDGES) addEdgePoint(contact);
  else if (best.kind === FACE_A) addFacePoints(contact, bodyA, axesA, bodyB, axesB, 1);
  else addFacePoints(contact, bodyB, axesB, bodyA, axesA, -1);
}

/** Checks one direction. Returns false if it shows that the boxes don't touch. */
function testAxis(direction, kind, i, j, bodyA, bodyB) {
  const distance = direction.dot(delta);
  const separation =
    Math.abs(distance) -
    reach(bodyA.shape.halfExtents, axesA, direction) -
    reach(bodyB.shape.halfExtents, axesB, direction);
  if (separation > CONTACT_MARGIN) return false;

  // Between two pairs of edges, only the very best is right. The others don't really cross.
  const bothEdges = kind === EDGES && best.kind === EDGES;
  if (separation > best.separation + (bothEdges ? 0 : AXIS_PREFERENCE)) {
    best.kind = kind;
    best.i = i;
    best.j = j;
    best.separation = separation;
    best.normal.copy(direction).scale(distance < 0 ? -1 : 1); // always from A to B
  }
  return true;
}

/** How far a box sticks out from its centre in some direction. */
function reach(halfExtents, axes, direction) {
  return (
    halfExtents.x * Math.abs(axes[0].dot(direction)) +
    halfExtents.y * Math.abs(axes[1].dot(direction)) +
    halfExtents.z * Math.abs(axes[2].dot(direction))
  );
}

// ---- A face touches ------------------------------------------------------------------------

/**
 * A corner of the polygon being clipped. `edge` names the edge that starts at this corner:
 * 0 to 3 for the face's own edges, and 4 to 7 for edges made by clipping.
 */
class ClipVertex {
  position = new Vec3();
  edge = 0;
}

const createPolygon = () => Array.from({ length: 8 }, () => new ClipVertex());
let polygon = createPolygon();
let clipped = createPolygon();

const faceNormal = new Vec3();
const faceCenter = new Vec3();
const sideNormal = new Vec3();

/**
 * Finds the area where two faces meet. The reference face is the one whose direction was
 * chosen. We take the face of the other box that looks back at it, cut off whatever sticks out
 * past the reference face's sides, and keep the corners that touch.
 *
 * @param {number} direction 1 if the reference box is A, and -1 if it's B.
 */
function addFacePoints(contact, reference, referenceAxes, other, otherAxes, direction) {
  const axisIndex = best.i;
  const halfExtents = reference.shape.halfExtents;
  faceNormal.copy(best.normal).scale(direction);
  faceCenter.copy(reference.position).addScaled(faceNormal, halfExtents.getComponent(axisIndex));

  const otherFace = setOpposingFace(other, otherAxes);
  let count = 4;
  for (let side = 0; side < 4; side++) {
    const sideAxis = (axisIndex + 1 + (side >> 1)) % 3;
    sideNormal.copy(referenceAxes[sideAxis]).scale(side & 1 ? -1 : 1);
    const limit = sideNormal.dot(reference.position) + halfExtents.getComponent(sideAxis);
    count = clip(count, limit, side + 4);
  }

  const referenceFace =
    axisIndex + (referenceAxes[axisIndex].dot(faceNormal) < 0 ? 3 : 0) + (direction < 0 ? 6 : 0);
  const faces = (referenceFace * 6 + otherFace) * 64;
  for (let i = 0; i < count; i++) {
    const { position, edge } = polygon[i];
    const distance = faceNormal.dot(position) - faceNormal.dot(faceCenter);
    if (distance > CONTACT_MARGIN) continue;
    const previousEdge = polygon[(i + count - 1) % count].edge;
    contact
      .addPoint(-distance, faces + previousEdge * 8 + edge)
      .position.copy(position)
      .addScaled(faceNormal, -distance / 2);
  }
}

/** Fills `polygon` with the face of a box that looks most directly against `faceNormal`. */
function setOpposingFace({ position, shape: { halfExtents } }, axes) {
  let index = 0;
  let mostOpposed = 0;
  for (let i = 0; i < 3; i++) {
    const alignment = axes[i].dot(faceNormal);
    if (Math.abs(alignment) > Math.abs(mostOpposed)) {
      mostOpposed = alignment;
      index = i;
    }
  }
  const side = mostOpposed > 0 ? -1 : 1;
  const u = (index + 1) % 3;
  const v = (index + 2) % 3;
  for (let i = 0; i < 4; i++) {
    polygon[i].edge = i;
    polygon[i].position
      .copy(position)
      .addScaled(axes[index], side * halfExtents.getComponent(index))
      .addScaled(axes[u], (i === 0 || i === 3 ? -1 : 1) * halfExtents.getComponent(u))
      .addScaled(axes[v], (i < 2 ? -1 : 1) * halfExtents.getComponent(v));
  }
  return index + (side < 0 ? 3 : 0);
}

/**
 * Cuts off the part of `polygon` beyond a plane, one edge at a time (Sutherland–Hodgman).
 * The plane is given by `sideNormal` and `limit`. Returns the new number of corners.
 */
function clip(count, limit, newEdge) {
  let newCount = 0;
  for (let i = 0; i < count; i++) {
    const from = polygon[i];
    const to = polygon[(i + 1) % count];
    const fromDistance = sideNormal.dot(from.position) - limit;
    const toDistance = sideNormal.dot(to.position) - limit;

    if (fromDistance <= 0) {
      const vertex = clipped[newCount++];
      vertex.position.copy(from.position);
      vertex.edge = from.edge;
    }
    if (fromDistance <= 0 !== toDistance <= 0) {
      const vertex = clipped[newCount++];
      const t = fromDistance / (fromDistance - toDistance);
      vertex.position
        .copy(from.position)
        .scale(1 - t)
        .addScaled(to.position, t);
      // Going out, the next edge runs along the cut. Coming back in, we're on the old edge.
      vertex.edge = fromDistance <= 0 ? newEdge : from.edge;
    }
  }
  [polygon, clipped] = [clipped, polygon];
  return newCount;
}

// ---- Two edges touch -----------------------------------------------------------------------

const edgeA = new Vec3();
const edgeB = new Vec3();

/** Two crossing edges touch in one point, where they come closest to each other. */
function addEdgePoint(contact) {
  const { bodyA, bodyB, normal } = contact;
  const directionA = axesA[best.i];
  const directionB = axesB[best.j];
  const sidesA = setEdgeCenter(edgeA, bodyA, axesA, best.i, 1, normal);
  const sidesB = setEdgeCenter(edgeB, bodyB, axesB, best.j, -1, normal);

  // The closest points of two lines: where the line between them is at right angles to both.
  delta.subVectors(edgeB, edgeA);
  const alignment = directionA.dot(directionB);
  const alongA = delta.dot(directionA);
  const alongB = delta.dot(directionB);
  const scale = 1 / (1 - alignment * alignment);
  edgeA.addScaled(directionA, (alongA - alignment * alongB) * scale);
  edgeB.addScaled(directionB, (alignment * alongA - alongB) * scale);

  const id = EDGE_ID + ((best.i * 3 + best.j) * 8 + sidesA) * 8 + sidesB;
  contact.addPoint(-best.separation, id).position.copy(edgeA).add(edgeB).scale(0.5);
}

/**
 * Of the 4 edges along one axis, finds the one furthest in the direction of the normal (or
 * against it, if `sign` is -1). Puts its middle in `out`, and returns a number that names it.
 */
function setEdgeCenter(out, { position, shape: { halfExtents } }, axes, along, sign, normal) {
  out.copy(position);
  let sides = 0;
  for (let i = 0; i < 3; i++) {
    if (i === along) continue;
    const side = axes[i].dot(normal) * sign > 0 ? 1 : -1;
    out.addScaled(axes[i], side * halfExtents.getComponent(i));
    if (side > 0) sides |= 1 << i;
  }
  return sides;
}
