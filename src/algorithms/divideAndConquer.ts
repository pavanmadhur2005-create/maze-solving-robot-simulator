import { breadthFirstSearch, cellId, isWalkable, neighbors } from "./common";
import type { AlgorithmResult, Cell, Maze, Region, TraceStep } from "./types";

interface LeafRegion extends Region {
  id: number;
}

interface Portal {
  from: number;
  to: number;
  fromCell: Cell;
  toCell: Cell;
}

const LEAF_SIDE = 4;

export function divideAndConquerSearch(maze: Maze): AlgorithmResult {
  const trace: TraceStep[] = [];
  const leaves: LeafRegion[] = [];
  const leafForCell = new Int32Array(maze.width * maze.height).fill(-1);
  let subdivisionId = 0;

  function split(row: number, col: number, height: number, width: number, depth: number): void {
    const region: Region = { row, col, height, width, depth };
    const eventId = subdivisionId++;
    trace.push({ kind: "subdivide", region, regionId: eventId });

    if (height <= LEAF_SIDE && width <= LEAF_SIDE) {
      const leaf: LeafRegion = { ...region, id: leaves.length };
      leaves.push(leaf);
      for (let r = row; r < row + height; r++) {
        for (let c = col; c < col + width; c++) {
          leafForCell[cellId({ row: r, col: c }, maze.width)] = leaf.id;
        }
      }
      return;
    }

    const rowParts = height > LEAF_SIDE ? [Math.floor(height / 2), height - Math.floor(height / 2)] : [height];
    const colParts = width > LEAF_SIDE ? [Math.floor(width / 2), width - Math.floor(width / 2)] : [width];
    let childRow = row;
    for (const partHeight of rowParts) {
      let childCol = col;
      for (const partWidth of colParts) {
        split(childRow, childCol, partHeight, partWidth, depth + 1);
        childCol += partWidth;
      }
      childRow += partHeight;
    }
  }

  split(0, 0, maze.height, maze.width, 0);

  if (!isWalkable(maze, maze.start) || !isWalkable(maze, maze.goal)) {
    return { algorithm: "divide-and-conquer", success: false, path: [], exploredCount: 0, trace };
  }

  const portals = buildPortals(maze, leafForCell);
  const startRegion = leafForCell[cellId(maze.start, maze.width)];
  const goalRegion = leafForCell[cellId(maze.goal, maze.width)];
  const regionPath = findRegionPath(leaves.length, portals, startRegion, goalRegion);
  const explored = new Uint8Array(maze.width * maze.height);
  const path: Cell[] = [];
  let current = maze.start;

  if (regionPath) {
    for (const portal of regionPath) {
      const allowed = cellsForRegion(leafForCell, portal.from);
      const segment = breadthFirstSearch(maze, current, portal.fromCell, allowed);
      recordExplored(segment.explored, explored, trace, portal.from, maze.width);
      if (!segment.path) {
        path.length = 0;
        break;
      }
      appendPath(path, segment.path);
      path.push(portal.toCell);
      trace.push({ kind: "region", cell: portal.toCell, regionId: portal.to });
      current = portal.toCell;
    }
    if (path.length > 0 || startRegion === goalRegion) {
      const allowed = cellsForRegion(leafForCell, goalRegion);
      const last = breadthFirstSearch(maze, current, maze.goal, allowed);
      recordExplored(last.explored, explored, trace, goalRegion, maze.width);
      if (last.path) appendPath(path, last.path);
      else path.length = 0;
    }
  }

  if (path.length === 0) {
    trace.push({
      kind: "fallback",
      message: "A region portal was unreachable inside its partition; recovering with a global BFS.",
    });
    const recovered = breadthFirstSearch(maze);
    recordExplored(recovered.explored, explored, trace, leaves.length, maze.width);
    if (!recovered.path) {
      return {
        algorithm: "divide-and-conquer",
        success: false,
        path: [],
        exploredCount: countSet(explored),
        trace,
      };
    }
    path.push(...recovered.path);
  }

  trace.push({ kind: "path", path: [...path] });
  return {
    algorithm: "divide-and-conquer",
    success: true,
    path,
    exploredCount: countSet(explored),
    trace,
  };
}

function buildPortals(maze: Maze, leafForCell: Int32Array): Portal[] {
  const portals: Portal[] = [];
  for (let row = 0; row < maze.height; row++) {
    for (let col = 0; col < maze.width; col++) {
      const cell = { row, col };
      if (!isWalkable(maze, cell)) continue;
      for (const next of neighbors(maze, cell)) {
        const from = leafForCell[cellId(cell, maze.width)];
        const to = leafForCell[cellId(next, maze.width)];
        if (from !== to && from < to) {
          portals.push({ from, to, fromCell: cell, toCell: next });
          portals.push({ from: to, to: from, fromCell: next, toCell: cell });
        }
      }
    }
  }
  return portals;
}

function findRegionPath(
  regionCount: number,
  portals: Portal[],
  start: number,
  goal: number,
): Portal[] | null {
  if (start < 0 || goal < 0) return null;
  if (start === goal) return [];
  const byRegion: Portal[][] = Array.from({ length: regionCount }, () => []);
  for (const portal of portals) byRegion[portal.from].push(portal);
  const queue = [start];
  const previous = new Map<number, Portal>();
  const seen = new Uint8Array(regionCount);
  seen[start] = 1;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const portal of byRegion[current]) {
      if (seen[portal.to]) continue;
      seen[portal.to] = 1;
      previous.set(portal.to, portal);
      if (portal.to === goal) {
        const route: Portal[] = [];
        let region = goal;
        while (region !== start) {
          const step = previous.get(region);
          if (!step) return null;
          route.push(step);
          region = step.from;
        }
        return route.reverse();
      }
      queue.push(portal.to);
    }
  }
  return null;
}

function cellsForRegion(leafForCell: Int32Array, regionId: number): Uint8Array {
  const allowed = new Uint8Array(leafForCell.length);
  for (let id = 0; id < leafForCell.length; id++) {
    if (leafForCell[id] === regionId) allowed[id] = 1;
  }
  return allowed;
}

function recordExplored(
  cells: Cell[],
  explored: Uint8Array,
  trace: TraceStep[],
  regionId: number,
  width: number,
): void {
  for (const cell of cells) {
    explored[cell.row * width + cell.col] = 1;
    trace.push({ kind: "region", cell, regionId });
  }
}

function appendPath(target: Cell[], segment: Cell[]): void {
  for (const cell of segment) {
    if (target.length === 0 || target[target.length - 1].row !== cell.row || target[target.length - 1].col !== cell.col) {
      target.push(cell);
    }
  }
}

function countSet(values: Uint8Array): number {
  let count = 0;
  for (const value of values) count += value;
  return count;
}
