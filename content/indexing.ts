import { buildIndex, embedText, loadFiles, splitText } from "./algorithms/shared";
import type { ArchEdge, ArchNode } from "./types";

/** The "Before the question" work shared by the first five RAG pages. */
export const indexingNodes: ArchNode[] = [
  {
    id: "documents",
    label: "Documents",
    role: "io",
    output: "plain text",
    phase: "before",
    col: 0,
    row: 0,
    takesIn: "The files Sam shared: a hotel guide and a visa PDF.",
    does: "The text is pulled out of each file.",
    givesOut: "Plain text.",
    algorithm: loadFiles,
  },
  {
    id: "chunks",
    label: "Chunks",
    role: "process",
    output: "chunk list",
    phase: "before",
    col: 1,
    row: 0,
    takesIn: "The plain text of each document.",
    does: "The text is cut into short passages, called chunks, so that a search can return one passage instead of a whole file.",
    givesOut: "A list of chunks.",
    algorithm: splitText,
  },
  {
    id: "embeddings",
    label: "Embeddings",
    role: "model",
    output: "vectors",
    phase: "before",
    col: 2,
    row: 0,
    takesIn: "Each chunk.",
    does: "An embedding model turns the chunk into an embedding: a list of numbers that stands for its meaning. Texts with similar meaning get similar numbers.",
    givesOut: "One embedding per chunk.",
    algorithm: embedText,
  },
  {
    id: "index",
    label: "Index",
    role: "storage",
    output: "vector index",
    phase: "before",
    col: 3,
    row: 0,
    takesIn: "The chunks and their embeddings.",
    does: "They are saved in an index, a store built for finding similar embeddings quickly.",
    givesOut: "A searchable index, ready before Sam asks anything.",
    algorithm: buildIndex,
  },
];

export const indexingEdges: ArchEdge[] = [
  { from: "documents", to: "chunks" },
  { from: "chunks", to: "embeddings" },
  { from: "embeddings", to: "index" },
];
