import { Box, Plane, Quat, RigidBody, Sphere, Vec3, World } from '../engine/index.js';
import { GrabTool } from '../input/grab-tool.js';
import { DebugDraw } from '../render/debug-draw.js';
import { setOutlined } from '../render/mesh-factory.js';
import { Renderer } from '../render/renderer.js';
import { SettingsPanel } from '../ui/settings-panel.js';
import { Stats } from '../ui/stats.js';
import { Toolbar } from '../ui/toolbar.js';
import { Entities } from './entities.js';
import { Loop } from './loop.js';
import { PRESETS } from './presets.js';
import { createSettings } from './settings.js';

const COLORS = [0xe8633a, 0xf2b134, 0x4fb286, 0x3a86c8, 0x8e6bbf, 0xe0567f];
const WALL_COLOR = 0xf7f4ee;

/** Lets swaying towers come to rest. See World. */
const AIR_RESISTANCE = 0.3;

/** Half the size of the free space that a new object needs, in metres. */
const SPAWN_ROOM = 0.9;

/** Objects this far from the centre are removed. Fog has hidden them long before. In m. */
const WORLD_RADIUS = 100;

/** Creates all the parts of the sandbox and connects them (design §1). */
export class App {
  /** The entity the user touched last, or null. */
  #selected = null;
  /** The key of the scene that Reset goes back to. */
  #scene = 'tower';

  /** @param {HTMLElement} container */
  constructor(container) {
    this.settings = createSettings(window.matchMedia('(pointer: coarse)').matches);
    this.world = new World({ airResistance: AIR_RESISTANCE });
    this.floor = new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)), mass: 0, restitution: 0 });
    this.world.addBody(this.floor);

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

    this.toolbar = new Toolbar(container, PRESETS, {
      onSphere: () => this.spawn(new Sphere(0.5)),
      onBox: () => this.spawn(new Box(new Vec3(0.5, 0.5, 0.5))),
      onDelete: () => this.deleteSelected(),
      onClear: () => this.clear(),
      onPause: () => this.togglePause(),
      onStep: () => this.loop.stepOnce(),
      onReset: () => this.reset(),
      onScene: (key) => this.loadScene(key),
    });
    new SettingsPanel(container, this.settings, () => this.applySettings());

    const onKeyDown = (event) => {
      const isTyping = event.target instanceof HTMLInputElement && event.target.type !== 'checkbox';
      if (isTyping) return; // in the settings panel
      if (event.key === 'Delete' || event.key === 'Backspace') this.deleteSelected();
    };
    // The settings panel keeps key presses to itself. `capture` lets us see them first.
    window.addEventListener('keydown', onKeyDown, { capture: true });

    this.applySettings();
    this.loadScene(this.#scene);
  }

  start() {
    this.loop.start();
  }

  /** Drops an object, slightly turned, from a random spot above the middle of the floor. */
  spawn(shape) {
    const axis = new Vec3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
    const orientation = new Quat().setFromAxisAngle(axis, randomBetween(0, 2 * Math.PI));
    this.#add({ shape, position: this.#findFreeSpot(), orientation });
  }

  /** Objects that appear inside others would push them away. */
  #findFreeSpot() {
    const spot = new Vec3();
    const isTaken = ({ body: { aabb } }) =>
      aabb.min.x < spot.x + SPAWN_ROOM &&
      aabb.max.x > spot.x - SPAWN_ROOM &&
      aabb.min.y < spot.y + SPAWN_ROOM &&
      aabb.max.y > spot.y - SPAWN_ROOM &&
      aabb.min.z < spot.z + SPAWN_ROOM &&
      aabb.max.z > spot.z - SPAWN_ROOM;

    // After every few tries, look higher up. Above everything else, there's always room.
    for (let attempt = 0; ; attempt++) {
      const height = 4 + Math.floor(attempt / 6);
      spot.set(randomBetween(-2, 2), height, randomBetween(-2, 2));
      if (![...this.entities].some(isTaken)) return spot;
    }
  }

  /** Adds an object in a random colour, using the current settings. */
  #add(bodyOptions) {
    const color = bodyOptions.mass === 0 ? WALL_COLOR : pickRandom(COLORS);
    const { bounciness: restitution, friction } = this.settings;
    this.entities.spawn({ ...bodyOptions, restitution, friction }, color);
  }

  /** @param {string} key One of the keys in PRESETS. */
  loadScene(key) {
    this.#scene = key;
    const { create, height, radius } = PRESETS[key];
    this.clear();
    for (const bodyOptions of create()) this.#add(bodyOptions);
    if (this.loop.paused) this.togglePause();
    this.renderer.showArea(height, radius);
  }

  /** Makes the world match the settings panel. */
  applySettings() {
    const { gravity, bounciness, friction, speed, iterations, debugView } = this.settings;
    this.world.gravity.set(0, -gravity, 0);
    this.world.iterations = iterations;
    this.floor.friction = friction;
    for (const { body } of this.entities) {
      body.restitution = bounciness;
      body.friction = friction;
    }
    this.world.wakeAll(); // sleeping objects wouldn't notice the change
    this.loop.timeScale = speed;
    this.debugDraw.visible = debugView;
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

  /** Starts the current scene again, with time running. */
  reset() {
    this.loadScene(this.#scene);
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

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}
