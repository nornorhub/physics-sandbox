# Physics Sandbox

A browser-based 3D physics sandbox: spawn objects, throw them around, knock things over and watch them react. It works on desktop and phone.

Rendering uses [Three.js](https://threejs.org/). The **physics engine is written from scratch** for this project, with no physics libraries.

**Play it:** https://nornorhub.github.io/physics-sandbox/

Version 1.0 was tested in Chrome and Edge on a computer. It should also work in Firefox and Safari, but that hasn't been checked yet ([#73](https://github.com/nornorhub/physics-sandbox/issues/73)).

## How to play

| | Mouse | Touch |
|---|---|---|
| Grab and throw | Drag an object | Drag an object |
| Select, then Delete | Click an object | Tap an object |
| Turn the camera | Drag the floor or sky | Drag the floor or sky |
| Move the camera | Drag with the right button | Drag with two fingers |
| Zoom | Scroll | Pinch |

**Scenes** has a tower, dominoes and a ball pit. **Settings** changes gravity, bounciness, friction and speed.

## Project documents

This project follows the software development lifecycle, one phase at a time:

| Phase | Document | Status |
|---|---|---|
| Requirements | [docs/requirements.md](docs/requirements.md) | ✅ Approved |
| Design | [docs/design.md](docs/design.md) | ✅ Approved |
| Planning | [docs/plan.md](docs/plan.md) | ✅ Approved |
| Implementation | GitHub Issues and Milestones, [CHANGELOG.md](CHANGELOG.md) | ✅ Version 1.0.0 |

## Performance

Measured on 2026-12-31 in Chrome 159, on a desktop PC with a GeForce RTX 5060.

| Scene | Target | Result |
|---|---|---|
| 200 objects falling into a pile, 1920×1080 | 60 FPS | 60 FPS |
| 50 objects, phone-sized screen, processor slowed down 6 times | 30 FPS | 60 FPS |
| First picture on a simulated slow 4G connection, processor slowed down 4 times | 3 s | 2.5 s |

The second row imitates a phone's processor, but not its graphics chip, so it's no replacement for a test on a real phone.

Time the physics needs for one step, from `npm run benchmark`. At 60 FPS, physics and drawing together have 16.7 ms.

| Objects in a walled pit | Before M6 | After |
|---|---|---|
| 200, falling | 1.3 ms | 1.9 ms |
| 200, at rest | 1.5 ms | 0.07 ms |
| 500, falling | 4.8 ms | 6.4 ms |
| 500, at rest | 6.0 ms | 0.3 ms |

Resting objects sleep, so they cost almost nothing. Moving ones cost a bit more than before: each step is now done as two half-steps, which keeps tall towers steady.

## Development

You need [Node.js](https://nodejs.org/) 24, or 26 and newer. Then, in the project folder:

```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site on this computer and updates it as you save |
| `npm run dev:phone` | Same, but phones on the same Wi-Fi can open it too |
| `npm test` | Runs the tests |
| `npm run benchmark` | Measures how fast the physics is |
| `npm run lint` | Checks the code for mistakes |
| `npm run format` | Tidies the code layout |
| `npm run build` | Builds the finished site into `dist/` |
| `npm run preview` | Shows the finished site on this computer |

If Windows PowerShell blocks `npm`, type `npm.cmd` instead.

GitHub runs the lint, formatting, test and build checks on every pull request. Merging into `main` publishes the site.
