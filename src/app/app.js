import { Box, Plane, Quat, RigidBody, Sphere, Vec3, World } from '../engine/index.js';
import { GrabTool } from '../input/grab-tool.js';
import { DebugDraw } from '../render/debug-draw.js';
import { setOutlined } from '../render/mesh-factory.js';
import { Renderer } from '../render/renderer.js';
import { Stats } from '../ui/stats.js';
import { Toolbar } from '../ui/toolbar.js';
import { Entities } from './entities.js';
import { Loop } from './loop.js';

const COLORS = [0xe8633a, 0xf2b134, 0x4fb286, 0x3a86c8, 0x8e6bbf, 0xe0567f];

/** Objects this far from the centre are removed. Fog has hidden them long before. In m. */
const WORLD_RADIUS = 100;

/** Creates all the parts of the sandbox and connects them (design §1). */
export class App {
  /** The entity the user touched last, or null. */
  #selected = null;

  /** @param {HTMLElement} container */
  constructor(container) {
    // Phones are slower, so their solver does fewer rounds (NFR-2).
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    this.world = new World({ iterations: isTouchDevice ? 5 : 8, airResistance: 0.3 });
    this.world.addBody(
      new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)), mass: 0, restitution: 0 }),
    );

    this.renderer = new Renderer(container);
    this.entities = new Entities(this.world, this.renderer.scene);
    this.debugDraw = new DebugDraw(this.renderer.scene);
    this.stats = new Stats(container);

    this.loop = new Loop({
      step: (dt) => {
        this.world.step(dt);
        this.#removeStrays();
      },
      render: (alpha, frameTime) => {
        this.renderer.sync(this.entities, alpha);
        this.debugDraw.update(this.world);
        this.renderer.render(frameTime);
        this.stats.update(frameTime, this.entities.count);
      },
    });

    this.grabTool = new GrabTool({
      world: this.world,
      renderer: this.renderer,
      entities: this.entities,
      onSelect: (entity) => this.select(entity),
    });

    this.toolbar = new Toolbar(container, {
      onSphere: () => this.spawn(new Sphere(0.5)),
      onBox: () => this.spawn(new Box(new Vec3(0.5, 0.5, 0.5))),
      onDelete: () => this.deleteSelected(),
      onClear: () => this.clear(),
      onPause: () => this.togglePause(),
      onStep: () => this.loop.stepOnce(),
      onReset: () => this.reset(),
      onDebug: () => this.toggleDebug(),
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Delete' || event.key === 'Backspace') this.deleteSelected();
    });
  }

  start() {
    this.loop.start();
  }

  /** Drops an object, slightly turned, from a random spot above the middle of the floor. */
  spawn(shape) {
    const position = new Vec3(randomBetween(-1.5, 1.5), 4, randomBetween(-1.5, 1.5));
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const axis = new Vec3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
    const orientation = new Quat().setFromAxisAngle(axis, randomBetween(0, 2 * Math.PI));
    const restitution = shape.type === 'box' ? 0.2 : 0.6;
    this.entities.spawn({ shape, position, orientation, restitution }, color);
  }

  /** @param {object | null} entity */
  select(entity) {
    if (this.#selected) setOutlined(this.#selected.mesh, false);
    if (entity) setOutlined(entity.mesh, true);
    this.#selected = entity;
    this.toolbar.setCanDelete(entity !== null);
  }

  deleteSelected() {
    if (!this.#selected) return;
    const entity = this.#selected;
    this.grabTool.release();
    this.select(null);
    this.entities.remove(entity);
  }

  /** Removes all objects. */
  clear() {
    this.grabTool.release();
    this.select(null);
    this.entities.clear();
  }

  togglePause() {
    this.loop.paused = !this.loop.paused;
    this.toolbar.setPaused(this.loop.paused);
  }

  toggleDebug() {
    this.debugDraw.visible = !this.debugDraw.visible;
    this.toolbar.setDebug(this.debugDraw.visible);
  }

  /** Goes back to the starting scene: an empty floor, with time running. */
  reset() {
    this.clear();
    if (this.loop.paused) this.togglePause();
  }

  /** Removes objects that were thrown out of sight, so they don't slow things down. */
  #removeStrays() {
    for (const entity of this.entities) {
      if (entity.body.position.lengthSq() < WORLD_RADIUS ** 2) continue;
      if (entity === this.#selected) this.deleteSelected();
      else this.entities.remove(entity);
    }
  }
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}
