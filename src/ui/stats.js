/** How often the numbers change, in seconds. Updating every frame would be unreadable. */
const INTERVAL = 0.5;

/** Shows frames per second and the number of objects in the corner (FR-21). */
export class Stats {
  #element = document.createElement('div');
  #frames = 0;
  #time = 0;

  /** @param {HTMLElement} container */
  constructor(container) {
    this.#element.className = 'stats';
    container.append(this.#element);
  }

  /**
   * Call once per frame.
   * @param {number} frameTime Seconds since the last frame.
   * @param {number} objectCount
   */
  update(frameTime, objectCount) {
    this.#frames++;
    this.#time += frameTime;
    if (this.#time < INTERVAL) return;

    const fps = Math.round(this.#frames / this.#time);
    this.#element.textContent = `${fps} FPS · ${objectCount} ${objectCount === 1 ? 'object' : 'objects'}`;
    this.#frames = 0;
    this.#time = 0;
  }
}
