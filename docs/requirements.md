# Physics Sandbox: Requirements

**Status:** ✅ Approved v1.0
**Last updated:** 2026-12-11

Priorities use MoSCoW:
- **Must:** version 1 isn't done without it.
- **Should:** important, but version 1 can ship without it.
- **Could:** nice to have if there's time.
- **Won't (for now):** explicitly not in this version.

---

## 1. Problem statement

A browser-based 3D physics sandbox for having fun: you spawn objects, throw them around, knock things over and watch them react. It is also a learning project, so the physics engine is written from scratch rather than taken from a library.

## 2. Users

| User | Needs |
|---|---|
| **Me (developer and learner)** | A codebase I understand end to end; debug views that make the engine's behaviour visible |
| **Casual players** (friends, people online) | Can start playing immediately without instructions; works on whatever device they have |

## 3. Functional requirements

> ✅ **Approved 2026-12-11** as listed below (10 Must, 7 Should, 6 Could). FR-23 was added afterwards from the sound-effects answer.

### Scene and camera
| ID | Requirement | Priority |
|---|---|---|
| FR-1 | The sandbox shows a 3D scene with a ground plane, lighting and shadows. | Must |
| FR-2 | The user can orbit, pan and zoom the camera with a mouse (desktop) or touch gestures (mobile). | Must |

### Objects
| ID | Requirement | Priority |
|---|---|---|
| FR-3 | The user can spawn a **sphere** and a **box** from a toolbar. | Must |
| FR-4 | The user can spawn more shapes: cylinder, capsule, and ramps or other static obstacles. | Could |
| FR-5 | The user can delete a single object and clear the whole scene. | Must |
| FR-6 | Each spawned object has a random or chosen colour so objects are easy to tell apart. | Should |

### Physics behaviour
| ID | Requirement | Priority |
|---|---|---|
| FR-7 | Objects fall under gravity. | Must |
| FR-8 | Objects collide with the ground and with each other, and don't pass through each other at normal speeds. | Must |
| FR-9 | Collisions apply bounciness (restitution) and friction, so objects bounce, slide and roll. | Must |
| FR-10 | Objects rotate realistically when hit off-centre (rigid-body rotation). | Must |
| FR-11 | Objects can be stacked and the stack stays standing while nothing disturbs it. | Should |
| FR-12 | Joints and constraints such as ropes, springs and hinges. | Could |

### Interaction
| ID | Requirement | Priority |
|---|---|---|
| FR-13 | The user can grab an object with the mouse or a finger, drag it, and throw it on release. | Must |
| FR-14 | The user can pause, resume and reset the simulation. | Must |
| FR-15 | The user can advance the simulation by a single step while paused. | Should |
| FR-16 | Explosion tool: click a point to push nearby objects outward. | Could |
| FR-17 | Slow-motion control (time scale). | Could |

### Settings and presets
| ID | Requirement | Priority |
|---|---|---|
| FR-18 | A settings panel adjusts gravity, bounciness and friction live. | Should |
| FR-19 | Preset scenes can be loaded with one click: box tower, domino line, ball pit. | Should |
| FR-20 | The user can save the current scene and load it again later (browser storage or a file). | Could |

### Developer and debug tools
| ID | Requirement | Priority |
|---|---|---|
| FR-21 | An on-screen display shows FPS and the number of bodies. | Should |
| FR-22 | A debug view toggles wireframes, contact points and velocity arrows. | Should |

### Audio
| ID | Requirement | Priority |
|---|---|---|
| FR-23 | Collisions play sound effects whose volume depends on impact strength, with a mute toggle. | Could |

## 4. Non-functional requirements

| ID | Requirement | Priority |
|---|---|---|
| NFR-1 | **Performance, desktop:** 200 active bodies at 60 FPS on a mid-range laptop. | Must |
| NFR-2 | **Performance, mobile:** 50 active bodies at 30 FPS or better on a mid-range phone. | Must |
| NFR-3 | **Platform:** runs in the latest two versions of Chrome, Edge, Firefox and Safari, on desktop and mobile. Requires WebGL 2. | Must |
| NFR-4 | **Mobile from day one:** every release is fully playable on a phone. The UI works with touch and at phone screen sizes, and every Must feature works by touch. | Must |
| NFR-5 | **Physics quality, "plausible over accurate":** motion looks natural; nothing explodes, jitters at rest or gains energy from nowhere. Exact real-world numbers are not required. | Must |
| NFR-6 | **Determinism:** the physics runs on a fixed timestep, so the same inputs give the same result regardless of frame rate. | Should |
| NFR-7 | **Code quality, "not bad"** (see definition below). | Must |
| NFR-8 | **Load time:** the first frame appears within 3 seconds on a normal connection. | Should |
| NFR-9 | **Hosting:** published online as a static site on GitHub Pages, so anyone can play it by opening a link. | Must |

**What "not bad code quality" means for this project:**
- The physics engine is its own module with **no Three.js imports**, so it could be reused with another renderer.
- Linting and formatting are automated (ESLint and Prettier).
- The math and core engine functions have unit tests.
- Every file and function has one clear job.
- The project is under version control (git) with meaningful commit messages.

## 5. Constraints

- **C-1:** Rendering uses **Three.js**.
- **C-2:** **No third-party physics libraries** (such as cannon-es, Rapier or Ammo.js). All physics code is written for this project.
- **C-3:** Language is JavaScript (ES modules), not TypeScript. To keep some type safety, JSDoc type comments are used on engine APIs.
- **C-4:** It runs entirely in the browser with no backend server.
- **C-5:** Small non-physics helper libraries are allowed, e.g. lil-gui for the settings panel and Vite for building.

## 6. Out of scope (Won't, for now)

- Multiplayer or networking
- User accounts, cloud saves, any backend
- Soft bodies, cloth, fluids, particles-as-physics
- Breaking or fracturing objects
- Importing custom 3D models as physics objects
- VR / AR
- Native mobile or desktop apps (browser only)

---

## Decision log

| # | Question | Decision |
|---|---|---|
| 1 | Functional requirements FR-1 to FR-22 | Approved as written |
| 2 | Performance targets | 200 bodies at 60 FPS on desktop, 50 bodies at 30 FPS on mobile (NFR-1, NFR-2) |
| 3 | Mobile support | Fully playable on a phone from day one (NFR-4) |
| 4 | Language | JavaScript, because the developer knows it best (C-3) |
| 5 | Sound effects | In scope as a Could (FR-23) |
| 6 | Hosting | Published on GitHub Pages (NFR-9) |
