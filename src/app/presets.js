import { Box, Quat, Sphere, Vec3 } from '../engine/index.js';

/**
 * Ready-made scenes (FR-19). Each one lists its objects as options for RigidBody, and
 * `height` and `radius` are roughly how much space it takes up, so that the camera can show
 * all of it.
 */
export const PRESETS = {
  tower: { name: 'Box tower', height: 6, radius: 4.5, create: createTower },
  dominoes: { name: 'Dominoes', height: 1, radius: 5.5, create: createDominoes },
  ballPit: { name: 'Ball pit', height: 1, radius: 3.5, create: createBallPit },
  empty: { name: 'Empty floor', height: 2, radius: 4, create: () => [] },
};

/** Layers of two beams, each layer across the one below, and a heavy ball to knock it down. */
function createTower() {
  const alongX = new Box(new Vec3(0.8, 0.25, 0.25));
  const alongZ = new Box(new Vec3(0.25, 0.25, 0.8));
  const bodies = [];
  for (let layer = 0; layer < 12; layer++) {
    const y = 0.25 + layer * 0.5;
    for (const side of [-0.5, 0.5]) {
      if (layer % 2) bodies.push({ shape: alongX, position: new Vec3(0, y, side) });
      else bodies.push({ shape: alongZ, position: new Vec3(side, y, 0) });
    }
  }
  bodies.push({ shape: new Sphere(0.5), mass: 4, position: new Vec3(-2.2, 0.5, 1.4) });
  return bodies;
}

/** Dominoes along an S, and a ball to start them with. */
function createDominoes() {
  const shape = new Box(new Vec3(0.08, 0.6, 0.3)); // thin along x, the direction of travel
  const bendRadius = 2.5;
  const countPerBend = 15;
  const bodies = [];

  // Two half circles, on opposite sides of the line through their centres.
  for (const [centerX, start] of [
    [-bendRadius, 0],
    [bendRadius, Math.PI],
  ]) {
    for (let i = 0; i < countPerBend; i++) {
      const angle = start + (Math.PI * (i + 0.5)) / countPerBend;
      const x = centerX + Math.cos(angle) * bendRadius;
      const z = Math.sin(angle) * bendRadius;
      const facing = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI / 2 - angle);
      bodies.push({ shape, position: new Vec3(x, 0.6, z), orientation: facing });
    }
  }
  bodies.push({
    shape: new Sphere(0.4),
    position: new Vec3(-2 * bendRadius, 0.4, -1.2),
  });
  return bodies;
}

/** A pen full of balls. */
function createBallPit() {
  const inside = 1.8; // half the width of the space inside
  const thickness = 0.15;
  const height = 0.6;
  const bodies = [];
  for (const side of [-1, 1]) {
    const offset = side * (inside + thickness);
    const long = inside + 2 * thickness;
    bodies.push(
      {
        shape: new Box(new Vec3(thickness, height, inside)),
        mass: 0,
        position: new Vec3(offset, height, 0),
      },
      {
        shape: new Box(new Vec3(long, height, thickness)),
        mass: 0,
        position: new Vec3(0, height, offset),
      },
    );
  }

  const ball = new Sphere(0.35);
  for (let i = 0; i < 46; i++) {
    // Layers of 4 × 4, each shifted a little so that they don't stack up neatly.
    const layer = Math.floor(i / 16);
    const shift = (layer % 2) * 0.2 - 0.1;
    const x = ((i % 4) - 1.5) * 0.85 + shift;
    const z = ((Math.floor(i / 4) % 4) - 1.5) * 0.85 + shift;
    bodies.push({ shape: ball, position: new Vec3(x, 1 + layer * 0.9, z) });
  }
  return bodies;
}
