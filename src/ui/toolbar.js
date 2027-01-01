/** Drawings for the buttons, each on a 24×24 grid. */
const ICONS = {
  sphere: '<circle cx="12" cy="12" r="8" />',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />',
  debug: '<path d="M12 4v16M4 12h16" /><circle cx="12" cy="12" r="5" />',
  delete: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />',
  clear: '<path d="M6 6l12 12M18 6L6 18" />',
  pause: '<path d="M8 5v14M16 5v14" />',
  play: '<path d="M7 5l12 7-12 7z" />',
  step: '<path d="M6 5l9 7-9 7zM18 5v14" />',
  reset: '<path d="M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4" />',
};

/** The row of buttons at the bottom of the screen (design §9). */
export class Toolbar {
  #element = document.createElement('div');
  #delete;
  #pause;
  #step;
  #debug;

  /**
   * @param {HTMLElement} container
   * @param {object} actions Called when a button is pressed.
   */
  constructor(
    container,
    { onSphere, onBox, onDelete, onClear, onPause, onStep, onReset, onDebug },
  ) {
    this.#element.className = 'toolbar';
    this.#element.setAttribute('role', 'toolbar');
    this.#element.setAttribute('aria-label', 'Sandbox controls');

    this.#addButton('sphere', 'Sphere', onSphere);
    this.#addButton('box', 'Box', onBox);
    this.#delete = this.#addButton('delete', 'Delete', onDelete);
    this.#addButton('clear', 'Clear', onClear);
    this.#pause = this.#addButton('pause', 'Pause', onPause);
    this.#step = this.#addButton('step', 'Step', onStep);
    this.#addButton('reset', 'Reset', onReset);
    this.#debug = this.#addButton('debug', 'Debug', onDebug);

    this.setPaused(false);
    this.setCanDelete(false);
    this.setDebug(false);
    container.append(this.#element);
  }

  /** Shows whether the simulation is paused. Stepping only makes sense while it is. */
  setPaused(paused) {
    setContent(this.#pause, paused ? 'play' : 'pause', paused ? 'Play' : 'Pause');
    this.#step.disabled = !paused;
  }

  /** Delete only works when something is selected. */
  setCanDelete(canDelete) {
    this.#delete.disabled = !canDelete;
  }

  /** Shows whether the debug view is on. */
  setDebug(on) {
    this.#debug.setAttribute('aria-pressed', on);
  }

  #addButton(icon, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    setContent(button, icon, label);
    button.addEventListener('click', onClick);
    this.#element.append(button);
    return button;
  }
}

function setContent(button, icon, label) {
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg><span>${label}</span>`;
}
