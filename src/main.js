// Entry point. In M1 this will create the App (src/app/app.js), which wires the
// engine, renderer, input and UI together.

import * as THREE from 'three';
import { Renderer } from './render/renderer.js';

const renderer = new Renderer(document.getElementById('app'));

// TEMPORARY: a box that shows the lighting and shadow work. M1 replaces it with real objects.
const box = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xe8633a, roughness: 0.6 }),
);
box.position.y = 0.5;
box.rotation.y = -0.2;
box.castShadow = true;
box.receiveShadow = true;
renderer.scene.add(box);

// TEMPORARY: M1 replaces this with the fixed-timestep loop (design §6).
function frame() {
  renderer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
