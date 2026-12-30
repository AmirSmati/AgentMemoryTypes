"use client";

import { LocateFixedIcon, RotateCcwIcon, RotateCwIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import {
  reportNoWebGL,
  saveView,
  useGraphView,
  views,
  type View,
} from "@/lib/graph-view";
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

const GraphFilm = dynamic(() => import("./graph-film"), {
  ssr: false,
  loading: () => (
    <p role="status" className="mono film-height py-4 text-muted-foreground">
      Dimming the lights
    </p>
  ),
});

const viewNames: Record<View, string> = {
  "3d": "3D",
  flat: "Flat",
  cinema: "Cinematic",
};

const QUARTER = Math.PI / 12;
const tool =
  "flex h-11 w-10 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:size-9";

export function GraphFigure({
  onCinema,
  onFullScreen,
  ...props
}: GraphProps & { onCinema: () => void; onFullScreen: () => void }) {
  const { view, unavailable } = useGraphView();
  const [turned, setTurned] = useState(false);
  const stage = useRef<StageHandle>(null);
  const cinema = view === "cinema";

  return (
    <figure className={cn("bg-card", !cinema && "border border-b-0")}>
      <figcaption
        className={cn(
          "mono flex flex-wrap items-center gap-x-6 gap-y-1 py-1",
          !cinema && "border-b pr-1 pl-4 sm:pl-5",
        )}
      >
        <span className="py-1">Sam asks: “{props.arch.question}”</span>
        <span className="py-1 text-muted-foreground max-sm:hidden">
          Simplified simulation
        </span>
        {!cinema && (
          <span className="py-1 text-muted-foreground max-[1479px]:hidden">
            Click a box for its algorithm
          </span>
        )}
        <div className="ml-auto flex items-center max-sm:-ml-1.5 max-sm:w-full max-sm:flex-wrap">
          {unavailable ? (
            <p role="status" className="px-3 py-1.5 text-muted-foreground">
              This browser can’t show the 3D view.
            </p>
          ) : (
            <div role="group" aria-label="Graph view" className="flex">
              {views.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => {
                    saveView(option);
                    if (option === "cinema") onCinema();
                  }}
                  className={cn(
                    "flex h-11 cursor-pointer items-center gap-2 px-3 transition-colors max-sm:px-1.5 hover:text-foreground sm:h-9",
                    view !== option && "text-muted-foreground",
                  )}
                >
                  <StatusSquare
                    status={view === option ? "current" : "ahead"}
                    className="size-2.5 border"
                  />
                  {viewNames[option]}
                </button>
              ))}
            </div>
          )}
          {cinema && (
            <button
              type="button"
              onClick={onFullScreen}
              className="ml-2 h-11 cursor-pointer border-l px-3 pl-5 text-muted-foreground transition-colors hover:text-foreground max-sm:hidden sm:h-9"
            >
              Full screen
            </button>
          )}
          {view === "3d" && (
            <div
              role="group"
              aria-label="Turn the graph"
              className="ml-2 flex border-l pl-2 max-sm:ml-auto max-sm:border-l-0 max-sm:pl-0"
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
                  "flex h-11 items-center justify-center whitespace-nowrap text-muted-foreground transition-colors max-sm:w-10 sm:h-9 sm:px-3",
                  turned
                    ? "cursor-pointer underline decoration-input underline-offset-4 hover:text-foreground"
                    : "cursor-default opacity-60",
                )}
              >
                <LocateFixedIcon aria-hidden className="size-4 sm:hidden" />
                <span className="max-sm:sr-only">Reset view</span>
              </button>
            </div>
          )}
        </div>
      </figcaption>
      {view === "3d" && (
        <Graph3D {...props} ref={stage} onTurned={setTurned} onFail={reportNoWebGL} />
      )}
      {view === "flat" && <Graph {...props} />}
      {cinema && <GraphFilm {...props} onFail={reportNoWebGL} />}
      <p
        className={cn(
          "mono border-t py-2 text-muted-foreground",
          !cinema && "px-4 sm:px-5",
        )}
      >
        <span className="sm:hidden">Simplified simulation. </span>
        {!cinema && "Click a box for its algorithm. "}
        Sam and the travel documents are made up.
      </p>
    </figure>
  );
}
