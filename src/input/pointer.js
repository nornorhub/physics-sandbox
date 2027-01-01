/** A press that moves less than this many pixels is a tap. */
const TAP_DISTANCE = 8;

/**
 * Turns mouse, touch and pen input into simple press, move and release events (design §8).
 *
 * It sees every press before the camera controls do. If `onPress` returns true, the press is
 * ours until it's released. Otherwise it belongs to the camera.
 */
export class PointerInput {
  #canvas;
  #handlers;
  /** All fingers and buttons that are down now. */
  #down = new Set();
  /** The pointer that `onPress` claimed. */
  #claimed = null;
  /** A press that may still turn out to be a tap on empty space. */
  #possibleTap = null;

  /**
   * @param {HTMLElement} canvas
   * @param {object} handlers Positions run from -1 to 1, with (1, 1) in the top right corner.
   * @param {(position: {x: number, y: number}) => boolean} handlers.onPress
   * @param {(position: {x: number, y: number}) => void} handlers.onMove
   * @param {() => void} handlers.onRelease
   * @param {() => void} handlers.onTapEmpty A tap that onPress didn't claim.
   */
  constructor(canvas, handlers) {
    this.#canvas = canvas;
    this.#handlers = handlers;

    // "capture" on the parent is what makes us go before the camera controls.
    canvas.parentElement.addEventListener('pointerdown', this.#onDown, { capture: true });
    canvas.addEventListener('pointermove', this.#onMove);
    window.addEventListener('pointerup', this.#onUp);
    window.addEventListener('pointercancel', this.#onUp);
    window.addEventListener('blur', this.#onBlur);
    // The camera controls do this too, but not while an object is held.
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  #onDown = (event) => {
    if (event.target !== this.#canvas) return;
    this.#down.add(event.pointerId);
    this.#possibleTap = null;

    // Only the first finger can grab. Other mouse buttons belong to the camera, and so does
    // the left button together with these keys, for panning.
    const modified = event.ctrlKey || event.metaKey || event.shiftKey;
    if (this.#down.size > 1 || event.button !== 0 || modified) return;

    if (this.#handlers.onPress(this.#position(event))) {
      this.#claimed = event.pointerId;
      this.#canvas.setPointerCapture(event.pointerId); // keep following it outside the canvas
    } else {
      this.#possibleTap = { x: event.clientX, y: event.clientY };
    }
  };

  #onMove = (event) => {
    if (event.pointerId === this.#claimed) this.#handlers.onMove(this.#position(event));
  };

  #onUp = (event) => {
    if (!this.#down.delete(event.pointerId)) return;

    if (event.pointerId === this.#claimed) {
      this.#claimed = null;
      this.#handlers.onRelease();
    } else if (this.#possibleTap && event.type === 'pointerup') {
      const { x, y } = this.#possibleTap;
      const distance = Math.hypot(event.clientX - x, event.clientY - y);
      if (distance < TAP_DISTANCE) this.#handlers.onTapEmpty();
    }
    this.#possibleTap = null;
  };

  /** When the window loses focus, we may never hear that the button was released. */
  #onBlur = () => {
    this.#down.clear();
    this.#possibleTap = null;
    if (this.#claimed === null) return;
    this.#claimed = null;
    this.#handlers.onRelease();
  };

  #position(event) {
    const rect = this.#canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: 1 - ((event.clientY - rect.top) / rect.height) * 2,
    };
  }
}
