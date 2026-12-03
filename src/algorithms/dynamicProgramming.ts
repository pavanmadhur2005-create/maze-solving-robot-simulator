import { cellId, isWalkable, neighbors } from "./common";
import type { AlgorithmResult, Cell, Maze } from "./types";

export interface ValueIterationOptions {
  discountFactor?: number;
  stepCost?: number;
  tolerance?: number;
}

export function valueIteration(
  maze: Maze,
  options: ValueIterationOptions = {},
): AlgorithmResult {
  const discount = options.discountFactor ?? 1;
  const stepCost = options.stepCost ?? 1;
  const tolerance = options.tolerance ?? 1e-6;
  if (!(discount > 0 && discount <= 1)) {
    throw new RangeError("discountFactor must be greater than 0 and at most 1.");
  }
  if (!(stepCost > 0) || !Number.isFinite(stepCost)) {
    throw new RangeError("stepCost must be a finite positive number.");
  }
  if (!(tolerance >= 0) || !Number.isFinite(tolerance)) {
    throw new RangeError("tolerance must be a finite non-negative number.");
  }

  const count = maze.width * maze.height;
  if (!Number.isFinite(stepCost * count)) {
    throw new RangeError("stepCost is too large for this grid.");
  }
  const values = new Float64Array(count).fill(Number.POSITIVE_INFINITY);
  const remainingSteps = new Int32Array(count).fill(count + 1);
  const policy = new Int8Array(count).fill(-1);
  const goalId = cellId(maze.goal, maze.width);
  const trace: AlgorithmResult["trace"] = [];
  if (!isWalkable(maze, maze.goal) || !isWalkable(maze, maze.start)) {
    return { algorithm: "dynamic-programming", success: false, path: [], exploredCount: 0, trace, values, policy };
  }
  values[goalId] = 0;
  remainingSteps[goalId] = 0;

  const openCells: Cell[] = [];
  for (let row = 0; row < maze.height; row++) {
    for (let col = 0; col < maze.width; col++) {
      if (!maze.walls[row][col]) openCells.push({ row, col });
    }
  }

  let exploredCount = 0;
  for (let iteration = 0; iteration < openCells.length; iteration++) {
    const nextValues = values.slice();
    const nextSteps = remainingSteps.slice();
    let changed = 0;
    for (const cell of openCells) {
      const id = cellId(cell, maze.width);
      if (id === goalId) continue;
      let best = values[id];
      let fewestSteps = remainingSteps[id];
      for (const next of neighbors(maze, cell)) {
        const nextId = cellId(next, maze.width);
        const nextValue = values[nextId];
        if (!Number.isFinite(nextValue)) continue;
        best = Math.min(best, stepCost + discount * nextValue);
        fewestSteps = Math.min(fewestSteps, remainingSteps[nextId] + 1);
      }
      let stateChanged = false;
      if (best + tolerance < values[id]) {
        nextValues[id] = best;
        stateChanged = true;
      }
      if (fewestSteps < remainingSteps[id]) {
        nextSteps[id] = fewestSteps;
        stateChanged = true;
      }
      if (stateChanged) changed++;
    }
    exploredCount += openCells.length;
    values.set(nextValues);
    remainingSteps.set(nextSteps);
    trace.push({ kind: "sweep", values: values.slice(), changed });
    if (changed === 0) break;
  }

  const startId = cellId(maze.start, maze.width);
  if (!Number.isFinite(values[startId])) {
    return { algorithm: "dynamic-programming", success: false, path: [], exploredCount, trace, values, policy };
  }

  const path: Cell[] = [maze.start];
  const visited = new Uint8Array(count);
  let current = maze.start;
  visited[startId] = 1;
  while (cellId(current, maze.width) !== goalId && path.length <= openCells.length) {
    const currentId = cellId(current, maze.width);
    const stepsToGoal = remainingSteps[currentId];
    let bestCell: Cell | undefined;
    let bestDirection = -1;
    let bestValue = Number.POSITIVE_INFINITY;
    for (const candidate of neighbors(maze, current)) {
      const id = cellId(candidate, maze.width);
      const value = values[id];
      if (!visited[id] && remainingSteps[id] === stepsToGoal - 1 && value < bestValue) {
        bestCell = candidate;
        bestDirection = directionBetween(current, candidate);
        bestValue = value;
      }
    }
    if (!bestCell) {
      return { algorithm: "dynamic-programming", success: false, path: [], exploredCount, trace, values, policy };
    }
    policy[cellId(current, maze.width)] = bestDirection;
    current = bestCell;
    visited[cellId(current, maze.width)] = 1;
    path.push(current);
  }

  const success = cellId(current, maze.width) === goalId;
  if (success) trace.push({ kind: "path", path: [...path] });
  return {
    algorithm: "dynamic-programming",
    success,
    path: success ? path : [],
    exploredCount,
    trace,
    values,
    policy,
  };
}

function directionBetween(from: Cell, to: Cell): number {
  if (to.row < from.row) return 0;
  if (to.col > from.col) return 1;
  if (to.row > from.row) return 2;
  return 3;
}
