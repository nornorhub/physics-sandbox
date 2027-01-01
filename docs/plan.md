# Physics Sandbox: Project Plan

**Status:** ✅ Approved v1.0
**Last updated:** 2026-12-13
**Based on:** [requirements.md](requirements.md) v1.0, [design.md](design.md) v1.0

---

## 1. How this plan works

- The work is split into **milestones (M0–M7)**. Each one ends with something **playable, deployed online and tested on a phone** (NFR-4, NFR-9). There is never a long stretch where nothing works.
- Each milestone is split into **tasks** sized for one sitting:
  - **S** is under 1 hour.
  - **M** is 1 to 3 hours.
  - **L** is 3 hours or more. An L task is a warning sign; split it if it feels too big.
- Milestones are done **in order**, because each builds on the one before.
- **M7 = version 1.0**: every Must and Should requirement done. Could requirements go in the backlog (§5).

### Why this order?
1. **Deploy first (M0).** Getting the "boring" pipeline working while the project is empty is easy. Doing it at the end, with a big codebase, is painful.
2. **Spheres before boxes (M1–M2).** Spheres are the simplest shape, so the core engine loop, the solver and the rotation can be proven on easy maths first.
3. **Interaction early (M3).** Grab and throw is the fun part, and touch input is the main mobile risk, so we find out early whether it works on a phone.
4. **The riskiest work (M5, box-box collision) comes as early as its dependencies allow**, with debug tools (M4) built just before it to help.
5. **Optimise last (M6)**, once there's real code to measure. (Design rule: "don't optimise before you measure.")

---

## 2. Definition of Done

A task is **done** only when all of these are true:
- [ ] The code is written and follows the layer rules (ESLint passes).
- [ ] Prettier formatting is applied.
- [ ] New `engine/` code has unit tests, and all tests pass.
- [ ] It works in a desktop browser **and** on a phone.
- [ ] It is committed to git with a clear message.

A **milestone** is done when all its tasks are done, its acceptance criteria pass, and it is **deployed to GitHub Pages**.

---

## 3. Milestones

### M0: Walking skeleton
**Goal:** an empty 3D scene, live on the internet, with all the tooling working.
**Demo:** open the GitHub Pages link on your phone and orbit around an empty floor.
**Covers:** FR-1, FR-2, NFR-3, NFR-7 (tooling), NFR-9

| # | Task | Size |
|---|---|---|
| 0.1 | Create a git repo and a GitHub repository; add `.gitignore` and a README | S |
| 0.2 | Set up the Vite project with the folder layout from design §3 | S |
| 0.3 | Add ESLint + Prettier, including the rule that blocks `three` imports inside `engine/` | M |
| 0.4 | Add Vitest with one trivial passing test | S |
| 0.5 | `render/renderer.js`: scene, camera, lights, shadows, ground plane, resize handling | M |
| 0.6 | OrbitControls working with mouse and touch | S |
| 0.7 | GitHub Actions workflow: lint, then test, then build, then deploy to Pages | M |
| 0.8 | Open the live link on a real phone and check it | S |

**Acceptance criteria:**
- Pushing to `main` automatically deploys the site within a few minutes.
- A deliberate `import 'three'` inside `engine/` fails the lint check.
- The scene fills the screen and can be orbited on desktop and phone.

---

### M1: Falling balls
**Goal:** the engine core: maths, bodies, gravity, fixed timestep, and spheres bouncing on the floor.
**Demo:** tap "Sphere" and watch balls drop and bounce on the floor.
**Covers:** FR-3 (sphere), FR-7, FR-14, FR-15, FR-21, NFR-6

| # | Task | Size |
|---|---|---|
| 1.1 | `Vec3` with unit tests | M |
| 1.2 | `Quat` and `Mat3` with unit tests | M |
| 1.3 | `AABB` with unit tests | S |
| 1.4 | `Sphere` and `Plane` shapes (inertia, AABB) with tests | S |
| 1.5 | `RigidBody` (static versus dynamic, `invMass = 0`) | M |
| 1.6 | `World.step()`: gravity + semi-implicit Euler integration, with a test like "a body falling for 1 s has speed ≈ 9.81 m/s" | M |
| 1.7 | Sphere-plane narrowphase with tests | S |
| 1.8 | Basic contact response: normal impulse + restitution (no friction yet) | M |
| 1.9 | `app/loop.js`: fixed timestep, accumulator, max steps per frame | M |
| 1.10 | `app/entities.js` + `render/mesh-factory.js`: spawn body + mesh together, sync each frame | M |
| 1.11 | Toolbar: Sphere, Pause/Play, Step, Reset buttons (touch-sized) | M |
| 1.12 | FPS + body count display | S |

**Acceptance criteria:**
- A dropped ball bounces, each bounce lower than the last, then comes to rest **without jittering or sinking**.
- Physics behaves the same at 30, 60 and 144 FPS (fixed timestep).
- Pause, Step and Reset work by touch.

---

### M2: Balls hit balls
**Goal:** the proper contact solver, friction and rotation.
**Demo:** a pile of balls that collide, roll and spin.
**Covers:** FR-8 (spheres), FR-9, FR-10 (spheres)

| # | Task | Size |
|---|---|---|
| 2.1 | Broadphase v1: brute-force AABB pair checks, with tests | S |
| 2.2 | Sphere-sphere narrowphase, with tests | S |
| 2.3 | Upgrade the solver to sequential impulses: accumulated impulse clamping, N iterations | L |
| 2.4 | Angular velocity integration + world inertia tensor | M |
| 2.5 | Friction: two tangent impulses clamped by `friction × normal impulse` | M |
| 2.6 | Position correction (Baumgarte + slop) and restitution threshold | M |
| 2.7 | Max speed clamp (tunnelling protection) | S |

**Acceptance criteria:**
- Two equal balls colliding head-on swap velocities (a unit test checks conservation of momentum).
- A ball pushed along the floor starts sliding, then rolls, then slows to a stop.
- 50 balls in a pile settle down without exploding or jittering.

---

### M3: Grab and throw
**Goal:** the core "toy" interaction, working by touch.
**Demo:** grab a ball with your finger and fling it into the others.
**Covers:** FR-5, FR-13, NFR-4

| # | Task | Size |
|---|---|---|
| 3.1 | `input/pointer.js`: unified Pointer Events for mouse and touch | M |
| 3.2 | Picking with Three.js `Raycaster` → find the body | S |
| 3.3 | Grab spring (damped) on a camera-facing plane | M |
| 3.4 | Disable OrbitControls while holding an object; re-enable on release | S |
| 3.5 | Throw on release (the body keeps its velocity) | S |
| 3.6 | Delete selected object + Clear all buttons | S |
| 3.7 | Wake sleeping bodies when grabbed (stub, finished in M6) | S |

**Acceptance criteria:**
- The gesture map in design §8 works exactly as written, on desktop and phone.
- A flick throws objects; a slow release drops them gently.
- No ghost meshes are left after deleting or clearing.

---

### M4: Boxes (part 1) + debug view
**Goal:** add boxes, and build the debug tools needed for the hard part.
**Demo:** boxes tumble onto the floor and land flat; balls bounce off them.
**Covers:** FR-3 (box), FR-6, FR-22

| # | Task | Size |
|---|---|---|
| 4.1 | `Box` shape: inertia tensor, rotated AABB, with tests | M |
| 4.2 | Box-plane narrowphase (up to 4 contact points), with tests | M |
| 4.3 | Sphere-box narrowphase, with tests | M |
| 4.4 | `render/debug-draw.js`: AABBs, contact points + normals, velocity arrows; toggle button | M |
| 4.5 | Random colour per spawned object | S |

**Acceptance criteria:**
- A box dropped at an angle tumbles and comes to rest **flat**, without rocking forever.
- The debug view shows 4 contact points under a box resting on the floor.

---

### M5: Boxes (part 2): box-box and stacking ⚠️ highest risk
**Goal:** box-vs-box collisions and stable stacks.
**Demo:** build a tower of boxes and knock it down with a ball.
**Covers:** FR-8 (complete), FR-10 (complete), FR-11

| # | Task | Size |
|---|---|---|
| 5.1 | SAT: test the 15 axes, find the axis of least overlap; tests with known box positions | L → split if needed |
| 5.2 | Contact points via face clipping (Sutherland–Hodgman), with tests | L → split if needed |
| 5.3 | Edge-edge contact case | M |
| 5.4 | Feature IDs + contact persistence between frames | M |
| 5.5 | Warm starting in the solver | M |
| 5.6 | Tuning: solver iterations, slop, Baumgarte factor | M |

**Acceptance criteria:**
- A stack of **5 boxes** stays standing for at least 30 seconds.
- Boxes slide off a tilted box naturally.
- Unit tests cover face-face, edge-edge and "not touching" cases.

---

### M6: Performance
**Goal:** hit the performance targets.
**Demo:** 200 bodies on a laptop at 60 FPS; 50 on a phone at 30+ FPS.
**Covers:** NFR-1, NFR-2, NFR-8

| # | Task | Size |
|---|---|---|
| 6.1 | Benchmark scene + measure the **baseline** before changing anything | S |
| 6.2 | Profile with browser dev tools; write down where time goes | M |
| 6.3 | Broadphase v2: sweep-and-prune, tested against brute force | M |
| 6.4 | Sleeping (velocity threshold + timer, wake on contact or grab) | M |
| 6.5 | No-allocation audit of `world.step()` (scratch vectors) | M |
| 6.6 | Mobile render settings: pixel ratio cap, shadow map size | S |
| 6.7 | Interpolated rendering (`alpha`) for smooth motion | M |
| 6.8 | Measure again and record results in the README | S |

**Acceptance criteria:** NFR-1, NFR-2 and NFR-8 targets met and recorded.

---

### M7: Version 1.0 polish 🎉
**Goal:** everything in v1 scope is finished and released.
**Covers:** FR-18, FR-19, remaining polish

| # | Task | Size |
|---|---|---|
| 7.1 | Settings panel (lil-gui): gravity, bounciness, friction, iterations, debug toggles; collapsed on mobile | M |
| 7.2 | Presets: box tower, domino line, ball pit | M |
| 7.3 | UI polish pass on phone screen sizes | M |
| 7.4 | Cross-browser check: Chrome, Edge, Firefox, Safari (desktop + mobile) | M |
| 7.5 | Fix bugs found during the checks | ? |
| 7.6 | Tag the release `v1.0.0` and write a changelog | S |

**Acceptance criteria:** every Must and Should requirement is done and checked off in the traceability table (design §11).

---

## 4. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Box-box collision (M5) is buggy or hard to get right | High | High | Debug view built first (M4); unit tests with known cases; split L tasks |
| Stacks jitter or sink | High | Medium | Warm starting, slop, iteration tuning (M5); sleeping (M6) |
| Touch controls conflict (grab vs orbit) on phones | Medium | High | Done early (M3) and tested on a real phone |
| Phone too slow for 50 bodies | Medium | Medium | Measure early with FPS display (M1); dedicated performance milestone (M6) |
| Losing motivation during long "invisible" work | Medium | High | Every milestone ends with a playable demo |
| Scope creep (adding Coulds too early) | Medium | Medium | Coulds wait in the backlog until v1.0 ships |

---

## 5. Backlog (after v1.0, Could requirements)

| Item | Requirement | Notes |
|---|---|---|
| Collision sounds + mute | FR-23 | Uses `world.onCollision` |
| Explosion tool | FR-16 | Uses `world.applyImpulse` |
| Slow motion | FR-17 | `timeScale` is already in the game loop |
| More shapes (cylinder, capsule, ramps) | FR-4 | May need GJK (design D-2) |
| Joints: ropes, springs, hinges | FR-12 | New `engine/constraints/` |
| Save and load scenes | FR-20 | `app/storage.js` |
| Island-based sleeping | — | If per-body sleeping causes problems |

---

## Decision log

| # | Question | Decision |
|---|---|---|
| 1 | Milestone order | **M0 → M7 as written**, approved 2026-12-13 |
| 2 | Who writes the code? | **B:** Claude writes the code; the developer reviews it and asks questions |
| 3 | Task tracking | **GitHub Issues + GitHub Milestones** (one issue per task, one GitHub milestone per M0–M7). This file stays the overview; GitHub tracks progress. |
| 4 | Git workflow | **One branch + pull request per task.** Branch names look like `m1/vec3-math`. Each PR links its issue (`Closes #N`), and CI runs lint, tests and build on it. Only the developer merges; Claude never merges its own PRs. Exception: the initial M0 setup commit goes straight to `main`. |
| 5 | Who reviews and merges from M1? (2026-12-31, updates 2 and 4) | The developer asked to step out of the loop. A review agent checks every PR, Claude fixes what it finds and merges once CI passes, through to v1.0. Small related tasks may share one PR. |
