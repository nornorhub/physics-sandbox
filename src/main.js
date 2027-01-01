import { App } from './app/app.js';

const container = document.getElementById('app');

if (document.createElement('canvas').getContext('webgl2')) {
  new App(container).start();
} else {
  const message = document.createElement('p');
  message.className = 'message';
  message.textContent =
    "This sandbox draws in 3D with WebGL 2, which isn't available here. Try a recent version of " +
    'Chrome, Edge, Firefox or Safari, and make sure that hardware acceleration is turned on.';
  container.append(message);
}
