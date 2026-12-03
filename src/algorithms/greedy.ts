import { cellFromId, cellId, isWalkable, manhattan, neighbors } from "./common";
import type { AlgorithmResult, Cell, Maze } from "./types";

interface HeapNode {
  id: number;
  heuristic: number;
  order: number;
}

class MinHeap {
  private readonly items: HeapNode[] = [];

  get size(): number {
    return this.items.length;
  }

  push(node: HeapNode): void {
    this.items.push(node);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.compare(this.items[parent], node) <= 0) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = node;
  }

  pop(): HeapNode | undefined {
    const root = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= this.items.length) break;
        const child =
          right < this.items.length && this.compare(this.items[right], this.items[left]) < 0
            ? right
            : left;
        if (this.compare(last, this.items[child]) <= 0) break;
        this.items[index] = this.items[child];
        index = child;
      }
      this.items[index] = last;
    }
    return root;
  }

  toIds(): Uint16Array {
    return Uint16Array.from(this.items.map((item) => item.id));
  }

  private compare(a: HeapNode, b: HeapNode): number {
    return a.heuristic - b.heuristic || a.order - b.order;
  }
}

export function greedyBestFirstSearch(maze: Maze): AlgorithmResult {
  const count = maze.width * maze.height;
  const startId = cellId(maze.start, maze.width);
  const goalId = cellId(maze.goal, maze.width);
  const closed = new Uint8Array(count);
  const discovered = new Uint8Array(count);
  const previous = new Int32Array(count).fill(-1);
  const heap = new MinHeap();
  const trace: AlgorithmResult["trace"] = [];
  let order = 0;

  if (!isWalkable(maze, maze.start) || !isWalkable(maze, maze.goal)) {
    return { algorithm: "greedy", success: false, path: [], exploredCount: 0, trace };
  }

  heap.push({ id: startId, heuristic: manhattan(maze.start, maze.goal), order: order++ });
  discovered[startId] = 1;
  while (heap.size > 0) {
    const node = heap.pop();
    if (!node || closed[node.id]) continue;
    closed[node.id] = 1;
    const current = cellFromId(node.id, maze.width);
    trace.push({
      kind: "expand",
      current,
      frontier: heap.toIds(),
      closed: closed.slice(),
    });

    if (node.id === goalId) {
      const path = buildPath(previous, goalId, maze.width);
      trace.push({ kind: "path", path });
      return { algorithm: "greedy", success: true, path, exploredCount: closed.reduce((a, b) => a + b, 0), trace };
    }

    for (const next of neighbors(maze, current)) {
      const nextId = cellId(next, maze.width);
      if (discovered[nextId]) continue;
      discovered[nextId] = 1;
      previous[nextId] = node.id;
      heap.push({ id: nextId, heuristic: manhattan(next, maze.goal), order: order++ });
      trace.push({ kind: "discover", cell: next });
    }
  }

  return { algorithm: "greedy", success: false, path: [], exploredCount: closed.reduce((a, b) => a + b, 0), trace };
}

function buildPath(previous: Int32Array, goalId: number, width: number): Cell[] {
  const path: Cell[] = [];
  let current = goalId;
  while (current >= 0) {
    path.push(cellFromId(current, width));
    current = previous[current];
  }
  return path.reverse();
}
