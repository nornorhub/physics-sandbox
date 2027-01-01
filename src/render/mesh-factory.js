import * as THREE from 'three';

// One geometry and texture per kind of shape, scaled to size. This keeps spawning cheap.
const ball = {
  geometry: new THREE.SphereGeometry(1, 32, 16),
  // Light and dark panels, like a beach ball, so you can see a ball spin.
  texture: createTexture(512, 4, (context) => {
    for (let i = 0; i < 8; i++) {
      context.fillStyle = i % 2 ? '#ffffff' : '#c2c2c2';
      context.fillRect(i * 64, 0, 64, 4);
    }
  }),
};
const block = {
  geometry: new THREE.BoxGeometry(2, 2, 2),
  // A darker frame on every side, like a crate.
  texture: createTexture(128, 128, (context) => {
    context.fillStyle = '#c2c2c2';
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = '#ffffff';
    context.fillRect(10, 10, 108, 108);
  }),
};

const outlineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });

/**
 * Creates the visible version of a physics shape.
 * @param {object} shape An engine shape: a Sphere or a Box.
 * @param {number} color For example 0xff0000 for red.
 */
export function createMesh(shape, color) {
  const { geometry, texture } = shape.type === 'box' ? block : ball;
  const material = new THREE.MeshStandardMaterial({ color, map: texture, roughness: 0.55 });
  const mesh = new THREE.Mesh(geometry, material);

  if (shape.type === 'box') mesh.scale.copy(shape.halfExtents);
  else mesh.scale.setScalar(shape.radius);

  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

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

function createTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4; // sharper when seen at an angle
  return texture;
}
