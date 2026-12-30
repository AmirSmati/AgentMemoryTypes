"use client";

import "@xyflow/react/dist/style.css";
import {
  MarkerType,
  Position,
  ReactFlow,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Architecture } from "@/content/types";
import { layoutGraph } from "@/lib/layout";
import { edgeId, getStatus } from "@/lib/walk";
import { edgeColor, FlowEdge, type FlowEdgeType } from "./flow-edge";
import { FlowNode, type FlowNodeType } from "./flow-node";

type RegionType = Node<Record<string, never>, "region">;

function Region({}: NodeProps<RegionType>) {
  return (
    <div className="mono size-full border bg-background px-3 py-2 text-xs leading-4 text-muted-foreground">
      Before the question
    </div>
  );
}

const nodeTypes = { arch: FlowNode, region: Region };
const edgeTypes = { arch: FlowEdge };

/** Tells React Flow where arrows attach. Without it, arrows vanish for a moment
 *  on every step while the boxes are measured again. */
function attachPoints(width: number, height: number) {
  const points = {
    [Position.Top]: { x: width / 2, y: 0 },
    [Position.Right]: { x: width, y: height / 2 },
    [Position.Bottom]: { x: width / 2, y: height },
    [Position.Left]: { x: 0, y: height / 2 },
  };
  return Object.values(Position).flatMap((position) => [
    { id: `out-${position}`, type: "source" as const, position, ...points[position] },
    { id: `in-${position}`, type: "target" as const, position, ...points[position] },
  ]);
}

export type GraphProps = {
  arch: Architecture;
  trail: string[];
  /** Whether the last move was a step forward. */
  forward: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function Graph({ arch, trail, forward, selectedId, onSelect }: GraphProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(
    () => (width > 0 ? layoutGraph(arch, width) : null),
    [arch, width],
  );

  const { nodes, edges } = useMemo(() => {
    if (!layout) return { nodes: [], edges: [] };

    const status = getStatus(arch, trail);
    const nodes: (FlowNodeType | RegionType)[] = arch.nodes.map((node) => {
      const { x, y, width, height } = layout.nodes[node.id];
      return {
        id: node.id,
        type: "arch",
        position: { x, y },
        width,
        height,
        handles: attachPoints(width, height),
        data: {
          node,
          status: status.nodes[node.id],
          selected: node.id === selectedId,
          compact: layout.compact,
          arriving: forward,
          onSelect,
        },
      };
    });
    if (layout.before) {
      const { x, y, width, height } = layout.before;
      nodes.unshift({
        id: "before-region",
        type: "region",
        position: { x, y },
        width,
        height,
        zIndex: -1,
        data: {},
      });
    }

    const edges: FlowEdgeType[] = arch.edges.map((e) => {
      const id = edgeId(e.from, e.to);
      const { exit, enter } = layout.edges[id];
      const edge = status.edges[id];
      return {
        id,
        type: "arch",
        source: e.from,
        target: e.to,
        sourceHandle: `out-${exit}`,
        targetHandle: `in-${enter}`,
        zIndex: edge === "current" ? 2 : edge === "taken" ? 1 : 0,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: edgeColor[edge],
          width: 14,
          height: 14,
          markerUnits: "userSpaceOnUse",
        },
        data: { status: edge, moving: forward && edge === "current", label: e.label },
      };
    });
    return { nodes, edges };
  }, [arch, layout, trail, forward, selectedId, onSelect]);

  return (
    <div className="bg-card py-2 sm:p-2">
      <div
        ref={ref}
        role="group"
        aria-label={`${arch.name} graph`}
        style={{ height: layout ? layout.height * layout.zoom : 480 }}
      >
        {layout && (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            viewport={{ x: 0, y: 0, zoom: layout.zoom }}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
          />
        )}
      </div>
    </div>
  );
}
