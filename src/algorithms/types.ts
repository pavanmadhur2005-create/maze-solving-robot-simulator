export interface Cell {
  row: number;
  col: number;
}

export interface Maze {
  width: number;
  height: number;
  walls: boolean[][];
  start: Cell;
  goal: Cell;
}

export interface Region {
  row: number;
  col: number;
  height: number;
  width: number;
  depth: number;
}

export type TraceStep =
  | {
      kind: "expand";
      current: Cell;
      frontier: Uint16Array;
      closed: Uint8Array;
    }
  | { kind: "discover"; cell: Cell }
  | { kind: "path"; path: Cell[] }
  | { kind: "subdivide"; region: Region; regionId: number }
  | { kind: "region"; cell: Cell; regionId: number }
  | { kind: "fallback"; message: string }
  | { kind: "sweep"; values: Float64Array; changed: number };

export type AlgorithmName = "greedy" | "divide-and-conquer" | "dynamic-programming";

export interface AlgorithmResult {
  algorithm: AlgorithmName;
  success: boolean;
  path: Cell[];
  exploredCount: number;
  trace: TraceStep[];
  values?: Float64Array;
  policy?: Int8Array;
}

export interface SearchResult {
  path: Cell[] | null;
  explored: Cell[];
}
