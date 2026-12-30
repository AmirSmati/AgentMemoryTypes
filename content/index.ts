import { validate } from "@/lib/validate";
import { correctiveRag } from "./corrective-rag";
import { naiveRag } from "./naive-rag";
import type { Architecture, Group } from "./types";

/** Sidebar order. A plain name is a page that hasn't been written yet. */
const menu: Record<Group, (Architecture | string)[]> = {
  memory: ["Plain context", "Sliding window", "Compaction", "MemGPT", "LLMLingua", "CAG"],
  rag: [naiveRag, "Advanced RAG", correctiveRag, "Self-RAG", "GraphRAG"],
  agentic: ["Agentic RAG", "Sub-agents"],
};

export const architectures = Object.values(menu)
  .flat()
  .filter((entry): entry is Architecture => typeof entry !== "string");

// Runs during the build, so a broken graph fails it.
architectures.forEach(validate);

const groupTitles: Record<Group, string> = {
  memory: "Memory and context",
  rag: "RAG architectures",
  agentic: "Agentic systems",
};

export type SidebarGroupData = {
  title: string;
  items: { number: number; name: string; slug?: string }[];
};

const order = Object.values(menu).flat();

export const sidebarGroups: SidebarGroupData[] = (Object.keys(menu) as Group[]).map(
  (group) => ({
    title: groupTitles[group],
    items: menu[group].map((entry) => ({
      number: order.indexOf(entry) + 1,
      ...(typeof entry === "string"
        ? { name: entry }
        : { name: entry.name, slug: entry.slug }),
    })),
  }),
);

/** Where a page sits, such as "RAG architectures, 3 of 5". */
export function placeOf(arch: Architecture) {
  const group = menu[arch.group];
  return `${groupTitles[arch.group]}, ${group.indexOf(arch) + 1} of ${group.length}`;
}
