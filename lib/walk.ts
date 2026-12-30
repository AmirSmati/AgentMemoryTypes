import type { Architecture, Step } from "@/content/types";

/** Which option was last taken at each split, by step id. */
export type Picks = Record<string, number>;

export const edgeId = (from: string, to: string) => `${from}->${to}`;

export function getStep(arch: Architecture, id: string): Step {
  const step = arch.steps.find((s) => s.id === id);
  if (!step) throw new Error(`${arch.slug}: no step "${id}"`);
  return step;
}

export function nextStepId(step: Step, picks: Picks): string | undefined {
  return step.next[picks[step.id] ?? 0]?.to;
}

/** Step ids on the route being followed, including those still ahead. */
export function getRoute(arch: Architecture, trail: string[], picks: Picks) {
  const route = [...trail];
  for (;;) {
    const id = nextStepId(getStep(arch, route[route.length - 1]), picks);
    // The second test stops a route whose picks lead round a loop.
    if (!id || route.length > arch.steps.length * 2) return route;
    route.push(id);
  }
}

export function stepTitle(arch: Architecture, step: Step) {
  return (
    step.title ??
    step.nodes.map((id) => arch.nodes.find((n) => n.id === id)?.label).join(" and ")
  );
}

/** Edges that light up on arriving at `step`. */
export function edgesInto(arch: Architecture, step: Step, previous?: Step) {
  const before = arch.nodes.filter((n) => n.phase === "before").map((n) => n.id);
  const sources = [...(step.from ?? previous?.nodes ?? []), ...before];
  return arch.edges
    .filter((e) => sources.includes(e.from) && step.nodes.includes(e.to))
    .map((e) => edgeId(e.from, e.to));
}

export type NodeStatus = "current" | "taken" | "ahead" | "before";
export type EdgeStatus = "current" | "taken" | "ahead";

/** What every box and arrow should look like at the end of `trail`. */
export function getStatus(arch: Architecture, trail: string[]) {
  const steps = trail.map((id) => getStep(arch, id));
  const current = steps[steps.length - 1];
  const visited = new Set(steps.flatMap((s) => s.nodes));
  const lit = steps.map((s, i) => edgesInto(arch, s, steps[i - 1]));
  const litNow = new Set(lit[lit.length - 1]);
  const litEver = new Set(lit.flat());

  const nodes: Record<string, NodeStatus> = {};
  for (const n of arch.nodes) {
    if (n.phase === "before") nodes[n.id] = "before";
    else if (current.nodes.includes(n.id)) nodes[n.id] = "current";
    else nodes[n.id] = visited.has(n.id) ? "taken" : "ahead";
  }
  const edges: Record<string, EdgeStatus> = {};
  for (const e of arch.edges) {
    const id = edgeId(e.from, e.to);
    edges[id] = litNow.has(id) ? "current" : litEver.has(id) ? "taken" : "ahead";
  }
  return { nodes, edges };
}
