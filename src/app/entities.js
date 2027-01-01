import { RigidBody } from '../engine/index.js';
import { createMesh, disposeMesh } from '../render/mesh-factory.js';

/**
 * Every object the user can play with. Each one is a physics body plus the mesh that shows
 * it. Adding and removing both here means neither can be left behind (design §7).
 */
export class Entities {
  #world;
  #scene;
  /** @type {Set<{ body: RigidBody, mesh: object }>} */
  #all = new Set();

  constructor(world, scene) {
    this.#world = world;
    this.#scene = scene;
  }

  get count() {
    return this.#all.size;
  }

  [Symbol.iterator]() {
    return this.#all.values();
  }

  /**
   * @param {object} bodyOptions Passed to RigidBody.
   * @param {number} color
   */
  spawn(bodyOptions, color) {
    const body = this.#world.addBody(new RigidBody(bodyOptions));
    const mesh = createMesh(body.shape, color);
    this.#scene.add(mesh);

    const entity = { body, mesh };
    this.#all.add(entity);
    return entity;
  }

  remove(entity) {
    if (!this.#all.delete(entity)) return;
    this.#world.removeBody(entity.body);
    this.#scene.remove(entity.mesh);
    disposeMesh(entity.mesh);
  }

  /** Finds the entity that a mesh belongs to. */
  findByMesh(mesh) {
    for (const entity of this.#all) if (entity.mesh === mesh) return entity;
    return null;
  }

  clear() {
    for (const entity of [...this.#all]) this.remove(entity);
  }
}
