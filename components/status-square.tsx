import { cn } from "@/lib/utils";

/** Filled: now. Olive outline: done. Grey outline: still ahead. */
export function StatusSquare({
  status,
  className,
}: {
  status: "current" | "taken" | "ahead";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "block shrink-0 border-2 bg-background transition-colors",
        status === "ahead" ? "border-input" : "border-primary",
        status === "current" && "bg-primary",
        className,
      )}
    />
  );
}
