// Measures how long the physics takes, without a browser. Run it with: npm run benchmark
//
// At 60 steps per second, a frame has 16.7 ms for physics and drawing together (NFR-1).

import { Box, Plane, Quat, RigidBody, Sphere, Vec3, World } from '../src/engine/index.js';

const DT = 1 / 60;

/** Half boxes and half balls, falling into a walled pit so that they pile up. */
function createPit(count, iterations) {
  const world = new World({ iterations });
  const addWall = (normal, offset) =>
    world.addBody(new RigidBody({ shape: new Plane(normal, offset), mass: 0, restitution: 0 }));
  addWall(new Vec3(0, 1, 0), 0);
  for (const side of [-1, 1]) {
    addWall(new Vec3(side, 0, 0), -3);
    addWall(new Vec3(0, 0, side), -3);
  }

  const box = new Box(new Vec3(0.4, 0.4, 0.4));
  const ball = new Sphere(0.45);
  for (let i = 0; i < count; i++) {
    const layer = Math.floor(i / 25);
    world.addBody(
      new RigidBody({
        shape: i % 2 ? box : ball,
        position: new Vec3(
          ((i % 5) - 2) * 1.1,
          1 + layer * 1.1,
          ((Math.floor(i / 5) % 5) - 2) * 1.1,
        ),
        orientation: new Quat().setFromAxisAngle(new Vec3(0.6, 0, 0.8), i),
        restitution: 0.3,
      }),
    );
  }
  return world;
}

function measure(world, seconds) {
  const times = [];
  const heapBefore = process.memoryUsage().heapUsed;
  for (let i = 0; i < seconds * 60; i++) {
    const start = performance.now();
    world.step(DT);
    times.push(performance.now() - start);
  }
  const grown = (process.memoryUsage().heapUsed - heapBefore) / times.length / 1024;
  times.sort((a, b) => a - b);
  const average = times.reduce((sum, time) => sum + time, 0) / times.length;
  const slow = times[Math.floor(times.length * 0.99)];
  return { average, slow, memory: globalThis.gc ? grown : null };
}

function report(name, world, seconds) {
  globalThis.gc?.();
  const { average, slow, memory } = measure(world, seconds);
  const cells = [
    name.padEnd(26),
    `average ${average.toFixed(2)} ms`,
    `slowest 1% ${slow.toFixed(2)} ms`,
    `${world.contacts.length} contacts`,
  ];
  if (memory !== null) cells.push(`${memory.toFixed(1)} KB of memory per step`);
  console.log(cells.join('   '));
}

for (const [count, iterations] of [
  [50, 6],
  [200, 10],
  [500, 10],
]) {
  // The JavaScript engine speeds up code that it has seen often, so warm up first.
  for (let i = 0; i < 4; i++) measure(createPit(count, iterations), 15);

  const world = createPit(count, iterations);
  report(`${count} bodies, falling`, world, 3);
  measure(world, 20);
  report(`${count} bodies, settled`, world, 1);
}
