import type { Cell, Maze, SearchResult } from "./types";

export const DIRECTIONS: readonly Cell[] = [
  { row: -1, col: 0 },
  { row: 0, col: 1 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
];

export function cellId(cell: Cell, width: number): number {
  return cell.row * width + cell.col;
}

export function cellFromId(id: number, width: number): Cell {
  return { row: Math.floor(id / width), col: id % width };
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col;
}

export function inBounds(maze: Maze, cell: Cell): boolean {
  return cell.row >= 0 && cell.row < maze.height && cell.col >= 0 && cell.col < maze.width;
}

export function isWalkable(maze: Maze, cell: Cell): boolean {
  return inBounds(maze, cell) && !maze.walls[cell.row][cell.col];
}

export function neighbors(maze: Maze, cell: Cell): Cell[] {
  return DIRECTIONS.map((direction) => ({
    row: cell.row + direction.row,
    col: cell.col + direction.col,
  })).filter((candidate) => isWalkable(maze, candidate));
}

export function reconstructPath(
  previous: Int32Array,
  endId: number,
  width: number,
): Cell[] {
  const path: Cell[] = [];
  let current = endId;
  while (current >= 0) {
    path.push(cellFromId(current, width));
    current = previous[current];
  }
  return path.reverse();
}

export function breadthFirstSearch(
  maze: Maze,
  start: Cell = maze.start,
  goal: Cell = maze.goal,
  allowed?: Uint8Array,
): SearchResult {
  const count = maze.width * maze.height;
  const startId = cellId(start, maze.width);
  const goalId = cellId(goal, maze.width);
  const previous = new Int32Array(count).fill(-1);
  const visited = new Uint8Array(count);
  const queue = new Int32Array(count);
  const explored: Cell[] = [];
  let head = 0;
  let tail = 0;

  if (!isWalkable(maze, start) || !isWalkable(maze, goal)) {
    return { path: null, explored };
  }
  if (allowed && (!allowed[startId] || !allowed[goalId])) {
    return { path: null, explored };
  }

  queue[tail++] = startId;
  visited[startId] = 1;
  while (head < tail) {
    const currentId = queue[head++];
    const current = cellFromId(currentId, maze.width);
    explored.push(current);
    if (currentId === goalId) {
      return { path: reconstructPath(previous, goalId, maze.width), explored };
    }
    for (const next of neighbors(maze, current)) {
      const nextId = cellId(next, maze.width);
      if (visited[nextId] || (allowed && !allowed[nextId])) continue;
      visited[nextId] = 1;
      previous[nextId] = currentId;
      queue[tail++] = nextId;
    }
  }
  return { path: null, explored };
}

export function manhattan(a: Cell, b: Cell): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}
