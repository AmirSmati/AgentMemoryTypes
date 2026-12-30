"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { edgeLine, layoutGraph } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { edgeId, getStatus, type EdgeStatus } from "@/lib/walk";
import { edgeColor } from "./flow-edge";
import type { GraphProps } from "./graph";
import { nodeName, roles } from "./roles";
import { createStage, type Stage } from "./stage/stage";
import { StatusSquare } from "./status-square";

export type StageHandle = Pick<Stage, "turnBy" | "resetView">;

const HEIGHTS = { normal: 114, compact: 96, tallGap: 40 };
const edgeOrder: EdgeStatus[] = ["ahead", "taken", "current"];

export default function Graph3D({
  arch,
  trail,
  forward,
  selectedId,
  onSelect,
  onTurned,
  onFail,
  ref,
}: GraphProps & {
  onTurned: (turned: boolean) => void;
  /** Called when the browser can't draw 3D. */
  onFail: () => void;
  ref: React.Ref<StageHandle>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [width, setWidth] = useState(0);
  const markerId = useId();

  useImperativeHandle(ref, () => ({
    turnBy: (turn, lift) => stage.current?.turnBy(turn, lift),
    resetView: () => stage.current?.resetView(),
  }));

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(
    () => (width > 0 ? layoutGraph(arch, width, HEIGHTS) : null),
    [arch, width],
  );
  const status = useMemo(() => getStatus(arch, trail), [arch, trail]);

  useEffect(() => {
    try {
      stage.current = createStage(host.current!, arch, {
        onView: (labelMatrix, floorMatrix, turned) => {
          if (labels.current) labels.current.style.transform = labelMatrix;
          if (floor.current) floor.current.style.transform = floorMatrix;
          onTurned(turned);
        },
        onLost: onFail,
      });
    } catch {
      onFail();
    }
    return () => {
      stage.current?.dispose();
      stage.current = null;
    };
  }, [arch, onTurned, onFail]);

  useEffect(() => {
    if (layout) stage.current?.setLayout(layout);
  }, [layout, arch, onTurned, onFail]);

  const ready = layout !== null;
  useEffect(() => {
    if (ready) stage.current?.setStatus(status, forward);
  }, [ready, status, forward]);

  useEffect(() => {
    if (selectedId) stage.current?.play(selectedId);
  }, [selectedId]);

  const layer = layout && {
    width: layout.width,
    height: layout.height,
    left: (layout.width * (layout.zoom - 1)) / 2,
    top: (layout.height * (layout.zoom - 1)) / 2,
  };

  // Labels that break a line lie on the floor with it. The rest stand clear of
  // the slabs, so nothing covers them when the graph is turned.
  const edgeLabels = (onLine: boolean) =>
    layout &&
    arch.edges.map((e) => {
      const { x, y, anchor, turns } = edgeLine(layout, e).label;
      if (!e.label || turns !== onLine) return null;
      const state = status.edges[edgeId(e.from, e.to)];
      return (
        <span
          key={edgeId(e.from, e.to)}
          data-edge-label
          className={cn(
            "mono absolute top-0 left-0 text-[11px] leading-4",
            onLine && "bg-card px-1.5",
            state === "ahead" && "text-muted-foreground",
            state === "current" && "text-primary",
          )}
          style={{ transform: `translate(${x}px, ${y}px) translate(${anchor})` }}
        >
          {e.label}
        </span>
      );
    });

  return (
    <div className="bg-card py-2 sm:p-2">
      <div
        ref={box}
        role="group"
        aria-label={`${arch.name} graph`}
        data-view="3d"
        className="relative cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing"
        style={{ height: layout ? layout.height * layout.zoom : 480 }}
        onPointerDown={(event) => {
          if (event.button === 0)
            drag.current = { x: event.clientX, y: event.clientY, moved: false };
        }}
        onPointerMove={(event) => {
          const from = drag.current;
          if (!from) return;
          const dx = event.clientX - from.x;
          const dy = event.clientY - from.y;
          if (!from.moved && Math.hypot(dx, dy) < 5) return;
          // Taking the pointer here also stops the drag ending as a click.
          if (!from.moved) event.currentTarget.setPointerCapture(event.pointerId);
          const touch = event.pointerType === "touch";
          stage.current?.turnBy(-dx * 0.005, touch ? 0 : dy * 0.005);
          drag.current = { x: event.clientX, y: event.clientY, moved: true };
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={() => {
          if (!drag.current?.moved) drag.current = null;
        }}
      >
        <div ref={floor} className="absolute" style={layer ?? undefined}>
          {layout?.before && (
            <div
              className="mono absolute border bg-background px-3 py-0.5 text-xs leading-4 text-muted-foreground"
              style={{
                left: layout.before.x,
                top: layout.before.y,
                width: layout.before.width,
                height: layout.before.height,
              }}
            >
              Before the question
            </div>
          )}
          {layout && (
            <svg
              aria-hidden
              width={layout.width}
              height={layout.height}
              className="absolute inset-0 overflow-visible"
            >
              <defs>
                {edgeOrder.map((s) => (
                  <marker
                    key={s}
                    id={`${markerId}-${s}`}
                    viewBox="0 0 8 8"
                    refX="8"
                    refY="4"
                    markerWidth="8"
                    markerHeight="8"
                    markerUnits="userSpaceOnUse"
                    orient="auto"
                  >
                    <path d="M0 0 8 4 0 8Z" fill={edgeColor[s]} />
                  </marker>
                ))}
              </defs>
              {/* Later arrows are drawn on top, so the current one is last. */}
              {edgeOrder.flatMap((s) =>
                arch.edges
                  .filter((e) => status.edges[edgeId(e.from, e.to)] === s)
                  .map((e) => {
                    const d = `M${edgeLine(layout, e)
                      .points.map((p) => `${p.x} ${p.y}`)
                      .join("L")}`;
                    const moving = forward && s === "current";
                    return (
                      <g key={edgeId(e.from, e.to)} fill="none">
                        <path
                          data-edge
                          d={d}
                          stroke={edgeColor[moving ? "ahead" : s]}
                          strokeWidth={s === "current" ? 2.5 : s === "taken" ? 1.75 : 1}
                          markerEnd={`url(#${markerId}-${s})`}
                        />
                        {moving && (
                          <path
                            key={trail.length}
                            d={d}
                            pathLength={1}
                            stroke={edgeColor.current}
                            strokeWidth={2.5}
                            className="flow-draw"
                          />
                        )}
                      </g>
                    );
                  }),
              )}
            </svg>
          )}
          {edgeLabels(true)}
        </div>

        <div ref={host} className="pointer-events-none absolute inset-0" />

        <div
          ref={labels}
          className="pointer-events-none absolute"
          style={layer ?? undefined}
        >
          {edgeLabels(false)}
          {layout &&
            arch.nodes.map((node) => {
              const { x, y, width, height } = layout.nodes[node.id];
              const state = status.nodes[node.id];
              const current = state === "current";
              return (
                <button
                  key={node.id}
                  type="button"
                  data-node-id={node.id}
                  data-status={state}
                  aria-pressed={node.id === selectedId}
                  aria-label={nodeName(node, state)}
                  onClick={() => onSelect(node.id)}
                  onPointerEnter={() => stage.current?.setHovered(node.id)}
                  onPointerLeave={() => stage.current?.setHovered(null)}
                  onFocus={() => stage.current?.setHovered(node.id)}
                  onBlur={() => stage.current?.setHovered(null)}
                  style={{ left: x, top: y, width, height }}
                  className={cn(
                    "pointer-events-auto absolute flex cursor-pointer scroll-mt-4 flex-col items-center justify-end border px-1 pb-1.5 text-center transition-colors duration-200 hover:border-foreground motion-reduce:transition-none",
                    state === "ahead" && "text-muted-foreground",
                    state === "before" && "border-input",
                    state === "taken" && "border-foreground",
                    current && "border-primary ring-1 ring-primary",
                    node.id === selectedId &&
                      "outline-2 outline-offset-3 outline-foreground",
                  )}
                >
                  {state !== "before" && (
                    <StatusSquare
                      status={state}
                      className="absolute top-1.5 right-1.5 size-2.5"
                    />
                  )}
                  <span
                    className={cn(
                      "font-medium text-balance",
                      layout.compact ? "text-xs leading-3.5" : "text-[13px] leading-4",
                    )}
                  >
                    {node.label}
                  </span>
                  <span className="mono text-[11px] leading-3.5 text-muted-foreground">
                    {roles[node.role].short}
                  </span>
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
