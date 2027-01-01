import * as THREE from 'three';
import { Vec3 } from '../engine/index.js';
import { findDragTarget } from './drag-target.js';
import { PointerInput } from './pointer.js';

/**
 * Lets the user pick up, drag and throw objects (design §8).
 */
export class GrabTool {
  #world;
  #renderer;
  #entities;
  #onSelect;
  /** The entity being held, or null. */
  #held = null;
  #grab = null;

  #raycaster = new THREE.Raycaster();
  #dragPlane = new THREE.Plane();
  /** The height of the held spot when the object rests on the floor. */
  #lowest = 0;
  #target = new THREE.Vector3();

  /**
   * @param {object} parts
   * @param {import('../engine/index.js').World} parts.world
   * @param {import('../render/renderer.js').Renderer} parts.renderer
   * @param {object} parts.entities Everything that can be grabbed.
   * @param {(entity: object | null) => void} parts.onSelect Called with the entity that the
   *   user touches, or null when they tap empty space.
   */
  constructor({ world, renderer, entities, onSelect }) {
    this.#world = world;
    this.#renderer = renderer;
    this.#entities = entities;
    this.#onSelect = onSelect;

    new PointerInput(renderer.webgl.domElement, {
      onPress: (position) => this.#press(position),
      onMove: (position) => this.#move(position),
      onRelease: () => this.release(),
      onTapEmpty: () => onSelect(null),
    });
  }

  /** Lets go of the held object, if any. Call this before removing objects. */
  release() {
    if (!this.#held) return;
    this.#held = null;
    this.#grab = null;
    this.#world.release();
    this.#renderer.setCameraControl(true);
  }

  #press(position) {
    this.#aim(position);
    const meshes = Array.from(this.#entities, (entity) => entity.mesh);
    const hit = this.#raycaster.intersectObjects(meshes, false)[0];
    if (!hit) return false;

    const entity = this.#entities.findByMesh(hit.object);
    const { body, mesh } = entity;
    if (body.isStatic) return false; // walls can't be moved
    this.#held = entity;

    // What you see is slightly behind the physics, so move the point along with the body.
    const point = hit.point.clone().sub(mesh.position).add(body.position);
    this.#grab = this.#world.grab(body, new Vec3(point.x, point.y, point.z));

    const facing = this.#renderer.camera.getWorldDirection(new THREE.Vector3());
    this.#dragPlane.setFromNormalAndCoplanarPoint(facing, point);
    this.#lowest = Math.min(point.y - body.aabb.min.y, point.y);

    this.#renderer.setCameraControl(false);
    this.#onSelect(entity);
    return true;
  }

  #move(position) {
    if (!this.#held) return;
    this.#aim(position);

    const target = this.#target;
    if (findDragTarget(this.#raycaster.ray, this.#dragPlane, this.#lowest, target)) {
      this.#grab.target.set(target.x, target.y, target.z);
    }
  }

  #aim({ x, y }) {
    this.#raycaster.setFromCamera(new THREE.Vector2(x, y), this.#renderer.camera);
  }
}
