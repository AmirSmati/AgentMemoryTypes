import { useSyncExternalStore } from "react";

export const views = ["3d", "flat", "cinema"] as const;
export type View = (typeof views)[number];

const KEY = "graph-view";
const listeners = new Set<() => void>();
/** Used when the browser blocks storage. */
let chosen: View | null = null;
let failed = false;

function read(): View {
  if (failed) return "flat";
  if (chosen) return chosen;
  try {
    return views.find((view) => view === localStorage.getItem(KEY)) ?? "3d";
  } catch {
    return "3d";
  }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const notify = () => listeners.forEach((listener) => listener());

export function saveView(view: View) {
  chosen = view;
  try {
    localStorage.setItem(KEY, view);
  } catch {}
  notify();
}

/** Call when WebGL doesn't work. Everything falls back to the flat view. */
export function reportNoWebGL() {
  failed = true;
  notify();
}

export function useGraphView() {
  const view = useSyncExternalStore(subscribe, read, () => "3d" as const);
  const unavailable = useSyncExternalStore(
    subscribe,
    () => failed,
    () => false,
  );
  return { view, unavailable };
}
