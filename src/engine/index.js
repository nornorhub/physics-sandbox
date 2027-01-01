// Public API of the physics engine.
//
// This is the only file other layers may import from the engine (design §1).
// The engine must never import Three.js, the DOM, or anything outside src/engine/.

export { Vec3 } from './math/vec3.js';
export { Quat } from './math/quat.js';
export { Mat3 } from './math/mat3.js';
export { AABB } from './math/aabb.js';
export { Sphere } from './shapes/sphere.js';
export { Plane } from './shapes/plane.js';
export { Box } from './shapes/box.js';
export { RigidBody } from './body.js';
export { World } from './world.js';
