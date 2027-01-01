/**
 * Everything the user can adjust in the settings panel, with its starting value (FR-18).
 * @param {boolean} isTouchDevice Phones are slower, so their solver does fewer rounds (NFR-2).
 */
export function createSettings(isTouchDevice) {
  return {
    /** Downwards, in m/s². */
    gravity: 9.81,
    bounciness: 0.4,
    friction: 0.5,
    /** 1 is normal, and 0.25 is slow motion. */
    speed: 1,
    iterations: isTouchDevice ? 5 : 8,
    debugView: false,
  };
}
