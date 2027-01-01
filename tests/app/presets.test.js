import { describe, expect, test } from 'vitest';
import { PRESETS } from '../../src/app/presets.js';
import { RigidBody } from '../../src/engine/index.js';
import { run, worldWithFloor } from '../engine/scene.js';

function load(key) {
  const world = worldWithFloor({ iterations: 5, airResistance: 0.3 }); // as on phones
  const bodies = PRESETS[key]
    .create()
    .map((options) => world.addBody(new RigidBody({ ...options, restitution: 0.4 })));
  return { world, bodies };
}

const moved = (body, from) => body.position.clone().sub(from).length();

describe('presets', () => {
  test.each(Object.keys(PRESETS))('%s has at most 50 objects that move (NFR-2)', (key) => {
    const { bodies } = load(key);
    expect(bodies.filter((body) => !body.isStatic).length).toBeLessThanOrEqual(50);
  });

  test.each(['tower', 'dominoes'])('%s stands still until somebody touches it', (key) => {
    const { world, bodies } = load(key);
    const start = bodies.map((body) => body.position.clone());
    run(world, 20);
    bodies.forEach((body, i) => expect(moved(body, start[i])).toBeLessThan(0.05));
  });

  test('a push topples all the dominoes', () => {
    const { world, bodies } = load('dominoes');
    const dominoes = bodies.filter((body) => body.shape.type === 'box');
    const ball = bodies.find((body) => body.shape.type === 'sphere');
    const nearest = dominoes.reduce((best, body) =>
      moved(body, ball.position) < moved(best, ball.position) ? body : best,
    );
    ball.linearVelocity.copy(nearest.position).sub(ball.position).normalize().scale(5);
    run(world, 15);
    expect(dominoes.filter((body) => body.position.y > 0.5).length).toBe(0);
  });

  test('the balls stay inside the pit', () => {
    const { world, bodies } = load('ballPit');
    run(world, 15);
    const balls = bodies.filter((body) => body.shape.type === 'sphere');
    const inside = balls.filter(
      ({ position }) => Math.abs(position.x) < 2 && Math.abs(position.z) < 2,
    );
    expect(inside.length).toBe(balls.length);
  });
});
