import { Box, Plane, RigidBody, Sphere, Vec3, World } from '../../src/engine/index.js';

export const DT = 1 / 60;

/** A world with a flat, non-bouncy floor at height 0. */
export function worldWithFloor(options) {
  const world = new World(options);
  world.addBody(
    new RigidBody({ shape: new Plane(new Vec3(0, 1, 0)), mass: 0, restitution: 0, friction: 0.5 }),
  );
  return world;
}

/** Adds a ball with radius 0.5. */
export function addBall(world, [x, y, z], options) {
  return world.addBody(
    new RigidBody({ shape: new Sphere(0.5), position: new Vec3(x, y, z), ...options }),
  );
}

/** Adds a cube with sides of 1 metre. */
export function addBox(world, [x, y, z], options) {
  const shape = new Box(new Vec3(0.5, 0.5, 0.5));
  return world.addBody(new RigidBody({ shape, position: new Vec3(x, y, z), ...options }));
}

export function run(world, seconds, onStep = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    world.step(DT);
    onStep();
  }
}

/** Movement energy plus height energy of everything that can move, in joules. */
export function energy(world) {
  let total = 0;
  for (const body of world.bodies) {
    if (body.isStatic) continue;
    const spin = body.rotation.transformTransposed(body.angularVelocity.clone());
    total += 0.5 * body.mass * body.linearVelocity.lengthSq();
    for (let i = 0; i < 3; i++) {
      total += (0.5 * spin.getComponent(i) ** 2) / body.invInertiaLocal.getComponent(i);
    }
    total -= body.mass * world.gravity.dot(body.position);
  }
  return total;
}
