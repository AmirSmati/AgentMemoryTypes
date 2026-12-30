"use client";

import { useEffect, useRef, useState } from "react";
import { getStep, stepTitle } from "@/lib/walk";
import { createFilm, type FilmStage } from "./film/film";
import type { GraphProps } from "./graph";
import { nodeName, roles } from "./roles";

export default function GraphFilm({
  arch,
  trail,
  forward,
  selectedId,
  onSelect,
  onFail,
}: GraphProps & {
  /** Called when the browser can't draw 3D. */
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const captions = useRef<HTMLDivElement>(null);
  const film = useRef<FilmStage>(null);
  const [ready, setReady] = useState(false);
  const step = getStep(arch, trail[trail.length - 1]);
  const nodes = arch.nodes.filter((n) => step.nodes.includes(n.id));

  useEffect(() => {
    const element = box.current;
    const text = captions.current;
    if (!element || !text) return;
    let closed = false;
    const measure = () =>
      film.current?.resize(element.clientWidth, element.clientHeight, text.offsetHeight);
    const observer = new ResizeObserver(measure);
    const font = getComputedStyle(element).fontFamily;
    // Words are drawn to textures once, so the font has to be there first.
    void document.fonts
      .load(`500 72px ${font}`)
      .catch(() => {})
      .then(() => {
        if (closed) return;
        try {
          film.current = createFilm(element, font, { onLost: onFail });
        } catch {
          onFail();
          return;
        }
        measure();
        observer.observe(element);
        observer.observe(text);
        setReady(true);
      });
    return () => {
      closed = true;
      observer.disconnect();
      film.current?.dispose();
      film.current = null;
    };
  }, [onFail]);

  useEffect(() => {
    if (ready) film.current?.play(arch.film[step.id], forward);
  }, [ready, arch, step, forward]);

  return (
    <div
      role="group"
      aria-label={`${arch.name} film`}
      data-view="cinema"
      className="film-height relative -mx-[clamp(1.25rem,3.2vw,3rem)] overflow-hidden"
      onPointerMove={(event) => {
        if (event.pointerType === "touch") return;
        const r = event.currentTarget.getBoundingClientRect();
        film.current?.point(
          ((event.clientX - r.left) / r.width) * 2 - 1,
          1 - ((event.clientY - r.top) / r.height) * 2,
        );
      }}
      onPointerLeave={() => film.current?.point(0, 0)}
    >
      <div ref={box} className="absolute inset-0" />
      <div
        ref={captions}
        data-captions
        className="band absolute inset-x-0 bottom-0 bg-linear-to-t from-background from-65% to-transparent pt-10 pb-4"
      >
        <div className="flex flex-wrap items-baseline gap-x-4">
          <p className="text-[1.75rem] leading-tight font-medium tracking-[-0.025em] lg:text-[2.25rem]">
            {stepTitle(arch, step)}
          </p>
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              data-node-id={node.id}
              data-status="current"
              aria-pressed={node.id === selectedId}
              aria-label={`${nodeName(node, "current")} See the algorithm`}
              onClick={() => onSelect(node.id)}
              className="mono min-h-11 cursor-pointer text-muted-foreground underline decoration-input underline-offset-4 transition-colors hover:text-foreground sm:min-h-8"
            >
              {nodes.length > 1 ? node.label : roles[node.role].label} algorithm
            </button>
          ))}
        </div>
        <p className="mt-1 max-w-[46em] text-pretty">{step.text}</p>
      </div>
    </div>
  );
}
