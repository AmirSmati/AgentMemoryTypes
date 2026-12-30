import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  getStraightPath,
  Position,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import { CROSSING, labelSpot } from "@/lib/layout";
import { cn } from "@/lib/utils";
import type { EdgeStatus } from "@/lib/walk";

export type FlowEdgeType = Edge<
  { status: EdgeStatus; moving: boolean; label?: string },
  "arch"
>;

export const edgeColor: Record<EdgeStatus, string> = {
  current: "var(--primary)",
  taken: "var(--foreground)",
  ahead: "var(--input)",
};

const isVertical = (side: Position) => side === Position.Top || side === Position.Bottom;

export function FlowEdge(props: EdgeProps<FlowEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } = props;
  const status = props.data?.status ?? "ahead";
  const moving = props.data?.moving ?? false;
  const label = props.data?.label;
  const down = isVertical(sourcePosition);
  const turns = down !== isVertical(targetPosition);

  const straight = !turns && Math.abs(down ? sourceX - targetX : sourceY - targetY) < 1;

  const [path] = straight
    ? getStraightPath(props)
    : getSmoothStepPath({
        ...props,
        borderRadius: 0,
        // Keeps the sideways part of a down-across-down arrow between the rows.
        centerY: down && !turns ? sourceY + CROSSING : undefined,
      });

  const { x, y, anchor } = labelSpot(
    { x: sourceX, y: sourceY },
    { x: targetX, y: targetY },
    sourcePosition,
    targetPosition,
  );

  return (
    <>
      <BaseEdge
        path={path}
        markerEnd={props.markerEnd}
        style={{
          stroke: edgeColor[moving ? "ahead" : status],
          strokeWidth: status === "current" && !moving ? 2 : status === "taken" ? 1.5 : 1,
        }}
      />
      {moving && (
        <>
          <path
            d={path}
            pathLength={1}
            fill="none"
            stroke={edgeColor.current}
            strokeWidth={2}
            className="flow-draw"
          />
          <rect
            x={-4}
            y={-4}
            width={8}
            height={8}
            fill="var(--primary)"
            className="flow-packet"
            style={{ offsetPath: `path("${path}")` }}
          />
        </>
      )}
      {label && (
        <EdgeLabelRenderer>
          <span
            data-edge-label
            className={cn(
              "mono absolute z-10 text-[11px] leading-4",
              turns && "bg-card px-1.5",
              status === "ahead" && "text-muted-foreground",
              status === "current" && "text-primary",
            )}
            style={{ transform: `translate(${x}px, ${y}px) translate(${anchor})` }}
          >
            {label}
          </span>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
