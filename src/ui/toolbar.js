/** Drawings for the buttons, each on a 24×24 grid. */
const ICONS = {
  sphere: '<circle cx="12" cy="12" r="8" />',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />',
  delete: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />',
  clear: '<path d="M6 6l12 12M18 6L6 18" />',
  pause: '<path d="M8 5v14M16 5v14" />',
  play: '<path d="M7 5l12 7-12 7z" />',
  step: '<path d="M6 5l9 7-9 7zM18 5v14" />',
  reset: '<path d="M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4" />',
  scenes: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />',
};

/** The buttons at the bottom of the screen (design §9). */
export class Toolbar {
  #element = document.createElement('div');
  #delete;
  #pause;
  #step;

  /**
   * @param {HTMLElement} container
   * @param {Object<string, { name: string }>} scenes The scenes to choose from, by key.
   * @param {object} actions Called when a button is pressed. `onScene` gets the scene's key.
   */
  constructor(container, scenes, actions) {
    this.#element.className = 'toolbar';
    this.#element.setAttribute('role', 'toolbar');
    this.#element.setAttribute('aria-label', 'Sandbox controls');

    this.#addButton('sphere', 'Sphere', actions.onSphere);
    this.#addButton('box', 'Box', actions.onBox);
    this.#delete = this.#addButton('delete', 'Delete', actions.onDelete);
    this.#addButton('clear', 'Clear', actions.onClear);
    this.#pause = this.#addButton('pause', 'Pause', actions.onPause);
    this.#step = this.#addButton('step', 'Step', actions.onStep);
    this.#addButton('reset', 'Reset', actions.onReset);
    const scenesButton = this.#addButton('scenes', 'Scenes');

    // The browser opens and closes a "popover" by itself, also when you click elsewhere.
    const menu = createSceneMenu(scenes, actions.onScene);
    scenesButton.popoverTargetElement = menu;

    this.setPaused(false);
    this.setCanDelete(false);
    container.append(this.#element, menu);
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

  #addButton(icon, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    setContent(button, icon, label);
    if (onClick) button.addEventListener('click', onClick);
    this.#element.append(button);
    return button;
  }
}

function createSceneMenu(scenes, onScene) {
  const menu = document.createElement('div');
  menu.className = 'scene-menu';
  menu.popover = 'auto';
  for (const [key, { name }] of Object.entries(scenes)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => {
      menu.hidePopover();
      onScene(key);
    });
    menu.append(button);
  }
  return menu;
}

function setContent(button, icon, label) {
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg><span>${label}</span>`;
}
