/** Every physics step moves time forward by exactly this much, in seconds (NFR-6). */
export const FIXED_DT = 1 / 60;

/**
 * If a device is too slow to keep up, each frame needs more steps, which makes it slower
 * still. This limit breaks that spiral: the world runs in slow motion instead.
 */
const MAX_STEPS_PER_FRAME = 4;

/** Makes the next frame show the result of the latest step, without starting a new one. */
const ALMOST_ONE_STEP = FIXED_DT * 0.999999;

/**
 * Turns uneven screen frames into even physics steps (design §6).
 */
export class Loop {
  /** 1 is normal speed, and 0.5 is half speed. */
  timeScale = 1;

  #paused = false;
  /** Time that has passed but hasn't been simulated yet. */
  #accumulator = 0;
  #step;
  #render;

  /**
   * @param {object} callbacks
   * @param {(dt: number) => void} callbacks.step Moves the physics forward.
   * @param {(alpha: number, frameTime: number) => void} callbacks.render Draws a frame.
   *   `alpha` is how far we are between the last two physics steps, from 0 to 1.
   */
  constructor({ step, render }) {
    this.#step = step;
    this.#render = render;
  }

  get paused() {
    return this.#paused;
  }

  set paused(paused) {
    // Show the latest step while paused, so that stepping always moves by exactly one step.
    if (paused && !this.#paused) this.#accumulator = ALMOST_ONE_STEP;
    this.#paused = paused;
  }

  start() {
    let last = performance.now();
    const frame = (now) => {
      // After switching tabs, a lot of time may have passed. Don't try to catch up on it.
      const frameTime = Math.min(Math.max(now - last, 0) / 1000, 0.25);
      last = now;
      this.advance(frameTime);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /** Runs one screen frame. @param {number} frameTime Seconds since the last frame. */
  advance(frameTime) {
    if (!this.#paused) {
      this.#accumulator += frameTime * this.timeScale;
      for (let i = 0; i < MAX_STEPS_PER_FRAME && this.#accumulator >= FIXED_DT; i++) {
        this.#step(FIXED_DT);
        this.#accumulator -= FIXED_DT;
      }
      // Too slow to keep up, so let go of the time we couldn't simulate.
      this.#accumulator %= FIXED_DT;
    }
    this.#render(this.#accumulator / FIXED_DT, frameTime);
  }

  /** Moves the physics forward by one step, for use while paused. */
  stepOnce() {
    this.#step(FIXED_DT);
    this.#accumulator = ALMOST_ONE_STEP;
  }
}
