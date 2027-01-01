# Physics Sandbox: Design

**Status:** ✅ Approved v1.0
**Last updated:** 2026-12-13
**Implements:** [requirements.md](requirements.md) v1.0

This document describes **how** the sandbox will be built. Requirements are referenced by ID (FR-x, NFR-x, C-x).

---

## 1. Architecture overview

The code is split into five layers. The most important rule: **the physics engine knows nothing about Three.js, the UI or the browser.** It is pure math and data (NFR-7, C-2).

```mermaid
flowchart TD
    App["app/<br/>wiring, game loop, presets, audio"]
    UI["ui/<br/>toolbar, settings panel, stats"]
    Input["input/<br/>pointer + touch, grab tool"]
    Render["render/<br/>Three.js scene, meshes, debug draw"]
    Engine["engine/<br/>math, bodies, collision, solver"]

    App --> UI
    App --> Input
    App --> Render
    App --> Engine
    Input --> Render
    Input --> Engine
    Render --> Engine
```

Arrows mean "imports from." There are **no arrows out of `engine/`**.

### Dependency rules
| Layer | May import | Must not import |
|---|---|---|
| `engine/` | Only itself | `three`, the DOM, anything else in `src/` |
| `render/` | `three`, `engine/` (read-only) | `ui/`, `input/`, `app/` |
| `input/` | `render/`, `engine/` | `ui/`, `app/` |
| `ui/` | `lil-gui`, DOM | `engine/` internals (it changes settings through `app/`) |
| `app/` | Everything | — |

These rules are **enforced automatically** with ESLint's `no-restricted-imports` rule on the `engine/` folder, so a mistake fails the lint check instead of slipping in.

---

## 2. Conventions

- **Units:** SI units: metres, kilograms, seconds. Default gravity is `(0, -9.81, 0)`.
- **Axes:** Y is up, matching Three.js.
- **Rotations:** stored as quaternions (no gimbal lock), converted to a 3×3 matrix when needed.
- **Static bodies** (ground, ramps) have `invMass = 0`. The solver treats them as infinitely heavy, so no special-case code is needed.
- **Types:** JSDoc comments on every public engine function and class (C-3).

---

## 3. Folder layout

```
physics-sandbox/
├── index.html
├── package.json
├── vite.config.js
├── eslint.config.js
├── docs/
│   ├── requirements.md
│   ├── design.md
│   └── plan.md
├── benchmarks/                 # physics speed, `npm run benchmark`
├── src/
│   ├── main.js                 # entry point: creates App
│   ├── engine/                 # ⛔ no Three.js, no DOM
│   │   ├── index.js            # public API (only file other layers import)
│   │   ├── math/               # vec3.js, quat.js, mat3.js, aabb.js
│   │   ├── shapes/             # sphere.js, box.js, plane.js
│   │   ├── body.js             # RigidBody
│   │   ├── world.js            # World: owns bodies, runs step()
│   │   ├── collision/
│   │   │   ├── broadphase.js   # finds pairs that *might* touch
│   │   │   ├── narrowphase/    # sphere-sphere.js, box-box.js, …
│   │   │   └── contact.js      # Contact / ContactPoint data
│   │   ├── solver/
│   │   │   ├── contact-solver.js
│   │   │   ├── axis.js         # pushes along one direction
│   │   │   └── grab.js         # pulls a held body
│   │   └── sleeping.js
│   ├── render/
│   │   ├── renderer.js         # Three.js scene, camera, lights, shadows
│   │   ├── mesh-factory.js     # shape → Three.js mesh
│   │   └── debug-draw.js       # wireframes, contacts, velocity arrows
│   ├── input/
│   │   ├── pointer.js          # unified mouse + touch (Pointer Events)
│   │   ├── drag-target.js      # where a dragged object should go
│   │   └── grab-tool.js        # pick, drag, throw
│   ├── ui/
│   │   ├── toolbar.js          # spawn / delete / pause buttons
│   │   ├── settings-panel.js   # lil-gui
│   │   └── stats.js            # FPS + body count
│   └── app/
│       ├── app.js              # creates and connects all layers
│       ├── loop.js             # fixed-timestep game loop
│       ├── entities.js         # keeps body ↔ mesh pairs together
│       ├── settings.js         # starting values of the settings
│       ├── presets.js          # box tower, dominoes, ball pit
│       ├── storage.js          # save/load (Could)
│       └── audio.js            # collision sounds (Could)
└── tests/
    ├── app/
    ├── engine/                 # mirrors src/engine/
    └── input/
```

---

## 4. Core data structures (engine)

### Math
| Type | Contents | Notes |
|---|---|---|
| `Vec3` | `x, y, z` | Mutable. Methods like `add`, `scale`, `dot`, `cross` modify in place and return `this` for chaining. |
| `Quat` | `x, y, z, w` | Unit quaternion for orientation. |
| `Mat3` | 9 numbers | Used for inertia tensors and rotating vectors. |
| `AABB` | `min: Vec3, max: Vec3` | Axis-aligned bounding box for the broadphase. |

**Performance rule:** the `step()` hot path must not create new objects every frame. Temporary vectors are reused from module-level "scratch" variables. Creating thousands of short-lived objects per frame causes garbage-collection stutter, which is especially visible on phones (NFR-2).

### Shapes
Each shape knows its own geometry but not where it is in the world.

| Shape | Data | Provides |
|---|---|---|
| `Sphere` | `radius` | `computeInertia(mass)`, `computeAABB(position, orientation)` |
| `Box` | `halfExtents: Vec3` | same |
| `Plane` | `normal: Vec3`, `offset` | Static only (the ground) |

New shapes (FR-4) are added by writing one new shape file plus its narrowphase functions. Nothing else changes.

### RigidBody
```
RigidBody
  id                     unique number
  shape                  Sphere | Box | Plane
  position               Vec3
  orientation            Quat
  linearVelocity         Vec3
  angularVelocity        Vec3
  force, torque          Vec3   (accumulated each step, then cleared)
  mass, invMass          number (invMass = 0 → static)
  invInertiaLocal        Vec3   (diagonal; spheres and boxes only need this)
  invInertiaWorld        Mat3   (recomputed each step from orientation)
  restitution            number (bounciness, 0–1)
  friction               number
  sleeping, restTime
  aabb                   AABB
  prevPosition, prevOrientation   (for smooth rendering, see §6)
```

### Contacts
```
Contact (one per touching pair)
  bodyA, bodyB
  normal                 Vec3, points from A to B
  points[]               up to 4 ContactPoints (a box resting flat needs 4)

ContactPoint
  rA, rB                 offset from each body's centre to the point
  penetration            how deep they overlap
  normalImpulse          accumulated impulse along the normal
  tangentImpulse[2]      accumulated friction impulses
  featureId              identifies "which corner touched which face"
```
`featureId` lets us recognise the **same** contact point on the next frame and reuse its impulse (warm starting, §5.4). This is the key to stable stacks (FR-11).

### World (the engine's public API)
```js
const world = new World({ gravity, iterations });
world.addBody(body);
world.removeBody(body);
world.step(dt);                 // advance by one fixed timestep
world.bodies;                   // read-only list
world.contacts;                 // read-only, for debug draw
world.onCollision(callback);    // impact events, for audio (FR-23)
world.applyImpulse(body, impulse, point);  // throw, explode (FR-13, FR-16)
```

---

## 5. Algorithms

### 5.1 One simulation step
Each call to `world.step(dt)` does this, in order:

```mermaid
flowchart LR
    A[Broadphase<br/>candidate pairs] --> B[Narrowphase<br/>contacts]
    B --> C[Apply forces<br/>gravity]
    C --> D[Integrate<br/>velocities]
    D --> E[Solve<br/>contacts]
    E --> F[Integrate<br/>positions]
    F --> G[Update<br/>sleeping]
    G --> H[Emit collision<br/>events]
```

1. **Broadphase:** cheaply find pairs whose bounding boxes overlap.
2. **Narrowphase:** for each candidate pair, run the exact shape-vs-shape test and produce contact points. Their arrival speeds are noted now, before gravity is added. Otherwise a fully bouncy ball would jump a little higher every time.
3. **Apply forces:** add gravity and a little air resistance to each awake, dynamic body. Without air resistance, tall towers can keep swaying very slightly for a long time.
4. **Integrate velocities:** `v += (F · invMass) · dt` and `ω += invInertiaWorld · τ · dt`.
5. **Solve contacts:** adjust velocities so bodies stop moving into each other, then apply bounce and friction (§5.4).
6. **Integrate positions:** `x += v · dt` and update the orientation from `ω`.
7. **Sleeping:** put bodies that have been still for a while to sleep (§5.5).
8. **Events:** report impacts above a threshold, for sound effects.

Each step is done as **two half-steps** that go through all of this. For the same amount of work, more small steps keep tall stacks much steadier than more solver rounds do. Fast objects also move half as far between checks.

**Integrator:** semi-implicit (symplectic) Euler: update velocity first, then move using the *new* velocity. It is as simple as basic Euler but much more stable, and it doesn't slowly gain energy (NFR-5).

### 5.2 Broadphase
Testing every pair exactly is O(n²): 200 bodies would mean about 20,000 exact tests per step. The broadphase filters these down using AABBs.

- **v1:** brute-force AABB checks. Simple and obviously correct.
- **v2:** **sweep-and-prune**. Sort AABBs along the x-axis and only compare boxes whose x-ranges overlap. This is roughly O(n log n), and nearly O(n) when objects barely move between frames.

Both sit behind the same interface (`findPairs(onPair)`), so swapping one for the other changes nothing else. The brute-force version stays as a reference to test against.

### 5.3 Narrowphase
A dispatch table picks the right test for each pair of shape types:

| | Plane | Sphere | Box |
|---|---|---|---|
| **Sphere** | sphere-plane | sphere-sphere | sphere-box |
| **Box** | box-plane | sphere-box | **box-box** |

- Sphere tests are short closed-form math.
- **box-box** uses the **Separating Axis Theorem (SAT)**. It tests 15 axes: 3 face normals per box plus 9 edge-edge cross products. If any axis separates the boxes, they aren't touching. Otherwise the axis with the smallest overlap gives the contact normal. Contact points come from **clipping** the incident face against the reference face (Sutherland–Hodgman). This produces up to 8 points. A box resting flat has 4, which it needs to stay stable. Dropping the extra ones wasn't worth it: it costs more code, and points that come and go make stacks less steady.

### 5.4 Contact solver: sequential impulses
This is the approach used by Box2D and most game engines (Erin Catto's design).

For each contact point, repeated N times (8 on desktop, 5 on mobile, in each half-step):
1. Compute the relative velocity at the contact point.
2. Compute the impulse that would make the normal velocity zero (or bounce back, for restitution).
3. **Clamp the *accumulated* impulse** so it never pulls bodies together. Clamping the total, not each individual impulse, is what makes it converge.
4. **Friction:** apply impulses along two tangent directions, clamped to `friction × normalImpulse` (Coulomb's law). The two are limited together, so grip is the same in every direction.

Supporting techniques:
- **There and back:** rounds alternate between going up and down the list of contacts, and each contact solves its points forwards and then backwards. Solving in one fixed order makes towers sway.
- **Warm starting:** start each frame from last frame's impulses (matched using `featureId`). Without it, stacks jitter and sink. It is skipped for points that already move apart faster than 0.5 m/s, because repeating an impact would add energy.
- **Position correction (split impulses):** a small extra push to undo overlap, with a "slop" of 5 mm tolerated so resting bodies don't jitter. The push uses a separate speed that only lasts for one step. The original plan (Baumgarte) adds it to the real speed, which makes overlapping objects pop apart.
- **Restitution threshold:** only bounce when bodies hit each other faster than about 0.5 m/s. Otherwise resting objects buzz constantly.
- **Contact margin:** surfaces less than 2 cm apart already count as a contact, but may still close the gap. Objects then land gently instead of first sinking in.
- **Rolling resistance:** a small twist that slows rolling. A perfectly hard, round ball would otherwise roll forever.

### 5.5 Sleeping
Bodies that have come to rest are put to sleep: they skip integration and solving. This saves a lot of work when most objects are resting (NFR-1, NFR-2) and removes the last bit of movement in stacks.

It happens per **island**, a group of bodies that touch each other, directly or through others. Static bodies, such as the floor, don't connect islands.
- An island falls asleep when all its bodies have stayed below 0.06 m/s and 0.1 rad/s for 0.5 s.
- It wakes as a whole when an awake body touches it, the user grabs part of it, something it touched is moved or removed, or a setting changes.
- Contacts between sleeping bodies are kept, so a stack continues where it left off instead of jolting.

The first version of this design put bodies to sleep one at a time, which can freeze or wake stacks incorrectly.

### 5.6 Tunnelling (FR-8)
Fast, small objects can pass through each other between frames. For "normal speeds":
- The fixed 60 Hz step keeps per-step movement small.
- Speed is capped, at about 50 m/s by default.
- Continuous collision detection is out of scope for v1.

---

## 6. Game loop (fixed timestep)

Physics always advances in fixed `1/60 s` steps, no matter the screen's frame rate (NFR-6):

```js
const FIXED_DT = 1 / 60;
const MAX_STEPS_PER_FRAME = 4;            // prevents the "spiral of death"

function frame(now) {
  let elapsed = Math.min((now - last) / 1000, 0.25);   // cap after tab switches
  last = now;
  if (!paused) accumulator += elapsed * timeScale;     // timeScale = slow-mo (FR-17)

  let steps = 0;
  while (accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
    world.step(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }

  const alpha = accumulator / FIXED_DT;   // how far between two physics steps
  renderer.sync(world, alpha);            // interpolate prev → current pose
  renderer.render();
  requestAnimationFrame(frame);
}
```

- **Single step (FR-15):** while paused, the Step button calls `world.step(FIXED_DT)` once.
- **Interpolation:** the renderer blends between the previous and current physics poses using `alpha`. Motion then looks smooth on 120 Hz screens and on phones that drop frames.

---

## 7. Rendering (Three.js)

- `entities.js` keeps each body and its mesh together: `{ body, mesh }`, linked by `body.id`. Spawning creates both; deleting removes both. This avoids "ghost" meshes with no body behind them, or bodies with no mesh.
- Each frame, `renderer.sync()` copies the interpolated position and orientation of each body onto its mesh. **Data only flows engine → renderer, never back.**
- **Mobile settings** (NFR-2): pixel ratio capped at 2, shadow map 1024² on phones (2048² on desktop), one shadow-casting light.
- **Debug draw (FR-22):** a separate group of lines and points that can be toggled: wireframe AABBs, contact points and normals, and velocity arrows.

---

## 8. Input and interaction

All input uses **Pointer Events**, so mouse, touch and pen go through one code path (NFR-4).

| Gesture | Desktop | Mobile |
|---|---|---|
| Grab and throw an object (FR-13) | Left-drag on an object | One finger on an object |
| Orbit camera (FR-2) | Left-drag on empty space | One finger on empty space |
| Pan | Right-drag | Two-finger drag |
| Zoom | Scroll wheel | Pinch |
| Select an object, to delete it | Click it, or press and drag it | Tap it, or press and drag it |
| Deselect | Click empty space | Tap empty space |

Only the first finger can grab. While it holds an object, the camera stays still and other fingers do nothing.

**Grab tool:**
1. On pointer down, raycast against the meshes with Three.js's `Raycaster` to find the body under the pointer.
2. If it hits, **disable OrbitControls** and remember the grab point on the body.
3. While dragging, move a target point on a camera-facing plane, or along the floor where that plane would go below it. A limited **pull**, solved together with the contacts, moves the grab point toward the target, so the object can still collide while held.
4. On release, remove the spring. The body keeps the velocity it had, which makes **throwing** happen naturally with no extra code.

---

## 9. UI

- **Toolbar** (plain HTML and CSS, large touch-friendly buttons): Sphere, Box, Delete, Clear, Pause/Play, Step, Reset, Scenes.
- **Settings panel** (`lil-gui`, collapsed by default on mobile): gravity, bounciness, friction, speed, solver rounds ("stack firmness") and the debug view.
- **Stats:** FPS and body count in a corner (FR-21).

---

## 10. Tooling

| Tool | Purpose |
|---|---|
| **Vite** | Dev server with instant reload; production build |
| **three** | Rendering (C-1) |
| **lil-gui** | Settings panel (C-5) |
| **Vitest** | Unit tests. Same configuration as Vite, Jest-style API |
| **ESLint + Prettier** | Linting and formatting (NFR-7); ESLint also enforces the layer rules in §1 |
| **Git + GitHub** | Version control |
| **GitHub Actions** | On every push: lint, then test, then build, then deploy to **GitHub Pages** (NFR-9) |

---

## 11. Requirements traceability

Checked for version 1.0.0. ✅ = done, 🔶 = partly checked, ⏳ = a Could, left for later.

| Requirement | Where it's handled | 1.0.0 |
|---|---|---|
| FR-1, FR-2 | `render/renderer.js`, OrbitControls | ✅ |
| FR-3, FR-4, FR-5, FR-6 | `ui/toolbar.js`, `app/entities.js`, `engine/shapes/` | ✅ balls and boxes; more shapes ⏳ |
| FR-7, FR-10 | `engine/world.js` (forces, integration) | ✅ |
| FR-8, FR-9 | `engine/collision/`, `engine/solver/` | ✅ |
| FR-11 | Warm starting (§5.4), sleeping (§5.5) | ✅ |
| FR-12 | Future `engine/constraints/` | ⏳ |
| FR-13 | `input/grab-tool.js`, `engine/solver/grab.js` | ✅ |
| FR-14, FR-15, FR-17 | `app/loop.js` | ✅ |
| FR-16 | `engine/world.js` `applyImpulse` + toolbar | ⏳ |
| FR-18 | `ui/settings-panel.js` | ✅ |
| FR-19 | `app/presets.js` | ✅ |
| FR-20 | Future `app/storage.js` | ⏳ |
| FR-21, FR-22 | `ui/stats.js`, `render/debug-draw.js` | ✅ |
| FR-23 | `world.onCollision` + future `app/audio.js` (Web Audio API) | ⏳ |
| NFR-1, NFR-2, NFR-8 | Broadphase (§5.2), sleeping (§5.5), few allocations in hot path (§4), mobile render settings (§7) | 🔶 met on a fast PC and a simulated phone; no mid-range laptop or real phone measured |
| NFR-3 | Standard web APIs, WebGL 2 message in `main.js` | 🔶 Chrome and Edge checked; Firefox, Safari and real phones still to do ([#73](https://github.com/nornorhub/physics-sandbox/issues/73)) |
| NFR-4 | Pointer Events (§8), toolbar (§9) | 🔶 checked with simulated touch |
| NFR-5, NFR-6 | Symplectic Euler, fixed timestep, warm starting, slop | ✅ |
| NFR-7 | Layer rules (§1), ESLint/Prettier, Vitest | ✅ |
| NFR-9 | GitHub Actions → Pages | ✅ |

---

## 12. Key design decisions (✅ all approved 2026-12-13, recommended option chosen)

Each decision lists the options, a recommendation and the reasoning. Real teams record these as **ADRs (Architecture Decision Records)**.

### D-1: Solver approach
| Option | Pros | Cons |
|---|---|---|
| **A. Sequential impulses** ⭐ | The industry standard (Box2D, Bullet); lots of learning material; physically meaningful impulses | Stacks need warm starting to be stable |
| B. Position-based dynamics (XPBD) | Very stable; constraints such as ropes are easy | Less intuitive for rigid-body collisions; fewer learning resources |

**Recommendation: A.** It teaches the "classic" physics engine, and stacking stability is solved with known techniques.

### D-2: Box-box collision
| Option | Pros | Cons |
|---|---|---|
| **A. SAT + clipping** ⭐ | Gives full contact manifolds (stable resting boxes); easy to visualise and debug | Box-specific; each new shape needs new code |
| B. GJK + EPA | Works for *any* convex shape | Gives only one contact point per frame, which needs extra caching to stabilise; harder to debug |

**Recommendation: A.** We only need boxes and spheres for the Musts. GJK can come later if we add cylinders (FR-4).

### D-3: Math representation
| Option | Pros | Cons |
|---|---|---|
| **A. Mutable classes (`Vec3`) + scratch reuse** ⭐ | Readable; easy to debug | Need discipline to avoid allocations |
| B. Typed arrays (Structure of Arrays) | Fastest | Much harder to read; overkill for 200 bodies |

**Recommendation: A.** Readability matters more for a learning project, and A meets the performance targets.

### D-4: Meshes
| Option | Pros | Cons |
|---|---|---|
| **A. One mesh per body** ⭐ | Simple; per-object colour is trivial | One draw call per body |
| B. `InstancedMesh` per shape type | Few draw calls, much faster at scale | More complex to add and remove objects |

**Recommendation: A for now.** 200 draw calls is fine. `mesh-factory.js` hides the choice, so we can switch to B later if profiling shows draw calls are the bottleneck.

### D-5: Picking (finding the object under the pointer)
| Option | Pros | Cons |
|---|---|---|
| **A. Three.js `Raycaster`** ⭐ | Already exists and is well tested | Depends on meshes matching bodies (they do) |
| B. Write a raycast into the engine | More learning; works without a renderer | More code to write before anything is playable |

**Recommendation: A.** An engine raycast can be added later if needed, e.g. for gameplay.

---

## Decision log

| # | Question | Decision |
|---|---|---|
| D-1 | Solver approach | A: sequential impulses with warm starting |
| D-2 | Box-box collision | A: SAT + clipping (GJK possible later for new shapes) |
| D-3 | Math representation | A: mutable `Vec3`/`Quat`/`Mat3` classes, no allocations in the hot path |
| D-4 | Meshes | A: one mesh per body, behind `mesh-factory.js` |
| D-5 | Picking | A: Three.js `Raycaster` |
| — | Phone gesture map (§8) | Approved as written |
