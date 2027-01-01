import * as THREE from 'three';

const COLORS = {
  box: new THREE.Color(0x7a8a99),
  contact: new THREE.Color(0xd81e3a),
  velocity: new THREE.Color(0x1467d6),
};

const NORMAL_LENGTH = 0.5;
const CROSS_SIZE = 0.06;
/** Arrows show where a body will be after this many seconds. */
const VELOCITY_SCALE = 0.2;

const start = new THREE.Vector3();
const end = new THREE.Vector3();

/**
 * Shows what the engine is doing (FR-22): bounding boxes in grey, contact points and their
 * normals in red, and speeds in blue.
 */
export class DebugDraw {
  #lines;
  #positions = [];
  #colors = [];

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    const material = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false });
    this.#lines = new THREE.LineSegments(new THREE.BufferGeometry(), material);
    this.#lines.frustumCulled = false; // the lines move, so old bounds would hide them
    this.#lines.renderOrder = 1; // on top of everything
    this.#lines.visible = false;
    scene.add(this.#lines);
  }

  get visible() {
    return this.#lines.visible;
  }

  set visible(visible) {
    this.#lines.visible = visible;
  }

  /** Call once per frame. @param {import('../engine/index.js').World} world */
  update(world) {
    if (!this.visible) return;
    this.#positions.length = 0;
    this.#colors.length = 0;

    for (const body of world.bodies) {
      if (body.isStatic) continue;
      this.#addBox(body.aabb);
      start.copy(body.position);
      end.copy(start).addScaledVector(body.linearVelocity, VELOCITY_SCALE);
      this.#addLine(start, end, COLORS.velocity);
    }
    for (const contact of world.contacts) {
      for (let i = 0; i < contact.pointCount; i++) {
        this.#addContact(contact.points[i].position, contact.normal);
      }
    }
    this.#upload();
  }

  #addContact(position, normal) {
    for (const axis of ['x', 'y', 'z']) {
      start.copy(position);
      end.copy(position);
      start[axis] -= CROSS_SIZE;
      end[axis] += CROSS_SIZE;
      this.#addLine(start, end, COLORS.contact);
    }
    start.copy(position);
    end.copy(position).addScaledVector(normal, NORMAL_LENGTH);
    this.#addLine(start, end, COLORS.contact);
  }

  /** Draws the 12 edges: 4 along each axis. */
  #addBox({ min, max }) {
    for (const [along, side1, side2] of ['xyz', 'yzx', 'zxy']) {
      for (let corner = 0; corner < 4; corner++) {
        start[along] = min[along];
        end[along] = max[along];
        start[side1] = end[side1] = corner & 1 ? max[side1] : min[side1];
        start[side2] = end[side2] = corner & 2 ? max[side2] : min[side2];
        this.#addLine(start, end, COLORS.box);
      }
    }
  }

  #addLine(from, to, color) {
    this.#positions.push(from.x, from.y, from.z, to.x, to.y, to.z);
    this.#colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }

  #upload() {
    const { geometry } = this.#lines;
    const count = this.#positions.length / 3;
    if (!geometry.attributes.position || geometry.attributes.position.count < count) {
      // Out of room, so make twice as much as needed. dispose() frees the old memory.
      geometry.dispose();
      geometry.setAttribute('position', createBuffer(count * 2));
      geometry.setAttribute('color', createBuffer(count * 2));
    }
    geometry.attributes.position.array.set(this.#positions);
    geometry.attributes.color.array.set(this.#colors);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.setDrawRange(0, count);
  }
}

function createBuffer(count) {
  const buffer = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  return buffer.setUsage(THREE.DynamicDrawUsage);
}
