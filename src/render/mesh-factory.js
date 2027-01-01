import * as THREE from 'three';

// Shared by every ball and scaled to size, so that spawning is cheap.
const ballGeometry = new THREE.SphereGeometry(1, 32, 16);

// Light and dark panels, like a beach ball, so you can see a ball spin.
const ballTexture = createPanelTexture();

/**
 * Creates the visible version of a physics shape.
 * @param {object} shape An engine shape, such as a Sphere.
 * @param {number} color For example 0xff0000 for red.
 */
export function createMesh(shape, color) {
  const material = new THREE.MeshStandardMaterial({
    color,
    map: ballTexture,
    roughness: 0.55,
  });
  const mesh = new THREE.Mesh(ballGeometry, material);
  mesh.scale.setScalar(shape.radius);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const outlineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });

/** Shows or hides a white outline: a slightly larger copy, of which you only see the inside. */
export function setOutlined(mesh, outlined) {
  if (!outlined) {
    mesh.clear();
  } else if (mesh.children.length === 0) {
    const outline = new THREE.Mesh(mesh.geometry, outlineMaterial);
    outline.scale.setScalar(1.06);
    mesh.add(outline);
  }
}

/** Frees the graphics memory that only this mesh uses. */
export function disposeMesh(mesh) {
  mesh.material.dispose();
}

function createPanelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 4;
  const context = canvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    context.fillStyle = i % 2 ? '#ffffff' : '#c2c2c2';
    context.fillRect(i * 64, 0, 64, 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}
