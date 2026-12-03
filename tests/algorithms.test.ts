import { describe, expect, it } from "vitest";
import { breadthFirstSearch, sameCell } from "../src/algorithms/common";
import { divideAndConquerSearch } from "../src/algorithms/divideAndConquer";
import { valueIteration } from "../src/algorithms/dynamicProgramming";
import { greedyBestFirstSearch } from "../src/algorithms/greedy";
import type { Cell, Maze } from "../src/algorithms/types";
import { generateMaze, validateOptions, type MazePattern } from "../src/maze/generator";

function mazeFromRows(rows: string[]): Maze {
  const walls = rows.map((row) => [...row].map((cell) => cell === "#"));
  return {
    width: rows[0].length,
    height: rows.length,
    walls,
    start: { row: 0, col: 0 },
    goal: { row: rows.length - 1, col: rows[0].length - 1 },
  };
}

function expectValidPath(maze: Maze, path: Cell[]): void {
  expect(path.length).toBeGreaterThan(0);
  expect(sameCell(path[0], maze.start)).toBe(true);
  expect(sameCell(path[path.length - 1], maze.goal)).toBe(true);
  for (let index = 0; index < path.length; index++) {
    const cell = path[index];
    expect(maze.walls[cell.row][cell.col]).toBe(false);
    if (index > 0) {
      expect(Math.abs(path[index - 1].row - cell.row) + Math.abs(path[index - 1].col - cell.col)).toBe(1);
    }
  }
}

describe("navigation algorithms", () => {
  const maze = mazeFromRows([
    "..........",
    ".####.....",
    ".....#....",
    ".##..#....",
    ".##.......",
    "......##..",
    ".#........",
    "..........",
  ]);

  it("greedy search returns a valid route and records frontier and closed-set traces", () => {
    const result = greedyBestFirstSearch(maze);
    expect(result.success).toBe(true);
    expectValidPath(maze, result.path);
    expect(result.trace.some((step) => step.kind === "expand" && step.frontier.length >= 0 && step.closed.length > 0)).toBe(true);
  });

  it("recursive subdivision routes through leaves or recovers with a valid route", () => {
    const result = divideAndConquerSearch(maze);
    expect(result.success).toBe(true);
    expectValidPath(maze, result.path);
    expect(result.trace.some((step) => step.kind === "subdivide")).toBe(true);
  });

  it("value iteration extracts a shortest path and emits sweep snapshots", () => {
    const result = valueIteration(maze, { discountFactor: 0.96, stepCost: 1 });
    const shortest = breadthFirstSearch(maze).path!;
    expect(result.success).toBe(true);
    expectValidPath(maze, result.path);
    expect(result.path.length).toBe(shortest.length);
    expect(result.trace.some((step) => step.kind === "sweep")).toBe(true);
  });

  it("reports unreachable goals instead of manufacturing a path", () => {
    const blocked = mazeFromRows(["...", "###", "..."]);
    expect(greedyBestFirstSearch(blocked).success).toBe(false);
    expect(divideAndConquerSearch(blocked).success).toBe(false);
    expect(valueIteration(blocked).success).toBe(false);
  });

  it("rejects invalid value-iteration settings", () => {
    expect(() => valueIteration(maze, { discountFactor: 1.1 })).toThrow(RangeError);
    expect(() => valueIteration(maze, { stepCost: 0 })).toThrow(RangeError);
  });

  it("extracts a valid path when discounted values saturate on long corridors", () => {
    const width = 140;
    const corridor: Maze = {
      width,
      height: 1,
      walls: [Array<boolean>(width).fill(false)],
      start: { row: 0, col: 0 },
      goal: { row: 0, col: width - 1 },
    };
    const result = valueIteration(corridor, { discountFactor: 0.5 });
    expect(result.success).toBe(true);
    expect(result.path).toHaveLength(width);
    expectValidPath(corridor, result.path);
  });
});

describe("maze generator", () => {
  it.each(["random", "backtracker", "rooms"] as MazePattern[])(
    "creates deterministic solvable %s mazes",
    (pattern) => {
      const options = { width: 21, height: 17, density: 0.25, pattern, seed: 2468 };
      const first = generateMaze(options);
      const second = generateMaze(options);
      expect(first.walls).toEqual(second.walls);
      const shortest = breadthFirstSearch(first).path;
      expect(shortest).not.toBeNull();
      expect(first.walls).toHaveLength(17);
      expect(first.walls[0]).toHaveLength(21);
      const results = [
        greedyBestFirstSearch(first),
        divideAndConquerSearch(first),
        valueIteration(first),
      ];
      for (const result of results) {
        expect(result.success).toBe(true);
        expectValidPath(first, result.path);
      }
      expect(results[2].path).toHaveLength(shortest!.length);
    },
  );

  it("honors supported dimensions and density bounds", () => {
    expect(() => validateOptions({ width: 4, height: 10, density: 0.2, pattern: "random" })).toThrow(RangeError);
    expect(() => validateOptions({ width: 10, height: 10, density: 0.45, pattern: "random" })).toThrow(RangeError);
    const maze = generateMaze({ width: 45, height: 45, density: 0.4, pattern: "random", seed: 1 });
    expect(breadthFirstSearch(maze).path).not.toBeNull();
  });
});
