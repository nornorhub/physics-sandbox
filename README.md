# Physics Sandbox

A browser-based 3D physics sandbox: spawn objects, throw them around, knock things over and watch them react. It works on desktop and phone.

Rendering uses [Three.js](https://threejs.org/). The **physics engine is written from scratch** for this project, with no physics libraries.

**Play it:** https://nornorhub.github.io/physics-sandbox/

## Project documents

This project follows the software development lifecycle, one phase at a time:

| Phase | Document | Status |
|---|---|---|
| Requirements | [docs/requirements.md](docs/requirements.md) | ✅ Approved |
| Design | [docs/design.md](docs/design.md) | ✅ Approved |
| Planning | [docs/plan.md](docs/plan.md) | ✅ Approved |
| Implementation | GitHub Issues and Milestones | In progress |

## Performance

Measured on 2026-12-31 in Chrome 159, on a desktop PC with a GeForce RTX 5060.

| Scene | Target | Result |
|---|---|---|
| 200 objects falling into a pile, 1920×1080 | 60 FPS | 60 FPS |
| 50 objects, phone-sized screen, processor slowed down 6 times | 30 FPS | 60 FPS |

The second row imitates a phone's processor, but not its graphics chip, so it's no replacement for a test on a real phone.

Time the physics needs for one step, from `npm run benchmark`. At 60 FPS, physics and drawing together have 16.7 ms.

| Objects in a walled pit | Before optimising | After |
|---|---|---|
| 200, falling | 1.45 ms | 1.2 ms |
| 200, at rest | 1.54 ms | 0.03 ms |
| 500, falling | 5.3 ms | 3.9 ms |
| 500, at rest | 6.7 ms | 0.2 ms |

Most of the gain comes from letting resting objects sleep.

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
