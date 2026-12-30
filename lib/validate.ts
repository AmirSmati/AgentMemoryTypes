import type { Architecture } from "@/content/types";
import { edgeId, edgesInto, getStep } from "./walk";

/** Throws if a page's graph is broken or a route can't reach Response. */
export function validate(arch: Architecture) {
  const check = (ok: boolean, message: string) => {
    if (!ok) throw new Error(`Content error in "${arch.slug}": ${message}`);
  };
  const nodes = new Map(arch.nodes.map((n) => [n.id, n]));
  const cells = new Set(arch.nodes.map((n) => `${n.col},${n.row}`));
  const stepIds = new Set(arch.steps.map((s) => s.id));

  check(nodes.size === arch.nodes.length, "two nodes share an id");
  check(cells.size === arch.nodes.length, "two nodes share a grid cell");
  check(stepIds.size === arch.steps.length, "two steps share an id");
  for (const e of arch.edges) {
    check(nodes.has(e.from) && nodes.has(e.to), `edge ${e.from} -> ${e.to} has no node`);
  }

  const labelOf = (id: string) => nodes.get(id)?.label;
  check(labelOf(arch.steps[0].nodes[0]) === "User input", "must start at User input");

  const reached = new Set([arch.steps[0].id]);
  const litEdges = new Set<string>();
  const finishes = new Set<string>();
  // A Set can grow while it is being looped over, so this visits every step.
  for (const id of reached) {
    const step = getStep(arch, id);
    step.nodes.forEach((n) =>
      check(nodes.has(n), `step "${id}" uses unknown node "${n}"`),
    );
    if (step.next.length === 0) {
      check(labelOf(step.nodes[0]) === "Response", `step "${id}" ends before Response`);
      finishes.add(id);
    }
    for (const option of step.next) {
      check(
        step.next.length === 1 || !!option.choice,
        `split "${id}" has an unnamed option`,
      );
      const target = getStep(arch, option.to);
      const lit = edgesInto(arch, target, step);
      lit.forEach((e) => litEdges.add(e));
      for (const node of target.nodes) {
        const sources = target.from ?? step.nodes;
        check(
          sources.some((from) => lit.includes(edgeId(from, node))),
          `no edge leads from step "${id}" to node "${node}"`,
        );
      }
      reached.add(target.id);
    }
  }
  check(reached.size === arch.steps.length, "a step can't be reached");

  for (const id of stepIds) check(!!arch.film[id], `step "${id}" has no shot`);
  for (const [id, shot] of Object.entries(arch.film)) {
    check(stepIds.has(id), `shot "${id}" has no step`);
    const lines = new Set(shot.lines.map((l) => l.id));
    check(lines.size === shot.lines.length, `shot "${id}" repeats a line id`);
    for (const line of shot.links?.flat() ?? [])
      check(lines.has(line), `shot "${id}" links to unknown line "${line}"`);
  }

  // Work backwards from Response. Every step must be able to get there.
  for (let grew = true; grew;) {
    const size = finishes.size;
    for (const step of arch.steps) {
      if (step.next.some((o) => finishes.has(o.to))) finishes.add(step.id);
    }
    grew = finishes.size > size;
  }
  check(finishes.size === arch.steps.length, "a step can't get to Response");

  for (const e of arch.edges) {
    const drawnOnly =
      nodes.get(e.from)?.phase === "before" && nodes.get(e.to)?.phase === "before";
    check(
      drawnOnly || litEdges.has(edgeId(e.from, e.to)),
      `edge ${e.from} -> ${e.to} is never used`,
    );
  }
}
