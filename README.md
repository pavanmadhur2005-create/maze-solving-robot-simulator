# Maze-Solving Robot Simulator

A browser-based simulator comparing Greedy Best-First Search, recursive spatial subdivision, and Dynamic Programming value iteration on the same editable maze. It is a static client-side app: no backend service or account is required to run it.

## Features

- Random-wall, recursive-backtracker corridor, and room/obstacle-field maze generators.
- Grid sizes from 5 × 5 through 45 × 45 and obstacle density from 5% to 40%.
- Seedable generation, BFS-verified solvability, manual wall/start/goal editing.
- Three isolated algorithm modules with distinct trace events and a shared Canvas renderer.
- Play, pause, step, reset, and speed controls; simultaneous side-by-side traces.
- Configurable Dynamic Programming discount factor and positive step cost.
- Path length, explored/evaluated states, high-resolution elapsed time, and shortest-path comparison against BFS.
- In-app technical report at **Technical report**, also available as [`REPORT.md`](./REPORT.md).
- GitHub Actions workflow for test, production build, and GitHub Pages deployment.

## Run locally

Requires Node.js 20 or newer and npm.

```powershell
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. The production files are written to `dist/`; `npm run preview` serves that build locally.

## Project map

```text
src/
  algorithms/
    common.ts                 Grid helpers and BFS reference
    greedy.ts                 Greedy Best-First Search
    divideAndConquer.ts       Quadtree region graph and portal routing
    dynamicProgramming.ts     Bellman value iteration and policy extraction
    types.ts                  Shared maze, trace, and result types
  maze/
    generator.ts              Seeded maze patterns and solvability repair
  main.ts                     UI, benchmark, playback, Canvas rendering
  style.css                   Responsive presentation
tests/
  algorithms.test.ts          Search validity, optimality, and generator tests
.github/workflows/pages.yml   CI and GitHub Pages publishing
REPORT.md                     Design, complexity, observations, and robotics notes
```

## Algorithms and metrics

Greedy uses Manhattan distance to order its open set; it is fast on favorable layouts but is not guaranteed to find a shortest path. Divide-and-conquer recursively creates regions no larger than 4 × 4, connects traversable region portals, and falls back to global BFS when local routing fails. Value iteration backs up discounted step costs from the goal and extracts a descending-value policy. All three are run against the same maze and compared with BFS's shortest route.

The measurement definitions and detailed complexity discussion are in [`REPORT.md`](./REPORT.md). Times are measured on the visitor's browser and vary with hardware, browser load, and the maze.

## GitHub Pages deployment

The workflow at `.github/workflows/pages.yml` runs tests and a production build on pushes to `main`, then publishes the `dist/` artifact to GitHub Pages.

1. Create an empty public GitHub repository and copy its HTTPS clone URL.
2. From this project folder, configure and push the source:

   ```powershell
   git init
   git add .
   git commit -m "Build maze navigation simulator"
   git branch -M main
   git remote add origin https://github.com/<OWNER>/<REPOSITORY>.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
4. Open **Actions** and wait for **Deploy to GitHub Pages** to finish. The job summary prints the public URL; for a project site it is normally `https://<OWNER>.github.io/<REPOSITORY>/`.
5. Verify the printed URL in a browser. The Pages deployment is client-only and includes no runtime API.

GitHub account credentials and repository ownership are intentionally not stored in this project. A repository owner must create the repository and authorize the push. Deployment can only be verified after that authenticated push and Pages workflow complete.
cd "C:\Users\viva\Documents\maze solving robot01"
git --version
git status
git add .
git commit -m "Publish maze simulator"
git branch -M main

