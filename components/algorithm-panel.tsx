"use client";

import { useState } from "react";
import type { Algorithm, ArchNode } from "@/content/types";
import { Breakdown } from "./explanation";
import { RoleTag } from "./roles";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";

/** Opens beside the graph when a box is clicked. */
export function AlgorithmPanel({
  node,
  onClose,
}: {
  node?: ArchNode;
  onClose: () => void;
}) {
  // Keeps the text in place while the panel slides away.
  const [shown, setShown] = useState(node);
  if (node && node !== shown) setShown(node);

  return (
    <Sheet open={!!node} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="gap-0 overflow-y-auto overscroll-contain text-base leading-[1.6] shadow-none data-[side=right]:w-full data-[side=right]:sm:max-w-[41rem]"
        showCloseButton={false}
      >
        {shown && (
          <>
            <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-popover py-2 pr-2 pl-5 sm:pl-7">
              <RoleTag role={shown.role} full />
              <Button
                variant="ghost"
                className="h-11 px-4 text-[0.9375rem] font-normal"
                onClick={onClose}
              >
                Close
              </Button>
            </header>
            <div className="px-5 pt-6 pb-14 sm:px-7">
              <SheetTitle className="mb-5 text-[2rem] leading-[1.08] font-medium tracking-[-0.025em]">
                {shown.label}
              </SheetTitle>
              <Breakdown node={shown} />
              <AlgorithmText key={shown.id} algorithm={shown.algorithm} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AlgorithmText({ algorithm }: { algorithm: Algorithm }) {
  const { name, parts, example, outside } = algorithm;
  const [copy, setCopy] = useState("Copy code");
  // Line numbers run on from one part to the next.
  const starts = parts.map((_, i) =>
    parts.slice(0, i).reduce((n, p) => n + p.code.split("\n").length, 1),
  );

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(joinParts(parts));
      setCopy("Copied");
    } catch {
      setCopy("Copying was blocked");
    }
  };

  return (
    <section aria-label="Algorithm" className="mt-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="mono text-muted-foreground">Algorithm, in Python</p>
          <h3 className="text-2xl leading-tight font-medium tracking-[-0.02em]">
            {name}
          </h3>
        </div>
        <button
          type="button"
          onClick={copyCode}
          className="mono min-h-11 shrink-0 cursor-pointer text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground"
        >
          <span aria-live="polite">{copy}</span>
        </button>
      </div>

      <ol className="mt-3 border">
        {parts.map((part, i) => (
          <li key={i} className="border-b last:border-b-0">
            <p className="px-4 py-3 text-[0.9375rem] leading-normal">{part.note}</p>
            <Code code={part.code} start={starts[i]} />
          </li>
        ))}
      </ol>

      {example && (
        <div className="mt-8">
          <h4 className="font-medium">Try it on a tiny example</h4>
          <div className="mt-2 border">
            <Code code={example.code} />
            <p className="mono border-t px-4 pt-2.5 text-muted-foreground">Prints</p>
            <pre className="mono px-4 pt-1 pb-3 whitespace-pre-wrap">
              {example.output}
            </pre>
          </div>
        </div>
      )}
      {outside && (
        <div className="mt-8">
          <h4 className="font-medium">Not shown here</h4>
          <p className="mt-1 text-[0.9375rem] leading-normal">{outside}</p>
        </div>
      )}
    </section>
  );
}

/** A part that starts a new top-level statement gets a blank line before it. */
function joinParts(parts: Algorithm["parts"]) {
  return parts
    .map(({ code }, i) => (i > 0 && !code.startsWith(" ") ? "\n\n" : "") + code)
    .join("\n")
    .concat("\n");
}

const KEYWORDS = /\b(and|break|class|def|else|for|from|if|import|in|lambda|not|return)\b/;
const TOKENS = new RegExp(`("[^"]*"|#.*|${KEYWORDS.source})`);

function Code({ code, start }: { code: string; start?: number }) {
  return (
    <pre className="mono bg-secondary py-2.5 pr-3 max-sm:text-xs">
      <code>
        {code.split("\n").map((line, i) => (
          <span key={i} className="grid grid-cols-[2.75rem_1fr]">
            <span
              aria-hidden
              className="pr-3 text-right text-muted-foreground select-none"
            >
              {start !== undefined && start + i}
            </span>
            <span
              className="min-w-0 break-words whitespace-pre-wrap"
              style={hangingIndent(line)}
            >
              {highlight(line)}
              {"\n"}
            </span>
          </span>
        ))}
      </code>
    </pre>
  );
}

/** Keeps a wrapped line to the right of where it began. */
function hangingIndent(line: string) {
  const indent = line.search(/\S|$/) + 2;
  return { paddingLeft: `${indent}ch`, textIndent: `-${indent}ch` };
}

/** Heavier keywords, quieter strings and comments. */
function highlight(line: string) {
  const pieces = [];
  let rest = line;
  for (let match; (match = TOKENS.exec(rest));) {
    const word = match[0];
    pieces.push(rest.slice(0, match.index));
    pieces.push(
      <span
        key={pieces.length}
        className={/^["#]/.test(word) ? "text-muted-foreground" : "font-bold"}
      >
        {word}
      </span>,
    );
    rest = rest.slice(match.index + word.length);
  }
  return [...pieces, rest];
}
