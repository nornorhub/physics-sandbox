import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const SKY_COLOR = 0xc9dff0;
const FLOOR_COLOR = '#e9e6df';
const FLOOR_LINE_COLOR = '#c4c0b6';

/** Width of the visible floor in metres. Fog hides its edges, so it looks endless. */
const FLOOR_SIZE = 200;

/** Shadows are drawn up to this many metres from the centre of the scene. */
const SHADOW_RANGE = 15;

/** How quickly the camera stops gliding after a drag. Lower glides for longer. */
const GLIDE_SLOWDOWN = 6.3;

/** Where scenes are seen from at first: from the front right, and a little above. */
const VIEW_DIRECTION = new THREE.Vector3(6, 4.5, 9).normalize();

const nextRotation = new THREE.Quaternion();

/**
 * Draws the 3D world with Three.js: scene, camera, lights and floor (design §7).
 */
export class Renderer {
  /** @param {HTMLElement} container The element to fill with the 3D view. */
  constructor(container) {
    this.container = container;

    this.webgl = new THREE.WebGLRenderer({ antialias: true });
    this.webgl.shadowMap.enabled = true;
    container.append(this.webgl.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY_COLOR);
    this.scene.fog = new THREE.Fog(SKY_COLOR, 25, 80);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    this.camera.position.copy(VIEW_DIRECTION).multiplyScalar(12);

    /** Moves the camera. Set `controls.enabled = false` to pause it, e.g. while grabbing. */
    this.controls = this.#createControls();

    this.#addLights();
    this.#addFloor();

    // Watching the container also covers phone rotation and split-screen.
    new ResizeObserver(() => this.#resize()).observe(container);
    this.#watchPixelRatio();
    this.#resize(); // showArea() needs to know the size before that first run
  }

  /**
   * Draws one frame.
   * @param {number} frameTime Seconds since the last frame.
   */
  render(frameTime) {
    // The camera glides briefly after a drag. Working out the slowdown from the frame time
    // makes the glide last equally long on fast and slow screens.
    this.controls.dampingFactor = 1 - Math.exp(-GLIDE_SLOWDOWN * frameTime);
    this.controls.update();
    this.webgl.render(this.scene, this.camera);
  }

  /**
   * Moves every mesh to where its body is.
   * @param {Iterable<{ body: object, mesh: THREE.Object3D }>} entities
   * @param {number} alpha From 0 (the previous physics step) to 1 (the latest one). Blending
   *   between them keeps motion smooth when the screen and the physics run at different speeds.
   */
  sync(entities, alpha) {
    for (const { body, mesh } of entities) {
      mesh.position.lerpVectors(body.prevPosition, body.position, alpha);
      const { x, y, z, w } = body.orientation;
      mesh.quaternion.copy(body.prevOrientation).slerp(nextRotation.set(x, y, z, w), alpha);
    }
  }

  /**
   * Turns camera movement by the user on or off, for example while they hold an object.
   * @param {boolean} enabled
   */
  setCameraControl(enabled) {
    this.controls.enabled = enabled;
    if (!enabled) this.#stopGlide();
  }

  /** Stops the camera at once. OrbitControls has no method for this. */
  #stopGlide() {
    const position = this.camera.position.clone();
    const target = this.controls.target.clone();

    // Without damping, one update uses up all remaining movement. Then put the camera back.
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.controls.update();
  }

  /**
   * The pixel ratio can change without the page changing size, for example when the window
   * moves to another monitor. There's no event for that, but we can ask to be told when it's
   * no longer what it is now.
   */
  #watchPixelRatio() {
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const onChange = () => {
      this.#resize();
      this.#watchPixelRatio();
    };
    query.addEventListener('change', onChange, { once: true });
  }

  /**
   * Moves the camera so that a scene in the middle of the floor is in view, on wide and tall
   * screens.
   * @param {number} height How tall the scene is, in metres.
   * @param {number} radius How far it reaches from its middle.
   */
  showArea(height, radius) {
    this.#stopGlide();
    const distance = this.#getFittingDistance(radius);
    this.controls.target.set(0, height * 0.4, 0); // a bit low, as the toolbar hides the bottom
    this.camera.position
      .copy(VIEW_DIRECTION)
      .multiplyScalar(Math.min(distance, this.controls.maxDistance))
      .add(this.controls.target);
    this.controls.update();
  }

  /** How far away the camera must be to see everything within `radius` of its target. */
  #getFittingDistance(radius) {
    const halfHeight = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const halfWidth = Math.atan(Math.tan(halfHeight) * this.camera.aspect);
    return radius / Math.sin(Math.min(halfHeight, halfWidth));
  }

  #resize() {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width === 0 || height === 0) return;

    // Move closer or further away, so that turning a phone doesn't cut off the scene.
    const oldDistance = this.#getFittingDistance(1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.camera.position
      .sub(this.controls.target)
      .multiplyScalar(this.#getFittingDistance(1) / oldDistance)
      .clampLength(this.controls.minDistance, this.controls.maxDistance)
      .add(this.controls.target);

    // Many phones have 3 or more screen pixels per CSS pixel. Drawing them all is slow
    // and barely visible, so stop at 2 (NFR-2).
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.webgl.setSize(width, height);

    // Changing the size clears the picture. Redraw now to avoid a flash.
    this.render(0);
  }

  /**
   * Mouse: left-drag orbits, right-drag pans, wheel zooms.
   * Touch: one finger orbits, two fingers pan and pinch to zoom.
   * These are the OrbitControls defaults, and they match design §8.
   */
  #createControls() {
    const controls = new OrbitControls(this.camera, this.webgl.domElement);
    controls.target.set(0, 0.5, 0);
    controls.enableDamping = true; // render() sets how quickly the glide slows down

    // Pan along the floor instead of up and down the screen.
    controls.screenSpacePanning = false;

    // Keep the camera above the floor, and near the play area.
    controls.maxPolarAngle = Math.PI * 0.49; // 0.5 would be level with the horizon
    controls.minDistance = 2;
    controls.maxDistance = 40;
    controls.cursor.copy(controls.target); // the point that maxTargetRadius is measured from
    controls.maxTargetRadius = SHADOW_RANGE;

    return controls;
  }

  #addLights() {
    // Soft light from the sky and floor, so shaded sides aren't black.
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b0a0, 1.6));

    // The sun: the only light that casts shadows.
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
    sun.position.set(-10, 14, 4);
    sun.castShadow = true;

    // Phones and tablets get a smaller shadow image to save work (NFR-2).
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    sun.shadow.mapSize.setScalar(isTouchDevice ? 1024 : 2048);

    const area = sun.shadow.camera;
    area.left = area.bottom = -SHADOW_RANGE;
    area.right = area.top = SHADOW_RANGE;
    area.near = 1;
    area.far = 50;

    // Without this, surfaces can show dark stripes from casting shadows on themselves.
    sun.shadow.normalBias = 0.03;

    this.scene.add(sun);
  }

  #addFloor() {
    const texture = createGridTexture();
    texture.repeat.setScalar(FLOOR_SIZE); // one grid square per metre
    texture.anisotropy = this.webgl.capabilities.getMaxAnisotropy(); // sharper in the distance

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2; // planes start upright, so lay it flat
    floor.receiveShadow = true;
    this.scene.add(floor);
  }
}

/** Draws one grid square, which repeats across the floor. */
function createGridTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;

  const context = canvas.getContext('2d');
  context.fillStyle = FLOOR_COLOR;
  context.fillRect(0, 0, size, size);
  context.strokeStyle = FLOOR_LINE_COLOR;
  context.lineWidth = 4;
  context.strokeRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
