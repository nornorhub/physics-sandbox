import { Plane, RigidBody, Sphere, Vec3, World } from '../engine/index.js';
import { Renderer } from '../render/renderer.js';
import { Stats } from '../ui/stats.js';
import { Toolbar } from '../ui/toolbar.js';
import { Entities } from './entities.js';
import { Loop } from './loop.js';

const COLORS = [0xe8633a, 0xf2b134, 0x4fb286, 0x3a86c8, 0x8e6bbf, 0xe0567f];

/** Creates all the parts of the sandbox and connects them (design §1). */
export class App {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.world = new World();
    this.world.addBody(
      new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)), mass: 0, restitution: 0 }),
    );

    this.renderer = new Renderer(container);
    this.entities = new Entities(this.world, this.renderer.scene);
    this.stats = new Stats(container);

    this.loop = new Loop({
      step: (dt) => this.world.step(dt),
      render: (alpha, frameTime) => {
        this.renderer.sync(this.entities, alpha);
        this.renderer.render(frameTime);
        this.stats.update(frameTime, this.entities.count);
      },
    });

    this.toolbar = new Toolbar(container, {
      onSphere: () => this.spawnSphere(),
      onPause: () => this.togglePause(),
      onStep: () => this.loop.stepOnce(),
      onReset: () => this.reset(),
    });
  }

  start() {
    this.loop.start();
  }

  /** Drops a ball from a slightly random spot above the middle of the floor. */
  spawnSphere() {
    const position = new Vec3(randomBetween(-1.5, 1.5), 4, randomBetween(-1.5, 1.5));
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.entities.spawn({ shape: new Sphere(0.5), position, restitution: 0.6 }, color);
  }

  togglePause() {
    this.loop.paused = !this.loop.paused;
    this.toolbar.setPaused(this.loop.paused);
  }

  /** Goes back to the starting scene: an empty floor, with time running. */
  reset() {
    this.entities.clear();
    if (this.loop.paused) this.togglePause();
  }
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}
