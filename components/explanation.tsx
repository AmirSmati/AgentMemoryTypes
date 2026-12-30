import { ArrowRightIcon } from "lucide-react";
import type { ArchNode, Architecture, Step } from "@/content/types";
import { stepTitle } from "@/lib/walk";
import { RoleTag } from "./roles";

export function Explanation({
  arch,
  step,
  stepNumber,
  onSelect,
}: {
  arch: Architecture;
  step: Step;
  stepNumber: number;
  onSelect: (id: string) => void;
}) {
  const nodes = arch.nodes.filter((n) => step.nodes.includes(n.id));
  return (
    <section
      id="explanation"
      aria-label="Explanation"
      className="band grid scroll-mt-0 gap-x-14 gap-y-8 pt-7 pb-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pb-20"
    >
      <div className="flex flex-col items-start gap-4">
        <h2 className="flex flex-wrap items-baseline gap-x-4 text-[2rem] leading-[1.08] font-medium tracking-[-0.025em] lg:text-[2.5rem]">
          <span data-title>{stepTitle(arch, step)}</span>
          <span className="mono tracking-normal text-muted-foreground">
            Step {stepNumber}
          </span>
        </h2>
        <p className="max-w-[34em]">{step.text}</p>
      </div>
      <div className="flex flex-col gap-10">
        {nodes.map((node) => (
          <div key={node.id}>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h3 className={nodes.length > 1 ? "font-medium" : "sr-only"}>
                {node.label}
              </h3>
              <RoleTag role={node.role} full />
            </div>
            <Breakdown node={node} />
            <button
              type="button"
              onClick={() => onSelect(node.id)}
              className="mt-1 min-h-11 cursor-pointer text-[0.9375rem] underline decoration-input underline-offset-4 hover:text-primary hover:decoration-current"
            >
              See the algorithm<span className="sr-only"> for {node.label}</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Breakdown({ node }: { node: ArchNode }) {
  return (
    <dl className="divide-y border-y text-[0.9375rem] leading-normal">
      <Row title="What goes in">{node.takesIn}</Row>
      <Row title="What happens">{node.does}</Row>
      <Row title="What comes out">
        {node.givesOut}
        <span className="mono mt-1.5 flex items-center gap-1.5 text-muted-foreground">
          <ArrowRightIcon aria-hidden className="size-3" />
          {node.output}
        </span>
      </Row>
    </dl>
  );
}

/** One line of a ruled table: a mono label, then its text. */
export function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[8.5rem_1fr]">
      <dt className="mono text-muted-foreground sm:pt-px">{title}</dt>
      <dd>{children}</dd>
    </div>
  );
}
