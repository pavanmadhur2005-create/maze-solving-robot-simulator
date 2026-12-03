import { breadthFirstSearch } from "../algorithms/common";
import type { Cell, Maze } from "../algorithms/types";

export type MazePattern = "random" | "backtracker" | "rooms";

export interface MazeOptions {
  width: number;
  height: number;
  density: number;
  pattern: MazePattern;
  seed?: number;
}

export function generateMaze(options: MazeOptions): Maze {
  validateOptions(options);
  const { width, height, density, pattern } = options;
  const random = createRandom(options.seed ?? Date.now());
  const walls = Array.from({ length: height }, () => Array<boolean>(width).fill(false));

  if (pattern === "random") {
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) walls[row][col] = random() < density;
    }
  } else if (pattern === "rooms") {
    generateRooms(walls, density, random);
  } else {
    generateBacktracker(walls, random);
    normalizeDensity(walls, density, random);
  }

  const start = { row: 0, col: 0 };
  const goal = { row: height - 1, col: width - 1 };
  walls[start.row][start.col] = false;
  walls[goal.row][goal.col] = false;
  const maze: Maze = { width, height, walls, start, goal };
  if (!breadthFirstSearch(maze).path) carveGuaranteedRoute(maze, random);
  return maze;
}

export function validateOptions(options: MazeOptions): void {
  if (!Number.isInteger(options.width) || options.width < 5 || options.width > 45) {
    throw new RangeError("Maze width must be an integer from 5 to 45.");
  }
  if (!Number.isInteger(options.height) || options.height < 5 || options.height > 45) {
    throw new RangeError("Maze height must be an integer from 5 to 45.");
  }
  if (!(options.density >= 0.05 && options.density <= 0.4)) {
    throw new RangeError("Obstacle density must be between 5% and 40%.");
  }
  if (!["random", "backtracker", "rooms"].includes(options.pattern)) {
    throw new RangeError("Unsupported maze pattern.");
  }
}

function generateRooms(walls: boolean[][], density: number, random: () => number): void {
  const height = walls.length;
  const width = walls[0].length;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) walls[row][col] = random() < density * 0.42;
  }
  const roomCount = Math.max(3, Math.round((height * width) / 90));
  for (let index = 0; index < roomCount; index++) {
    const roomHeight = 2 + Math.floor(random() * Math.max(1, Math.min(5, height / 5)));
    const roomWidth = 2 + Math.floor(random() * Math.max(1, Math.min(5, width / 5)));
    const row = Math.floor(random() * Math.max(1, height - roomHeight));
    const col = Math.floor(random() * Math.max(1, width - roomWidth));
    for (let r = row; r < Math.min(height, row + roomHeight); r++) {
      for (let c = col; c < Math.min(width, col + roomWidth); c++) walls[r][c] = false;
    }
  }
  const wallCount = walls.flat().filter(Boolean).length;
  const target = Math.round(height * width * density);
  const candidates: Cell[] = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (!walls[row][col]) candidates.push({ row, col });
    }
  }
  shuffle(candidates, random);
  for (const cell of candidates.slice(0, Math.max(0, target - wallCount))) {
    if (!isCorner(cell, height, width)) walls[cell.row][cell.col] = true;
  }
}

function generateBacktracker(walls: boolean[][], random: () => number): void {
  const height = walls.length;
  const width = walls[0].length;
  for (let row = 0; row < height; row++) walls[row].fill(true);
  const start = { row: 1, col: 1 };
  const stack = [start];
  walls[start.row][start.col] = false;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const choices: Cell[] = [];
    for (const [dr, dc] of [[-2, 0], [0, 2], [2, 0], [0, -2]]) {
      const row = current.row + dr;
      const col = current.col + dc;
      if (row > 0 && row < height - 1 && col > 0 && col < width - 1 && walls[row][col]) {
        choices.push({ row, col });
      }
    }
    if (choices.length === 0) {
      stack.pop();
      continue;
    }
    const next = choices[Math.floor(random() * choices.length)];
    walls[(current.row + next.row) >> 1][(current.col + next.col) >> 1] = false;
    walls[next.row][next.col] = false;
    stack.push(next);
  }
  for (const cell of [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 1, col: 0 },
    { row: height - 1, col: width - 1 },
    { row: height - 1, col: width - 2 },
    { row: height - 2, col: width - 1 },
  ]) {
    walls[cell.row][cell.col] = false;
  }
}

function normalizeDensity(walls: boolean[][], density: number, random: () => number): void {
  const height = walls.length;
  const width = walls[0].length;
  const target = Math.round(height * width * density);
  const candidates: Cell[] = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (walls[row][col]) candidates.push({ row, col });
    }
  }
  shuffle(candidates, random);
  for (const cell of candidates.slice(0, Math.max(0, candidates.length - target))) {
    walls[cell.row][cell.col] = false;
  }
}

function carveGuaranteedRoute(maze: Maze, random: () => number): void {
  let row = maze.start.row;
  let col = maze.start.col;
  while (row !== maze.goal.row || col !== maze.goal.col) {
    maze.walls[row][col] = false;
    const canRight = col < maze.goal.col;
    const canDown = row < maze.goal.row;
    if (canRight && canDown) {
      if (random() < 0.5) col++;
      else row++;
    } else if (canRight) col++;
    else row++;
  }
  maze.walls[maze.goal.row][maze.goal.col] = false;
}

function shuffle<T>(items: T[], random: () => number): void {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [items[index], items[other]] = [items[other], items[index]];
  }
}

function isCorner(cell: Cell, height: number, width: number): boolean {
  return (cell.row === 0 || cell.row === height - 1) && (cell.col === 0 || cell.col === width - 1);
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
