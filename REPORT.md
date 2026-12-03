# Maze Lab: Navigation Paradigms in a Shared Grid World

## Executive summary

Maze Lab runs three deterministic, client-side navigation strategies against the same four-connected grid. Greedy Best-First Search prioritizes proximity to the goal; recursive spatial subdivision first plans over small regions and then connects local routes; value iteration repeatedly backs up cost-to-go estimates and follows the resulting policy. A breadth-first search is used only as a shortest-path reference and to guarantee that generated mazes are solvable. It is not counted as one of the three contestants.

The simulator reports path steps, explored cells or state evaluations, and measured JavaScript execution time. Results depend on the generated maze, selected dimensions, browser, and hardware. No fixed timing figures are claimed here: the dashboard measures each run on the visitor's device.

## Architecture

- `src/algorithms/types.ts` defines the common maze, result, and trace-event contracts.
- `src/algorithms/common.ts` provides deterministic four-neighbor traversal, cell indexing, and the BFS reference.
- `src/algorithms/greedy.ts` implements Greedy Best-First Search with Manhattan distance and a stable binary min-heap. Trace events expose the current cell, frontier and closed set at each expansion, discoveries, and the final path.
- `src/algorithms/divideAndConquer.ts` recursively partitions the rectangular map until each leaf is at most 4 × 4 cells. Adjacent traversable leaves form a coarse region graph; a region route is selected first, then local BFS connects the portals within each region. If a portal or local route is not traversable, the algorithm explicitly recovers with a global BFS. Partition, traversal, recovery, and path events are recorded.
- `src/algorithms/dynamicProgramming.ts` performs synchronous Bellman cost-to-go sweeps from the goal. The configurable discount and positive step cost define the backup; each sweep records a compact value snapshot and an exact remaining-step field. The latter breaks numerical ties when discounted values saturate on long corridors, allowing the extracted policy to stay cycle-free and shortest in this unit-cost grid.
- `src/maze/generator.ts` contains seeded random-wall, recursive-backtracker corridor, and room/field generators. A BFS solvability check runs after generation; if needed, a randomized monotone corridor is carved. Start/goal and wall cells can also be edited in the UI.
- `src/main.ts` runs each paradigm on the same immutable-in-practice maze snapshot, measures elapsed time with `performance.now()`, and renders its trace to Canvas. The UI and report are bundled as a static Vite site; no application server or runtime API is required.

## Complexity

Let `V = rows × columns` cells, `E ≤ 4V` directed neighbor relations, `F` the number of free cells, `S` the number of value-iteration sweeps, `R` the number of quadtree leaves, and `P` the route length.

### Greedy Best-First Search

- **Worst case:** `O((V + E) log V)` time with the binary heap; `O(V)` search memory. Trace snapshots add space proportional to the recorded closed-set snapshots and frontiers (at most `O(V²)` in the general representation).
- **Typical case:** on open grids, Manhattan guidance strongly points toward the goal and usually expands a narrow region; obstacles and misleading corridors can make the search explore much of the map.
- **Best case:** the goal is adjacent to the start in a clear direction: a small number of heap operations, with heap operations bounded by `O(log V)`.
- **Trade-off:** the heuristic affects search order, not accumulated route cost. Greedy search is not guaranteed to return a shortest path.

### Recursive spatial subdivision

- **Worst case:** quadtree construction visits `O(V)` cells/region area; portal graph construction is `O(E)`; region-graph traversal is `O(R + Q)`, where `Q` is the number of cross-region portals. Local portal connections may each use BFS, giving a conservative `O(R(V + E))` bound; a recovery BFS is `O(V + E)`. Workspace is `O(V + R + Q)`, in addition to the trace.
- **Typical case:** when corridors and rooms align with region boundaries and each small leaf is locally connected, the coarse graph quickly narrows the candidate route. Obstacles can fragment a leaf or make a portal inaccessible; the explicit recovery search preserves correctness.
- **Best case:** start and goal are in one small, connected leaf and a local BFS reaches the goal directly.
- **Trade-off:** the method exposes useful spatial structure and can support hierarchical replanning, but its route is not necessarily globally shortest and local BFS work can be repeated.

### Dynamic programming / value iteration

- **Worst case:** each synchronous sweep evaluates up to `F` states and at most four neighbors, so `O(S(V + E))` time. In a finite unit-cost grid, at most `F` propagation sweeps are needed before no state changes; the implementation stops early at convergence. Storing all value snapshots costs `O(SV)` trace memory; current values, remaining steps, and policy use `O(V)` memory.
- **Typical case:** sweep count is driven by the maze's graph distance and the selected tolerance; open maps settle sooner than long winding corridors. This does more repeated work than a single path search but computes reusable cost-to-go information for many starts.
- **Best case:** start is the goal or values stabilize after very few sweeps.
- **Trade-off:** the value field and arrows reveal global cost structure. A discount below one changes cost magnitudes; in this uniform positive-step-cost grid, the secondary exact step field resolves finite-precision ties while preserving the shortest route. The dashboard still compares path length against BFS.

### Reference BFS and generation

BFS runs in `O(V + E)` time and `O(V)` memory, both for solvability validation and for the shortest-path reference. Generators use `O(V)` storage and work proportional to the grid (plus randomized cell shuffling for some patterns).

## Empirical observations and how to reproduce them

The dashboard is the measurement instrument: use the same displayed grid, then compare its path length, evaluated states, and millisecond timings. Use a fixed `seed` when invoking `generateMaze` from code to reproduce a grid; the UI generates a fresh seed on each request. Browser timing is intentionally measured locally, so results will vary across computers and browser load.

Across small grids, fixed setup and timer overhead can dominate the measured milliseconds, making the three times appear similar. Increasing dimensions increases the number of candidate cells for every method. At higher obstacle densities, greedy search is more likely to follow a heuristic-attractive dead end; recursive partitioning can encounter disconnected local regions and invoke its recovery path; dynamic programming may need additional sweeps to propagate cost through winding corridors. Open grids generally have fewer detours and shorter value-propagation distances. These are structural expectations, not pre-recorded benchmark claims; use the live metrics for empirical measurements on a particular device and maze.

For a reproducible comparison, keep the generated maze unchanged, record its dimensions and pattern, and compare the three cards in one run. The shortest-path label is determined against BFS on that exact maze. A path is considered valid only if the algorithm returns a route; manual edits may deliberately create an unsolvable maze, in which case the simulator reports that condition rather than silently altering the user's edits.

## Robotics trade-offs

- **Warehouse picking:** Greedy search can provide a quick initial route on a mostly static map, but a weighted shortest-path method (such as A*) is preferable when distance or battery cost must be optimal. Value fields can be reused by many robots sharing a destination. Hierarchical partitions can align with aisles and zones, provided portals account for one-way aisles and reservations.
- **Disaster response:** map uncertainty, blocked passages, and communication delays dominate. A hierarchical plan gives responders interpretable regions, while local replanning can adapt near a robot. A static grid's guaranteed-solvability check is not a guarantee about changing real terrain; sensor updates must invalidate stale routes.
- **Autonomous vacuums:** coverage and battery return matter in addition to reaching one goal. A value field can support many local decisions, while simple greedy navigation is cheap for short reactions. Region decomposition can organize rooms, but doorways and dynamic furniture must update the region graph.
- **Latency and memory:** the browser simulator keeps all state in memory and favors explainable traces. On a constrained robot, store compact parent pointers or incremental deltas instead of full visualization snapshots, cap planning time, and fall back to a safe local controller.
- **Dynamic obstacles:** these algorithms solve a static snapshot. A deployed robot should replan when sensors report a changed cell, use hysteresis to avoid route oscillation, and validate the next action before execution. No result from this demo should be interpreted as a safety-certified motion plan.

## Reproducibility and limitations

The algorithms are pure with respect to the provided maze: they do not mutate its walls or endpoints. Tie-breaking and neighbor order are deterministic. The generator accepts an optional seed. The simulator is a four-neighbor, unit-grid abstraction; it does not model robot footprint, turning radius, continuous motion, sensor error, traffic, or physical collision margins. Times are local measurements, not cross-device performance guarantees.
