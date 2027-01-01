import GUI from 'lil-gui';

/** The sliders in the top right corner (design §9). */
export class SettingsPanel {
  /**
   * @param {HTMLElement} container
   * @param {object} settings Changed directly when the user moves a slider.
   * @param {() => void} onChange
   */
  constructor(container, settings, onChange) {
    const gui = new GUI({ container, title: 'Settings' });
    gui.domElement.classList.add('settings');

    gui.add(settings, 'gravity', 0, 25, 0.01).name('Gravity');
    gui.add(settings, 'bounciness', 0, 0.95, 0.01).name('Bounciness');
    gui.add(settings, 'friction', 0, 1, 0.01).name('Friction');
    gui.add(settings, 'speed', 0.1, 1, 0.05).name('Speed');
    gui.add(settings, 'iterations', 1, 30, 1).name('Stack firmness');
    gui.add(settings, 'debugView').name('Debug view');
    gui.add({ reset: () => gui.reset() }, 'reset').name('Back to normal');
    gui.onChange(onChange);

    // Closed at first on small screens, where it would cover the scene.
    if (window.matchMedia('(max-width: 800px), (max-height: 500px)').matches) gui.close();
  }
}
