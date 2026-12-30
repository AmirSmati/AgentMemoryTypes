export type Role = "io" | "model" | "storage" | "decision" | "process" | "retrieval";
export type Side = "top" | "right" | "bottom" | "left";
export type Group = "memory" | "rag" | "agentic";

export type Algorithm = {
  name: string;
  /** Python code in order. Joined, the parts make one working snippet. */
  parts: { note: string; code: string }[];
  /** `output` is what the code really prints. Check it by running it. */
  example?: { code: string; output: string };
  /** Which pieces the snippet leaves to a library, a model or another box. */
  outside?: string;
};

export type ArchNode = {
  id: string;
  label: string;
  role: Role;
  /** What leaves this node, in at most 12 characters. Shown on the graph. */
  output: string;
  /** Grid position on a wide screen, read left to right. Phones swap the two. */
  col: number;
  row: number;
  /** Set on work done before the question arrives. */
  phase?: "before";
  takesIn: string;
  does: string;
  givesOut: string;
  /** Shown when the box is clicked. */
  algorithm: Algorithm;
};

export type ArchEdge = {
  from: string;
  to: string;
  label?: string;
  /** Sides of the boxes the arrow leaves and enters. Default: right to left. */
  exit?: Side;
  enter?: Side;
};

export type Step = {
  id: string;
  /** More than one node when work happens in parallel. */
  nodes: string[];
  /** Heading for a step with several nodes. Default: the node labels. */
  title?: string;
  /** What happens to Sam's question at this step. */
  text: string;
  /** Nodes that feed this step. Default: the nodes of the previous step. */
  from?: string[];
  /** Empty on the last step. The first option is the one Next takes. */
  next: { to: string; choice?: string }[];
};

/** Where a piece of text came from. Sets its colour in the cinematic view. */
export type TextSource = "question" | "files" | "web" | "answer" | "system";

export type ShotLine = {
  /** A line that keeps its id keeps its words, and they travel between shots. */
  id: string;
  source: TextSource;
  /** Words split by spaces. A leading "-" strikes a word out. */
  text?: string;
  label?: string;
  /** A short note after the line. */
  tag?: string;
  /** Text size. Default 1. */
  size?: number;
  quiet?: boolean;
  /** Shows bars, standing for an embedding, instead of words. */
  vector?: boolean;
  /** Words arrive one by one, out of the model. */
  stream?: boolean;
  /** Spreads the words across the stage. */
  spread?: boolean;
  /** Closeness in meaning, 0 to 1. Brings the line nearer and raises a hill. */
  near?: number;
  /** New words grow out of this line of the previous shot. */
  from?: string;
};

/** The time of day, which sets every colour in the cinematic view. */
export type Sky = "dusk" | "night" | "lamp" | "abroad" | "forge" | "dawn";

export type Shot = {
  sky: Sky;
  lines: ShotLine[];
  links?: [from: string, to: string][];
  /** Draws a page around the lines. */
  page?: boolean;
  /** Draws the model as a tunnel behind the lines. */
  gate?: boolean;
  /** Camera angle in radians. Positive looks from the right. */
  turn?: number;
};

/** One shot per step, by step id. */
export type Film = Record<string, Shot>;

export type Architecture = {
  slug: string;
  group: Group;
  name: string;
  summary: string;
  question: string;
  nodes: ArchNode[];
  edges: ArchEdge[];
  steps: Step[];
  film: Film;
  goodFor: string;
  watchOut: string;
  notes?: { title: string; text: string }[];
  sources?: { label: string; authors: string; year: number; url: string }[];
};
