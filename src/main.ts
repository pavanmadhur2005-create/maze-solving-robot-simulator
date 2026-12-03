import { breadthFirstSearch } from "./algorithms/common";
import { divideAndConquerSearch } from "./algorithms/divideAndConquer";
import { valueIteration } from "./algorithms/dynamicProgramming";
import { greedyBestFirstSearch } from "./algorithms/greedy";
import type { AlgorithmName, AlgorithmResult, Cell, Maze, TraceStep } from "./algorithms/types";
import { generateMaze, type MazePattern } from "./maze/generator";
import reportText from "../REPORT.md?raw";
import "./style.css";

type Tool = "wall" | "start" | "goal" | "inspect";
type ResultMap = Partial<Record<AlgorithmName, AlgorithmResult>>;
type TimeMap = Partial<Record<AlgorithmName, number>>;

const algorithmOrder: AlgorithmName[] = ["greedy", "divide-and-conquer", "dynamic-programming"];
const labels: Record<AlgorithmName, string> = {
  greedy: "Greedy Best-First",
  "divide-and-conquer": "Recursive Subdivision",
  "dynamic-programming": "Value Iteration",
};
const canvasNames: Record<AlgorithmName, string> = {
  greedy: "canvas-greedy",
  "divide-and-conquer": "canvas-divide-and-conquer",
  "dynamic-programming": "canvas-dynamic-programming",
};

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Missing #app root.");
app.innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="Maze Lab home"><span class="brand-mark">M</span><span>MAZE<span class="brand-muted">LAB</span><small>ROBOT NAVIGATION STUDIO</small></span></a>
    <nav class="tabs" aria-label="Main views">
      <button class="tab active" data-tab="simulator">Simulator</button>
      <button class="tab" data-tab="report">Technical report</button>
    </nav>
    <span class="status-pill"><i></i> CLIENT-SIDE SIMULATION</span>
  </header>
  <main>
    <section id="simulator-view">
      <div class="page-heading">
        <div><p class="eyebrow">ALGORITHM DESIGN · LIVE COMPARISON</p><h1>Find the path.<br><span>Compare the thinking.</span></h1>
          <p class="intro">Three navigation strategies. One shared maze. Watch how each robot explores, decides, and reaches the goal.</p></div>
        <div class="hero-stat"><span class="hero-symbol">⌘</span><div><strong>3 paradigms</strong><small>Greedy · Recursive · Dynamic</small></div></div>
      </div>
      <div class="toolbar panel">
        <div class="control-group"><label for="width">GRID</label><div class="dimension-inputs"><input id="width" type="number" min="5" max="45" value="18" aria-label="Grid width"><span>×</span><input id="height" type="number" min="5" max="45" value="18" aria-label="Grid height"></div></div>
        <div class="control-group density-control"><label for="density">OBSTACLES <b id="density-value">22%</b></label><input id="density" type="range" min="5" max="40" value="22"></div>
        <div class="control-group"><label for="pattern">PATTERN</label><select id="pattern"><option value="random">Random walls</option><option value="backtracker">Recursive corridors</option><option value="rooms">Rooms &amp; fields</option></select></div>
        <button id="generate" class="button button-primary"><span>↻</span> New maze</button>
      </div>
      <div class="workspace-grid">
        <section class="panel editor-panel">
          <div class="panel-heading"><div><p class="eyebrow">01 / YOUR ENVIRONMENT</p><h2>Maze canvas</h2></div><span class="mini-tag" id="maze-meta">18 × 18</span></div>
          <div class="edit-tools" role="group" aria-label="Maze editing tools">
            <button class="tool active" data-tool="inspect">◉ Inspect</button><button class="tool" data-tool="wall">▧ Draw walls</button><button class="tool" data-tool="start">⌖ Move start</button><button class="tool" data-tool="goal">◎ Move goal</button>
          </div>
          <div class="canvas-wrap editor-canvas-wrap"><canvas id="maze-canvas" aria-label="Editable maze grid"></canvas></div>
          <div class="legend"><span><i class="legend-start"></i>Start</span><span><i class="legend-goal"></i>Goal</span><span><i class="legend-wall"></i>Wall</span><span><i class="legend-path"></i>Route</span></div>
          <p id="edit-hint" class="helper-text">Select a tool, then click a cell to edit the maze. Start and goal cannot overlap.</p>
        </section>
        <section class="panel playback-panel">
          <div class="panel-heading"><div><p class="eyebrow">02 / SIMULATION CONTROLS</p><h2>Playback</h2></div><span class="live-tag"><i></i><span id="run-state">READY</span></span></div>
          <div class="playback-buttons">
            <button id="play" class="button button-play" aria-label="Play simulation">▶ <span>Play</span></button>
            <button id="step" class="button button-icon" aria-label="Step forward" title="Step forward">▸|</button>
            <button id="reset" class="button button-icon" aria-label="Reset animation" title="Reset animation">↺</button>
          </div>
          <div class="speed-row"><label for="speed">ANIMATION SPEED</label><span id="speed-value">1×</span></div><input id="speed" type="range" min="1" max="8" value="3">
          <div class="dp-parameters">
            <label>VALUE ITERATION</label>
            <div class="dp-inputs"><span>γ</span><input id="discount" type="number" min="0.1" max="1" step="0.01" value="1" aria-label="Discount factor"><span>step</span><input id="step-cost" type="number" min="0.1" max="10" step="0.1" value="1" aria-label="Step cost"></div>
            <p id="dp-error" class="input-error" aria-live="polite"></p>
          </div>
          <div class="timeline"><div class="timeline-head"><span>SHARED TIMELINE</span><span id="frame-label">0 / 0</span></div><div class="progress-track"><div id="progress"></div></div></div>
          <div class="control-divider"></div>
          <div class="summary-metrics"><div><strong id="shortest-value">—</strong><span>SHORTEST ROUTE</span></div><div><strong id="maze-solvable">—</strong><span>MAZE STATUS</span></div></div>
          <div class="callout"><span>✳</span><p>All three agents receive an identical copy of the maze. Search order changes; the environment does not.</p></div>
        </section>
      </div>
      <section class="comparison-section">
        <div class="section-title"><div><p class="eyebrow">03 / SAME MAZE, DIFFERENT STRATEGIES</p><h2>Algorithm comparison</h2></div><span id="benchmark-status">Run a new maze to benchmark</span></div>
        <div class="algorithm-grid">
          ${algorithmOrder.map((algorithm, index) => `
            <article class="panel algorithm-card" data-algorithm="${algorithm}">
              <div class="algorithm-heading"><span class="algorithm-number">0${index + 1}</span><div><h3>${labels[algorithm]}</h3><span class="algorithm-subtitle">${algorithm === "greedy" ? "Heuristic-first search" : algorithm === "divide-and-conquer" ? "Quadtree region routing" : "Bellman value sweeps"}</span></div><span class="algorithm-indicator"></span></div>
              <div class="canvas-wrap result-canvas-wrap"><canvas id="${canvasNames[algorithm]}" aria-label="${labels[algorithm]} exploration"></canvas></div>
              <div class="trace-caption" id="caption-${algorithm}">Waiting for the first run</div>
              <div class="metrics-row"><div><strong id="path-${algorithm}">—</strong><span>PATH STEPS</span></div><div><strong id="explored-${algorithm}">—</strong><span>STATES</span></div><div><strong id="time-${algorithm}">—</strong><span>TIME (MS)</span></div></div>
              <div class="verdict" id="verdict-${algorithm}">Run the simulator to compare</div>
            </article>
          `).join("")}
        </div>
      </section>
      <footer class="footer"><span>MAZE LAB <span class="brand-muted">/</span> A STUDY IN SEARCH STRATEGIES</span><span>Deterministic algorithms · No server required</span></footer>
    </section>
    <section id="report-view" class="report-view" hidden>
      <div class="report-heading"><p class="eyebrow">04 / DESIGN NOTES &amp; ANALYSIS</p><h1>Technical report</h1><p>How the simulator works, what the complexity means, and when each strategy fits a real robot.</p></div>
      <article id="report-content" class="panel report-content"></article>
      <button id="back-to-simulator" class="button button-primary">← Back to simulator</button>
    </section>
  </main>
`;

const $ = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing UI element: ${selector}`);
  return element;
};

const widthInput = $("#width") as HTMLInputElement;
const heightInput = $("#height") as HTMLInputElement;
const densityInput = $("#density") as HTMLInputElement;
const discountInput = $("#discount") as HTMLInputElement;
const stepCostInput = $("#step-cost") as HTMLInputElement;
const patternInput = $("#pattern") as HTMLSelectElement;
const mazeCanvas = $("#maze-canvas") as HTMLCanvasElement;
const speedInput = $("#speed") as HTMLInputElement;
const reportContent = $("#report-content");

let maze: Maze = generateMaze({ width: 18, height: 18, density: 0.22, pattern: "random" });
const results: ResultMap = {};
const timings: TimeMap = {};
let referenceLength: number | null = null;
let frame = 0;
let selectedTool: Tool = "inspect";
let timer: number | undefined;

$("#density").addEventListener("input", () => {
  $("#density-value").textContent = `${densityInput.value}%`;
});
$("#speed").addEventListener("input", () => {
  $("#speed-value").textContent = `${speedInput.value}×`;
});
$("#generate").addEventListener("click", createMaze);
discountInput.addEventListener("change", updateDynamicProgrammingOptions);
stepCostInput.addEventListener("change", updateDynamicProgrammingOptions);
$("#play").addEventListener("click", togglePlayback);
$("#step").addEventListener("click", stepForward);
$("#reset").addEventListener("click", resetPlayback);
$("#back-to-simulator").addEventListener("click", () => showTab("simulator"));
document.querySelectorAll<HTMLButtonElement>(".tab").forEach((tab) => {
  tab.addEventListener("click", () => showTab(tab.dataset.tab === "report" ? "report" : "simulator"));
});
document.querySelectorAll<HTMLButtonElement>(".tool").forEach((button) => {
  button.addEventListener("click", () => {
    selectedTool = button.dataset.tool as Tool;
    document.querySelectorAll(".tool").forEach((tool) => tool.classList.toggle("active", tool === button));
    $("#edit-hint").textContent = selectedTool === "wall"
      ? "Click open cells to add walls, or walls to clear them."
      : selectedTool === "inspect"
        ? "Select a tool, then click a cell to edit the maze. Start and goal cannot overlap."
        : `Click an open cell to move the ${selectedTool}.`;
  });
});
mazeCanvas.addEventListener("click", editMaze);
window.addEventListener("resize", renderAll);

reportContent.innerHTML = renderMarkdown(reportText);
runBenchmark();
renderAll();

function createMaze(): void {
  if (!getDynamicProgrammingOptions()) return;
  const width = Number(widthInput.value);
  const height = Number(heightInput.value);
  const density = Number(densityInput.value) / 100;
  const pattern = patternInput.value as MazePattern;
  try {
    maze = generateMaze({ width, height, density, pattern });
  } catch (error) {
    alert(error instanceof Error ? error.message : "Could not generate this maze.");
    return;
  }
  runBenchmark();
  renderAll();
}

function runBenchmark(): void {
  const dynamicProgrammingOptions = getDynamicProgrammingOptions();
  if (!dynamicProgrammingOptions) return;
  stopPlayback();
  const shortest = breadthFirstSearch(maze).path;
  referenceLength = shortest ? shortest.length - 1 : null;
  const run = (algorithm: AlgorithmName, solve: () => AlgorithmResult): void => {
    const start = performance.now();
    results[algorithm] = solve();
    timings[algorithm] = performance.now() - start;
  };
  run("greedy", () => greedyBestFirstSearch(maze));
  run("divide-and-conquer", () => divideAndConquerSearch(maze));
  run("dynamic-programming", () => valueIteration(maze, dynamicProgrammingOptions));
  frame = 0;
  const longestTrace = Math.max(...algorithmOrder.map((algorithm) => results[algorithm]?.trace.length ?? 0));
  $("#benchmark-status").textContent = `${maze.width} × ${maze.height} · exact same maze · BFS reference: ${referenceLength ?? "no route"}`;
  $("#maze-solvable").textContent = shortest ? "SOLVABLE" : "BLOCKED";
  $("#maze-solvable").classList.toggle("text-warn", !shortest);
  $("#shortest-value").textContent = shortest ? `${referenceLength} steps` : "—";
  $("#maze-meta").textContent = `${maze.width} × ${maze.height}`;
  $("#frame-label").textContent = `0 / ${longestTrace}`;
}

function updateDynamicProgrammingOptions(): void {
  if (!getDynamicProgrammingOptions()) return;
  runBenchmark();
  renderAll();
}

function getDynamicProgrammingOptions(): { discountFactor: number; stepCost: number } | null {
  const discountFactor = Number(discountInput.value);
  const stepCost = Number(stepCostInput.value);
  if (!Number.isFinite(discountFactor) || discountFactor <= 0 || discountFactor > 1) {
    $("#dp-error").textContent = "Discount factor must be greater than 0 and at most 1.";
    return null;
  }
  if (!Number.isFinite(stepCost) || stepCost <= 0 || stepCost > 10) {
    $("#dp-error").textContent = "Step cost must be greater than 0 and at most 10.";
    return null;
  }
  $("#dp-error").textContent = "";
  return { discountFactor, stepCost };
}

function editMaze(event: MouseEvent): void {
  if (selectedTool === "inspect" || !getDynamicProgrammingOptions()) return;
  const bounds = mazeCanvas.getBoundingClientRect();
  const scale = Math.min(bounds.width / maze.width, bounds.height / maze.height);
  const offsetX = (bounds.width - scale * maze.width) / 2;
  const offsetY = (bounds.height - scale * maze.height) / 2;
  const col = Math.floor((event.clientX - bounds.left - offsetX) / scale);
  const row = Math.floor((event.clientY - bounds.top - offsetY) / scale);
  if (row < 0 || row >= maze.height || col < 0 || col >= maze.width) return;
  const cell = { row, col };
  if (same(cell, maze.start) || same(cell, maze.goal)) return;
  if (selectedTool === "wall") maze.walls[row][col] = !maze.walls[row][col];
  else {
    if (maze.walls[row][col]) return;
    if (selectedTool === "start") maze.start = cell;
    if (selectedTool === "goal") maze.goal = cell;
  }
  runBenchmark();
  renderAll();
}

function togglePlayback(): void {
  if (timer !== undefined) {
    stopPlayback();
    $("#run-state").textContent = "PAUSED";
    $("#play").innerHTML = "▶ <span>Resume</span>";
    return;
  }
  const total = longestTrace();
  if (total === 0) return;
  if (frame >= total) frame = 0;
  $("#run-state").textContent = "PLAYING";
  $("#play").innerHTML = "Ⅱ <span>Pause</span>";
  const interval = Math.max(40, 440 - Number(speedInput.value) * 48);
  timer = window.setInterval(() => {
    frame++;
    if (frame >= total) {
      frame = total;
      stopPlayback();
      $("#run-state").textContent = "COMPLETE";
      $("#play").innerHTML = "↻ <span>Replay</span>";
    }
    renderAll();
  }, interval);
}

function stepForward(): void {
  stopPlayback();
  frame = Math.min(longestTrace(), frame + 1);
  $("#run-state").textContent = frame >= longestTrace() ? "COMPLETE" : "STEP";
  $("#play").innerHTML = frame >= longestTrace() ? "↻ <span>Replay</span>" : "▶ <span>Play</span>";
  renderAll();
}

function resetPlayback(): void {
  stopPlayback();
  frame = 0;
  $("#run-state").textContent = "READY";
  $("#play").innerHTML = "▶ <span>Play</span>";
  renderAll();
}

function stopPlayback(): void {
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
}

function showTab(tab: "simulator" | "report"): void {
  $("#simulator-view").toggleAttribute("hidden", tab !== "simulator");
  $("#report-view").toggleAttribute("hidden", tab !== "report");
  document.querySelectorAll<HTMLButtonElement>(".tab").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });
  if (tab === "simulator") renderAll();
}

function renderAll(): void {
  renderCanvas(mazeCanvas, maze, "maze");
  for (const algorithm of algorithmOrder) {
    const canvas = $(`#${canvasNames[algorithm]}`) as HTMLCanvasElement;
    renderCanvas(canvas, maze, algorithm, results[algorithm]);
    renderMetrics(algorithm);
  }
  const total = longestTrace();
  $("#frame-label").textContent = `${frame} / ${total}`;
  $("#progress").style.width = total === 0 ? "0%" : `${Math.min(100, (frame / total) * 100)}%`;
}

function renderCanvas(
  canvas: HTMLCanvasElement,
  activeMaze: Maze,
  mode: "maze" | AlgorithmName,
  result?: AlgorithmResult,
): void {
  const bounds = canvas.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return;
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  const context = canvas.getContext("2d");
  if (!context) return;
  context.scale(pixelRatio, pixelRatio);
  context.fillStyle = "#0e1520";
  context.fillRect(0, 0, bounds.width, bounds.height);
  const cellSize = Math.min(bounds.width / activeMaze.width, bounds.height / activeMaze.height);
  const offsetX = (bounds.width - cellSize * activeMaze.width) / 2;
  const offsetY = (bounds.height - cellSize * activeMaze.height) / 2;
  const currentSteps = result?.trace.slice(0, frame) ?? [];
  const visited = new Uint8Array(activeMaze.width * activeMaze.height);
  const frontier = new Uint8Array(activeMaze.width * activeMaze.height);
  const pathMask = new Uint8Array(activeMaze.width * activeMaze.height);
  let maxValue = 1;
  let active: Cell | undefined;
  let path: Cell[] = [];
  let values: Float64Array | undefined;
  const regions: TraceStep[] = [];
  for (const step of currentSteps) {
    if (step.kind === "expand") {
      visited.set(step.closed);
      frontier.fill(0);
      for (const id of step.frontier) frontier[id] = 1;
      active = step.current;
    } else if (step.kind === "discover") {
      frontier[step.cell.row * activeMaze.width + step.cell.col] = 1;
    } else if (step.kind === "path") {
      path = step.path;
    } else if (step.kind === "sweep") {
      values = step.values;
    } else if (step.kind === "region" && step.regionId >= 0) {
      visited[step.cell.row * activeMaze.width + step.cell.col] = 1;
      active = step.cell;
    } else if (step.kind === "subdivide") {
      regions.push(step);
    }
  }
  if (values) {
    for (const value of values) {
      if (Number.isFinite(value)) maxValue = Math.max(maxValue, value);
    }
  }
  const finalPathStep = result?.trace.find((step) => step.kind === "path");
  if (frame >= (result?.trace.length ?? 0) && finalPathStep?.kind === "path") path = finalPathStep.path;
  for (const cell of path) pathMask[cell.row * activeMaze.width + cell.col] = 1;

  for (let row = 0; row < activeMaze.height; row++) {
    for (let col = 0; col < activeMaze.width; col++) {
      const id = row * activeMaze.width + col;
      const x = offsetX + col * cellSize;
      const y = offsetY + row * cellSize;
      let color = "#182331";
      if (activeMaze.walls[row][col]) color = "#394452";
      else if (values && Number.isFinite(values[id])) {
        const ratio = Math.min(1, values[id] / maxValue);
        color = `rgba(${Math.round(30 + ratio * 45)}, ${Math.round(110 - ratio * 45)}, ${Math.round(150 - ratio * 20)}, 0.62)`;
      } else if (visited[id]) color = "#283c50";
      else if (frontier[id]) color = "#d5a548";
      if (pathMask[id]) color = "#47cfa4";
      if (same(activeMaze.start, { row, col })) color = "#5cd6ae";
      if (same(activeMaze.goal, { row, col })) color = "#ffcf70";
      context.fillStyle = color;
      context.fillRect(x + 0.5, y + 0.5, Math.max(0, cellSize - 1), Math.max(0, cellSize - 1));
      if (mode === "dynamic-programming" && result?.policy) {
        const direction = result.policy[id];
        if (direction >= 0 && cellSize >= 10 && !activeMaze.walls[row][col]) {
          drawArrow(context, x + cellSize / 2, y + cellSize / 2, direction, cellSize);
        }
      }
    }
  }

  if (mode === "divide-and-conquer") {
    for (const step of regions) {
      if (step.kind !== "subdivide") continue;
      const region = step.region;
      const palette = ["#7f83ff", "#64c4da", "#d9a761", "#b58dd9"];
      context.strokeStyle = palette[region.depth % palette.length];
      context.lineWidth = Math.max(0.6, 1.5 - region.depth * 0.12);
      context.strokeRect(
        offsetX + region.col * cellSize,
        offsetY + region.row * cellSize,
        region.width * cellSize,
        region.height * cellSize,
      );
    }
  }
  if (active && cellSize > 5) {
    context.strokeStyle = "#ffffff";
    context.lineWidth = 1.5;
    context.strokeRect(offsetX + active.col * cellSize + 1, offsetY + active.row * cellSize + 1, cellSize - 2, cellSize - 2);
  }
}

function renderMetrics(algorithm: AlgorithmName): void {
  const result = results[algorithm];
  const steps = result?.success ? result.path.length - 1 : null;
  $(`#path-${algorithm}`).textContent = steps === null ? "—" : String(steps);
  $(`#explored-${algorithm}`).textContent = result ? result.exploredCount.toLocaleString() : "—";
  $(`#time-${algorithm}`).textContent = timings[algorithm] === undefined ? "—" : timings[algorithm]!.toFixed(3);
  const verdict = $(`#verdict-${algorithm}`);
  const caption = $(`#caption-${algorithm}`);
  verdict.classList.remove("verdict-good", "verdict-warn", "verdict-bad");
  if (!result) {
    verdict.textContent = "Run the simulator to compare";
    caption.textContent = "Waiting for the first run";
    return;
  }
  if (!result.success) {
    verdict.textContent = "No route found";
    verdict.classList.add("verdict-bad");
  } else if (steps === referenceLength) {
    verdict.textContent = "Shortest path · optimal";
    verdict.classList.add("verdict-good");
  } else {
    verdict.textContent = `${steps! - (referenceLength ?? 0)} extra steps vs. BFS optimum`;
    verdict.classList.add("verdict-warn");
  }
  caption.textContent = frame === 0
    ? `${result.trace.length} recorded steps · ready to replay`
    : `${Math.min(frame, result.trace.length)} / ${result.trace.length} recorded steps`;
}

function longestTrace(): number {
  return Math.max(...algorithmOrder.map((algorithm) => results[algorithm]?.trace.length ?? 0));
}

function same(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col;
}

function drawArrow(context: CanvasRenderingContext2D, x: number, y: number, direction: number, size: number): void {
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const [dx, dy] = directions[direction % directions.length];
  context.strokeStyle = "rgba(231, 240, 248, 0.58)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x - dx * size * 0.14, y - dy * size * 0.14);
  context.lineTo(x + dx * size * 0.18, y + dy * size * 0.18);
  context.stroke();
}

function renderMarkdown(markdown: string): string {
  return markdown.split("\n").map((line) => {
    const escaped = escapeHtml(line).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
    if (escaped.startsWith("### ")) return `<h3>${escaped.slice(4)}</h3>`;
    if (escaped.startsWith("## ")) return `<h2>${escaped.slice(3)}</h2>`;
    if (escaped.startsWith("# ")) return `<h1>${escaped.slice(2)}</h1>`;
    if (escaped.startsWith("- ")) return `<p class="report-bullet">• ${escaped.slice(2)}</p>`;
    return escaped.trim() ? `<p>${escaped}</p>` : "";
  }).join("");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}
