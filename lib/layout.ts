import type { ArchEdge, Architecture, Side } from "@/content/types";
import { edgeId } from "./walk";

const ROW_GAP = 28;
/** Box heights, normal and for phones. */
export type Heights = {
  normal: number;
  compact: number;
  /** Space between rows when the graph runs top to bottom. */
  tallGap: number;
};
const FLAT: Heights = { normal: 86, compact: 64, tallGap: ROW_GAP };
const PAD = 12;
/** Room for the "Before the question" label. */
const TOP = 34;
/** Room under the graph for the React Flow credit. */
const CREDIT = 16;
/** Extra space between the "Before the question" row and the rest. */
const SECTION_GAP = 20;

const WIDE_NODE = 114;
const WIDE_NODE_MAX = 168;
const WIDE_GAP = 40;
/** Below this the text gets too small, so the tall layout is used instead. */
const MIN_ZOOM = 0.85;
const TALL_COLS = 3;

type Box = { x: number; y: number; width: number; height: number };

export type GraphLayout = {
  nodes: Record<string, Box>;
  edges: Record<string, { exit: Side; enter: Side }>;
  before?: Box;
  /** Small boxes for phones, without the output line. */
  compact: boolean;
  zoom: number;
  width: number;
  height: number;
};

/** Left to right becomes top to bottom, so every side turns with it. */
const TURNED: Record<Side, Side> = {
  right: "bottom",
  bottom: "right",
  left: "top",
  top: "left",
};

export function layoutGraph(
  arch: Architecture,
  available: number,
  heights = FLAT,
): GraphLayout {
  const cols = Math.max(...arch.nodes.map((n) => n.col)) + 1;
  const needed = cols * WIDE_NODE + (cols - 1) * WIDE_GAP + PAD * 2;
  return available >= needed * MIN_ZOOM
    ? wide(
        arch,
        cols,
        Math.max(available, needed),
        Math.min(1, available / needed),
        heights.normal,
      )
    : tall(arch, available, heights);
}

function wide(
  arch: Architecture,
  cols: number,
  width: number,
  zoom: number,
  nodeHeight: number,
) {
  // Boxes grow with the space, up to a limit. The gaps take the rest.
  const nodeWidth = Math.min(
    (width - PAD * 2 - (cols - 1) * WIDE_GAP) / cols,
    WIDE_NODE_MAX,
  );
  const pitch = (width - PAD * 2 - nodeWidth) / (cols - 1);
  const nodes: GraphLayout["nodes"] = {};
  for (const n of arch.nodes) {
    nodes[n.id] = {
      x: PAD + n.col * pitch,
      y: TOP + n.row * (nodeHeight + ROW_GAP) + (n.phase ? 0 : SECTION_GAP),
      width: nodeWidth,
      height: nodeHeight,
    };
  }
  const edges: GraphLayout["edges"] = {};
  for (const e of arch.edges) edges[edgeId(e.from, e.to)] = sides(e);
  return finish(arch, nodes, edges, width, zoom, false);
}

function tall(arch: Architecture, width: number, heights: Heights) {
  const compact = width < 480;
  const nodeWidth = compact ? 98 : 140;
  const nodeHeight = compact ? heights.compact : heights.normal;
  const pitch = Math.min((width - PAD * 2 - nodeWidth) / (TALL_COLS - 1), 220);
  const left = (width - pitch * (TALL_COLS - 1) - nodeWidth) / 2;

  const before = arch.nodes.filter((n) => n.phase === "before");
  const main = arch.nodes.filter((n) => n.phase !== "before");
  const beforeRows = Math.ceil(before.length / TALL_COLS);
  const lanes = main.map((n) => n.row);
  const laneCount = Math.max(...lanes) - Math.min(...lanes) + 1;
  const firstLane = (TALL_COLS - laneCount) / 2;

  const cells = new Map<string, { col: number; row: number }>();
  before.forEach((n, i) => {
    // Turns back on itself at the end of each row, so the chain stays connected.
    const row = Math.floor(i / TALL_COLS);
    const along = i % TALL_COLS;
    cells.set(n.id, { row, col: row % 2 ? TALL_COLS - 1 - along : along });
  });
  for (const n of main) {
    cells.set(n.id, {
      row: beforeRows + n.col,
      col: firstLane + n.row - Math.min(...lanes),
    });
  }

  const nodes: GraphLayout["nodes"] = {};
  for (const n of arch.nodes) {
    const { col, row } = cells.get(n.id)!;
    nodes[n.id] = {
      x: left + col * pitch,
      y: TOP + row * (nodeHeight + heights.tallGap) + (n.phase ? 0 : SECTION_GAP),
      width: nodeWidth,
      height: nodeHeight,
    };
  }

  const isBefore = new Set(before.map((n) => n.id));
  const edges: GraphLayout["edges"] = {};
  for (const e of arch.edges) {
    const a = cells.get(e.from)!;
    const b = cells.get(e.to)!;
    const { exit, enter } = sides(e);
    let turned = { exit: TURNED[exit], enter: TURNED[enter] };
    if (isBefore.has(e.from)) {
      if (!isBefore.has(e.to)) turned = { exit: "bottom", enter: "right" };
      else if (a.row !== b.row) turned = { exit: "bottom", enter: "top" };
      else if (a.col < b.col) turned = { exit: "right", enter: "left" };
      else turned = { exit: "left", enter: "right" };
    }
    edges[edgeId(e.from, e.to)] = turned;
  }
  return finish(arch, nodes, edges, width, 1, compact);
}

function sides(e: ArchEdge) {
  return { exit: e.exit ?? "right", enter: e.enter ?? "left" };
}

function finish(
  arch: Architecture,
  nodes: GraphLayout["nodes"],
  edges: GraphLayout["edges"],
  width: number,
  zoom: number,
  compact: boolean,
): GraphLayout {
  const height =
    Math.max(...Object.values(nodes).map((b) => b.y + b.height)) + PAD + CREDIT;
  const inBefore = arch.nodes.filter((n) => n.phase === "before").map((n) => nodes[n.id]);
  let before: Box | undefined;
  if (inBefore.length > 0) {
    const x = Math.min(...inBefore.map((b) => b.x)) - PAD + 1;
    const right = Math.max(...inBefore.map((b) => b.x + b.width)) + PAD - 1;
    const bottom = Math.max(...inBefore.map((b) => b.y + b.height)) + PAD;
    before = { x, y: 1, width: right - x, height: bottom - 1 };
  }
  return { nodes, edges, before, compact, zoom, width, height };
}

type Point = { x: number; y: number };

const isVertical = (side: Side) => side === "top" || side === "bottom";

/** How far below its start a down-across-down arrow runs sideways. */
export const CROSSING = 30;

/** Where an arrow's label goes: on the last stretch if it turns, else beside it. */
export function labelSpot(from: Point, to: Point, exit: Side, enter: Side) {
  const down = isVertical(exit);
  const turns = down !== isVertical(enter);
  let x = (from.x + to.x) / 2;
  let y = (from.y + to.y) / 2;
  let anchor = "-50%, -50%";
  if (turns && down) y = to.y;
  else if (turns) x = to.x;
  else if (down) anchor = "6px, -50%";
  else anchor = "-50%, calc(-100% - 3px)";
  return { x, y, anchor, turns };
}

function sidePoint(box: Box, side: Side, gap = 0): Point {
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (side === "top") return { x, y: box.y - gap };
  if (side === "bottom") return { x, y: box.y + box.height + gap };
  if (side === "left") return { x: box.x - gap, y };
  return { x: box.x + box.width + gap, y };
}

/** An arrow as a list of corners, for views that draw their own. */
export function edgeLine(layout: GraphLayout, e: ArchEdge) {
  const { exit, enter } = layout.edges[edgeId(e.from, e.to)];
  const from = sidePoint(layout.nodes[e.from], exit);
  const to = sidePoint(layout.nodes[e.to], enter, enter === "top" ? 17 : 2);
  const points = [from];
  if (isVertical(exit) !== isVertical(enter)) {
    points.push(isVertical(exit) ? { x: from.x, y: to.y } : { x: to.x, y: from.y });
  } else if (isVertical(exit) && Math.abs(from.x - to.x) > 1) {
    const y = from.y + CROSSING;
    points.push({ x: from.x, y }, { x: to.x, y });
  } else if (!isVertical(exit) && Math.abs(from.y - to.y) > 1) {
    const x = (from.x + to.x) / 2;
    points.push({ x, y: from.y }, { x, y: to.y });
  }
  points.push(to);
  const edge = sidePoint(layout.nodes[e.to], enter);
  return { points, label: labelSpot(from, edge, exit, enter) };
}
