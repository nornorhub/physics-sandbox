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
| `npm run lint` | Checks the code for mistakes |
| `npm run format` | Tidies the code layout |
| `npm run build` | Builds the finished site into `dist/` |
| `npm run preview` | Shows the finished site on this computer |

If Windows PowerShell blocks `npm`, type `npm.cmd` instead.

GitHub runs the lint, formatting, test and build checks on every pull request. Merging into `main` publishes the site.
