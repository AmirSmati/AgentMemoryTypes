import {
  CogIcon,
  DatabaseIcon,
  DiamondIcon,
  FileTextIcon,
  LayersIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react";
import type { ArchNode, Role } from "@/content/types";
import type { NodeStatus } from "@/lib/walk";
import { cn } from "@/lib/utils";

/** Roles differ by word, icon and shade of grey. Olive is kept for progress. */
export const roles: Record<
  Role,
  { label: string; short: string; icon: LucideIcon; tag: string }
> = {
  io: {
    label: "Input/output",
    short: "I/O",
    icon: FileTextIcon,
    tag: "border-foreground bg-card text-foreground",
  },
  model: {
    label: "Model",
    short: "Model",
    icon: LayersIcon,
    tag: "border-foreground bg-foreground text-background",
  },
  storage: {
    label: "Storage",
    short: "Storage",
    icon: DatabaseIcon,
    tag: "border-muted-foreground bg-muted-foreground text-background",
  },
  retrieval: {
    label: "Retrieval",
    short: "Retrieval",
    icon: SearchIcon,
    tag: "border-input bg-secondary text-foreground",
  },
  decision: {
    label: "Decision",
    short: "Decision",
    icon: DiamondIcon,
    tag: "border-dashed border-foreground bg-card text-foreground",
  },
  process: {
    label: "Processing",
    short: "Process",
    icon: CogIcon,
    tag: "border-secondary bg-secondary text-muted-foreground",
  },
};

const statusText: Record<NodeStatus, string> = {
  current: "current step",
  taken: "done",
  ahead: "not reached yet",
  before: "done before the question",
};

/** What a screen reader says for a box in the graph. */
export const nodeName = (node: ArchNode, status: NodeStatus) =>
  `${node.label}. ${roles[node.role].label}, ${statusText[status]}.`;

export function RoleTag({
  role,
  full,
  icon = true,
}: {
  role: Role;
  full?: boolean;
  icon?: boolean;
}) {
  const { label, short, icon: Icon, tag } = roles[role];
  return (
    <span
      className={cn(
        "mono inline-flex items-center gap-1 border px-1",
        full ? "text-xs leading-5" : "text-[11px] leading-3.5",
        tag,
      )}
    >
      {icon && <Icon aria-hidden className="size-2.75 shrink-0" />}
      {full ? label : short}
    </span>
  );
}
