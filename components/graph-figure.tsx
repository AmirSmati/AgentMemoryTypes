"use client";

import { RotateCcwIcon, RotateCwIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { Graph, type GraphProps } from "./graph";
import type { StageHandle } from "./graph-3d";
import { StatusSquare } from "./status-square";

// three.js is only downloaded by people who see the 3D view.
const Graph3D = dynamic(() => import("./graph-3d"), {
  ssr: false,
  loading: () => (
    <p role="status" className="mono h-[31rem] px-5 py-4 text-muted-foreground">
      Loading the graph
    </p>
  ),
});

type View = "3d" | "flat";
const KEY = "graph-view";
const listeners = new Set<() => void>();
/** Used when the browser blocks storage. */
let chosen: View | null = null;

function readView(): View {
  if (chosen) return chosen;
  try {
    return localStorage.getItem(KEY) === "flat" ? "flat" : "3d";
  } catch {
    return "3d";
  }
}
function saveView(view: View) {
  chosen = view;
  try {
    localStorage.setItem(KEY, view);
  } catch {}
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const QUARTER = Math.PI / 12;
const tool =
  "flex size-11 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:size-9";

export function GraphFigure(props: GraphProps) {
  const saved = useSyncExternalStore(subscribe, readView, () => "3d" as const);
  const [failed, setFailed] = useState(false);
  const [turned, setTurned] = useState(false);
  const stage = useRef<StageHandle>(null);
  const fail = useCallback(() => setFailed(true), []);
  const view = failed ? "flat" : saved;

  return (
    <figure className="border border-b-0 bg-card">
      <figcaption className="mono flex flex-wrap items-center gap-x-6 gap-y-1 border-b py-1 pr-1 pl-4 sm:pl-5">
        <span className="py-1">Sam asks: “{props.arch.question}”</span>
        <span className="py-1 text-muted-foreground max-sm:hidden">
          Simplified simulation
        </span>
        <span className="py-1 text-muted-foreground max-[1399px]:hidden">
          Click a box for its algorithm
        </span>
        <div className="ml-auto flex items-center max-sm:-ml-3 max-sm:w-full">
          {failed ? (
            <p role="status" className="px-3 py-1.5 text-muted-foreground">
              This browser can’t show the 3D view.
            </p>
          ) : (
            <div role="group" aria-label="Graph view" className="flex">
              {(["3d", "flat"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => saveView(option)}
                  className={cn(
                    "flex h-11 cursor-pointer items-center gap-2 px-3 transition-colors hover:text-foreground sm:h-9",
                    view !== option && "text-muted-foreground",
                  )}
                >
                  <StatusSquare
                    status={view === option ? "current" : "ahead"}
                    className="size-2.5 border"
                  />
                  {option === "3d" ? "3D" : "Flat"}
                </button>
              ))}
            </div>
          )}
          {view === "3d" && (
            <div
              role="group"
              aria-label="Turn the graph"
              className="ml-2 flex border-l pl-2 max-sm:ml-auto"
            >
              <button
                type="button"
                aria-label="Turn left"
                title="Turn left"
                className={tool}
                onClick={() => stage.current?.turnBy(QUARTER, 0)}
              >
                <RotateCwIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Turn right"
                title="Turn right"
                className={tool}
                onClick={() => stage.current?.turnBy(-QUARTER, 0)}
              >
                <RotateCcwIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-disabled={!turned}
                onClick={() => stage.current?.resetView()}
                className={cn(
                  "h-11 px-3 whitespace-nowrap text-muted-foreground transition-colors sm:h-9",
                  turned
                    ? "cursor-pointer underline decoration-input underline-offset-4 hover:text-foreground"
                    : "cursor-default opacity-60",
                )}
              >
                Reset view
              </button>
            </div>
          )}
        </div>
      </figcaption>
      {view === "3d" ? (
        <Graph3D {...props} ref={stage} onTurned={setTurned} onFail={fail} />
      ) : (
        <Graph {...props} />
      )}
      <p className="mono border-t px-4 py-2 text-muted-foreground sm:px-5">
        <span className="sm:hidden">Simplified simulation. </span>
        Click a box for its algorithm. Sam and the travel documents are made up.
      </p>
    </figure>
  );
}
