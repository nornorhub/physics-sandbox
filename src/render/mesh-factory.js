import * as THREE from 'three';

// Shared by every ball and scaled to size, so that spawning is cheap.
const ballGeometry = new THREE.SphereGeometry(1, 32, 16);

/**
 * Creates the visible version of a physics shape.
 * @param {object} shape An engine shape, such as a Sphere.
 * @param {number} color For example 0xff0000 for red.
 */
export function createMesh(shape, color) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const mesh = new THREE.Mesh(ballGeometry, material);
  mesh.scale.setScalar(shape.radius);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Frees the graphics memory that only this mesh uses. */
export function disposeMesh(mesh) {
  mesh.material.dispose();
}
