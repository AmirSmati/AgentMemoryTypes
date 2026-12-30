import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { ArrowRightIcon } from "lucide-react";
import type { ArchNode } from "@/content/types";
import { cn } from "@/lib/utils";
import type { NodeStatus } from "@/lib/walk";
import { nodeName, RoleTag } from "./roles";
import { StatusSquare } from "./status-square";

export type FlowNodeType = Node<
  {
    node: ArchNode;
    status: NodeStatus;
    selected: boolean;
    compact: boolean;
    /** True on a step forward, so the box lights up when the packet arrives. */
    arriving: boolean;
    onSelect: (id: string) => void;
  },
  "arch"
>;

/** Shrinks React Flow's connection dots so arrows end at the box's border. */
const handleStyle = { width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };

export function FlowNode({ data }: NodeProps<FlowNodeType>) {
  const { node, status, selected, compact, arriving, onSelect } = data;
  const current = status === "current";
  return (
    <>
      {Object.values(Position).map((side) => (
        <span key={side} aria-hidden>
          <Handle
            id={`out-${side}`}
            type="source"
            position={side}
            className="invisible"
            style={handleStyle}
          />
          <Handle
            id={`in-${side}`}
            type="target"
            position={side}
            className="invisible"
            style={handleStyle}
          />
        </span>
      ))}
      <button
        type="button"
        data-node-id={node.id}
        data-status={status}
        aria-pressed={selected}
        aria-label={nodeName(node, status)}
        onClick={() => onSelect(node.id)}
        className={cn(
          "pointer-events-auto flex size-full cursor-pointer scroll-mt-4 scroll-mb-36 flex-col justify-between border bg-card px-1.5 pt-1.5 pb-1.5 text-left transition-colors duration-200 hover:border-foreground motion-reduce:transition-none",
          status === "ahead" && "text-muted-foreground",
          status === "before" && "border-input",
          status === "taken" && "border-foreground",
          current && "border-primary ring-1 ring-primary",
          current && arriving && "delay-300 motion-reduce:delay-0",
          selected && "outline-2 outline-offset-3 outline-foreground",
        )}
      >
        <span className="flex w-full items-start justify-between">
          <RoleTag role={node.role} icon={!compact} />
          {status !== "before" && <StatusSquare status={status} className="size-2.5" />}
        </span>
        <span className="flex flex-col gap-0.5">
          <span
            className={cn(
              "font-medium text-balance",
              compact ? "text-xs leading-3.5" : "text-[13px] leading-4",
            )}
          >
            {node.label}
          </span>
          {!compact && (
            <span className="mono flex items-center gap-1 text-[11px] leading-3.5 whitespace-nowrap text-muted-foreground">
              <ArrowRightIcon aria-hidden className="size-2.5 shrink-0" />
              {node.output}
            </span>
          )}
        </span>
      </button>
    </>
  );
}
