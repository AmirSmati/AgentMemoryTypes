# LLM memory and RAG, step by step

A small site for learning how LLM memory strategies and RAG architectures work. Each page has a graph you step through, from the user's input to the response. Everything is scripted; no model is called.

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm lint
pnpm typecheck
pnpm build
```

## Add a page

1. Copy a file in `content/`, such as `naive-rag.ts`, and edit it. `content/types.ts` describes every field.
2. In `content/index.ts`, replace the page's plain name with your new entry.

The build fails if a graph is broken, for example if a step can't reach Response.

`col` and `row` place a node on wide screens. Phones turn the graph to run top to bottom, which has room for three rows side by side.

## Algorithms

Every node needs an `algorithm`, which opens when its box is clicked. Shared ones are in `content/algorithms/shared.ts`. The code is Python in parts, each with a note, and the parts joined together must run. `example.output` must be what the code really prints, so run it before you write it down.

## Cinematic shots

Every step needs a shot in the page's `film` (see `content/film/`). A shot lists
the lines of text on stage. Give a line the same `id` in two shots and its words
travel from one to the other. Start a word with `-` to strike it out. Its `sky` sets the colours. The build
fails if a step has no shot. `Shot` and `ShotLine` in `content/types.ts` explain
every option.
