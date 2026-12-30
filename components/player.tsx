"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Architecture } from "@/content/types";
import { getRoute, getStep, nextStepId, stepTitle, type Picks } from "@/lib/walk";
import { useGraphView } from "@/lib/graph-view";
import { cn } from "@/lib/utils";
import { AlgorithmPanel } from "./algorithm-panel";
import { Explanation } from "./explanation";
import { GraphFigure } from "./graph-figure";
import { StatusSquare } from "./status-square";
import { Button } from "./ui/button";

/** How long Play stays on each step. */
const STEP_MS = 5000;
/** The cinematic view has captions to read, so it stays longer. */
const CINEMA_STEP_MS = 7500;

export function Player({ arch }: { arch: Architecture }) {
  const [trail, setTrail] = useState([arch.steps[0].id]);
  const [forward, setForward] = useState(false);
  const [picks, setPicks] = useState<Picks>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const { view } = useGraphView();
  const cinema = view === "cinema";
  const stepMs = cinema ? CINEMA_STEP_MS : STEP_MS;
  const sectionRef = useRef<HTMLElement>(null);

  const step = getStep(arch, trail[trail.length - 1]);
  const route = getRoute(arch, trail, picks);
  const nextId = nextStepId(step, picks);
  const isSplit = step.next.length > 1;
  const atEnd = !nextId;

  const goTo = (newTrail: string[]) => {
    setForward(newTrail.length > trail.length);
    setTrail(newTrail);
    setSelectedId(null);
  };

  /** Goes back to an earlier step on the trail and stops playback. */
  const returnTo = (length: number) => {
    setPlaying(false);
    goTo(trail.slice(0, length));
  };

  // Keep the current node, or the film's captions, in view, above the controls, whose height varies.
  const controlsRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(step.id);
  useEffect(() => {
    if (shownStep.current === step.id) return;
    shownStep.current = step.id;
    const node =
      document.querySelector<HTMLElement>("[data-captions]") ??
      document.querySelector<HTMLElement>(`[data-node-id="${step.nodes[0]}"]`);
    if (!node) return;
    node.style.scrollMarginBottom = `${(controlsRef.current?.offsetHeight ?? 0) + 16}px`;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [step]);

  const next = () => {
    if (!nextId) return;
    goTo([...trail, nextId]);
    if (!nextStepId(getStep(arch, nextId), picks)) setPlaying(false);
  };

  const choose = (index: number) => {
    setPicks({ ...picks, [step.id]: index });
    goTo([...trail, step.next[index].to]);
  };

  const togglePlay = () => {
    if (!playing && atEnd) goTo(trail.slice(0, 1));
    else setSelectedId(null);
    setPlaying(!playing);
  };

  const select = useCallback((id: string) => {
    setPlaying(false);
    setSelectedId(id);
    // The algorithm panel can't be drawn over a full-screen element.
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);

  // Play waits at a split until a branch is chosen.
  useEffect(() => {
    if (!playing || isSplit) return;
    const timer = setTimeout(next, stepMs);
    return () => clearTimeout(timer);
  });

  // The left and right arrow keys step from anywhere on the page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest("[role=dialog]"))
        return;
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft" && trail.length > 1) returnTo(trail.length - 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <>
      <section
        ref={sectionRef}
        aria-label="Interactive graph"
        data-sky={cinema ? arch.film[step.id].sky : undefined}
        className={cn("band pb-3", cinema && "cinema pt-6")}
      >
        <StepRail
          arch={arch}
          route={route}
          position={trail.length - 1}
          timed={playing && !isSplit}
          stepMs={stepMs}
          onReturn={returnTo}
        />

        <GraphFigure
          arch={arch}
          trail={trail}
          forward={forward}
          selectedId={selectedId}
          onSelect={select}
          onCinema={() =>
            requestAnimationFrame(() => sectionRef.current?.scrollIntoView())
          }
          onFullScreen={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void sectionRef.current?.requestFullscreen?.();
          }}
        />

        <div
          ref={controlsRef}
          role="group"
          aria-label="Step controls"
          className="sticky bottom-0 z-10 flex flex-col gap-3 border-t bg-background py-3"
        >
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5">
            <div className="flex gap-2 max-sm:w-full [&>button]:h-11 [&>button]:text-[0.9375rem] max-sm:[&>button]:flex-1 max-[359px]:gap-1 max-[359px]:[&>button]:px-1">
              <Button
                onClick={togglePlay}
                className="gap-2.5 px-4 hover:bg-foreground sm:min-w-28"
              >
                {playing ? (
                  <PauseIcon className="fill-current" />
                ) : (
                  <PlayIcon className="size-3.5! fill-current" />
                )}
                {playing ? "Pause" : "Play"}
              </Button>
              <Button
                variant="outline"
                className={stepButton}
                focusableWhenDisabled
                disabled={trail.length === 1}
                onClick={() => returnTo(trail.length - 1)}
              >
                Back
              </Button>
              <Button
                variant="outline"
                className={stepButton}
                focusableWhenDisabled
                disabled={atEnd}
                onClick={next}
              >
                Next
              </Button>
              <Button
                variant="ghost"
                className="px-3 font-normal text-muted-foreground hover:bg-transparent"
                onClick={() => {
                  setPicks({});
                  returnTo(1);
                }}
              >
                Restart
              </Button>
            </div>
            <p aria-live="polite" className="mono">
              <span className="text-muted-foreground">
                Step {trail.length} of {route.length}
              </span>{" "}
              {stepTitle(arch, step)}
            </p>
            <a
              href="#explanation"
              className="ml-auto text-[0.9375rem] text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground"
            >
              Read explanation
            </a>
          </div>

          {isSplit && (
            <div role="group" aria-labelledby="split-title">
              <p id="split-title" className="mono text-muted-foreground">
                {playing ? "Playback is waiting. " : ""}Choose a branch. Next takes the
                marked one.
              </p>
              <div className="mt-2 grid divide-y border border-input bg-card lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                {step.next.map((option, index) => {
                  const marked = index === (picks[step.id] ?? 0);
                  return (
                    <button
                      key={option.to}
                      type="button"
                      onClick={() => choose(index)}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-[0.9375rem] leading-snug transition-colors hover:bg-secondary hover:text-foreground",
                        marked ? "bg-secondary" : "text-muted-foreground",
                      )}
                    >
                      <StatusSquare
                        status={marked ? "current" : "ahead"}
                        className="size-2.5 border"
                      />
                      {marked && <span className="sr-only">Marked: </span>}
                      {option.choice}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      <Explanation arch={arch} step={step} stepNumber={trail.length} onSelect={select} />
      <AlgorithmPanel
        node={arch.nodes.find((n) => n.id === selectedId)}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
}

const stepButton =
  "border-input bg-secondary px-4 font-normal hover:border-foreground hover:bg-secondary aria-disabled:border-border aria-disabled:bg-transparent aria-disabled:text-muted-foreground";

function StepRail({
  arch,
  route,
  position,
  timed,
  stepMs,
  onReturn,
}: {
  arch: Architecture;
  route: string[];
  position: number;
  /** Fills the line to the next step while Play counts down. */
  timed: boolean;
  stepMs: number;
  onReturn: (length: number) => void;
}) {
  return (
    <ol aria-label="Steps on this route" className="mb-3 flex lg:mb-4">
      {route.map((id, index) => {
        const title = stepTitle(arch, getStep(arch, id));
        const status =
          index === position ? "current" : index < position ? "taken" : "ahead";
        const content = (
          <>
            <span
              className={cn(
                "mono flex items-end text-center text-xs leading-4 text-balance max-lg:sr-only lg:h-8",
                status === "current" ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <span className="sr-only">Step {index + 1}: </span>
              {title}
              {status === "ahead" && <span className="sr-only">, ahead</span>}
            </span>
            <StatusSquare status={status} className="relative size-4" />
          </>
        );
        const layout = "flex w-full flex-col items-center gap-1.5 px-1 max-lg:py-3";
        return (
          <li key={`${id}-${index}`} className="relative flex-1">
            {index < route.length - 1 && (
              <span
                aria-hidden
                className="absolute bottom-1.75 left-1/2 h-0.5 w-full bg-input max-lg:bottom-4.75"
              >
                {(index < position || (index === position && timed)) && (
                  <span
                    className={cn(
                      "block size-full origin-left bg-primary",
                      index === position && "step-timer",
                    )}
                    style={{ "--step-ms": `${stepMs}ms` } as CSSProperties}
                  />
                )}
              </span>
            )}
            {index <= position ? (
              <button
                type="button"
                aria-current={index === position ? "step" : undefined}
                onClick={() => onReturn(index + 1)}
                className={cn(layout, "cursor-pointer hover:[&>span]:text-foreground")}
              >
                {content}
              </button>
            ) : (
              <span className={layout}>{content}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
