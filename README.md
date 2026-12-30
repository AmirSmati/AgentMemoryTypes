# LLM memory and RAG, step by step

![The last step of Naive RAG in the Cinematic view. The answer, "No. Your visa PDF says short stays don't need one.", stands in front of a rising sun, with a line back to the passage it came from.](docs/images/cinematic-answer.png)

An interactive site for learning how LLM memory strategies and RAG architectures work. RAG stands for retrieval-augmented generation: find relevant text first, then write the answer with it.

Each architecture gets one page with a graph. You step through it from the user's input to the response and see what happens to one question along the way. A page works if you can step through its graph and then explain the architecture from memory.

## Scope

### Pages

Thirteen pages are planned. Two are built.

| Group | Built | Planned |
| --- | --- | --- |
| Memory and context | None yet | Plain context, Sliding window, Compaction, MemGPT, LLMLingua, CAG |
| RAG architectures | Naive RAG, Corrective RAG (CRAG) | Advanced RAG, Self-RAG, GraphRAG |
| Agentic systems | None yet | Agentic RAG, Sub-agents |

Planned pages show in grey in the sidebar.

### What each page has

- The name and a short summary.
- A graph with Play, Back, Next and Restart. The left and right arrow keys work too.
- Real branches. In Corrective RAG you choose whether the passages found were good, unsure or bad, and each choice takes its own path.
- An explanation of the current step, what the architecture is good for, what to watch out for, and a source where there is one.
- The algorithm behind every component, explained part by part with Python code. Click a box to open it.

![The algorithm panel for the evaluator in Corrective RAG. It lists what goes in, what happens and what comes out, followed by Python code with notes.](docs/images/algorithm.png)

### Three views of the same graph

| View | What it shows |
| --- | --- |
| 3D | The graph as objects you can turn. This is the default. |
| Flat | The plain diagram. Also used when the browser can't draw 3D. |
| Cinematic | The text itself. Words become blocks, and each step happens to them. The sky moves from dusk to dawn as the answer gets closer. |

All three share the same steps and controls.

**Cinematic:** the search step, with closer passages nearer the front.

![The search step in the Cinematic view. A question vector links to three passages marked close, less close and far.](docs/images/cinematic-search.png)

**3D:** Corrective RAG at the point where you choose a branch.

![The Corrective RAG graph in the 3D view, with the evaluator highlighted and three choices below: good, unsure and bad.](docs/images/view-3d.png)

**Flat:** the unsure branch, where two things happen at once.

![The Corrective RAG graph in the Flat view, with Filter documents and Rewrite as keywords both highlighted.](docs/images/view-flat.png)

### What it doesn't do

- It calls no model and runs no real search. Every step is scripted.
- It has no login, database or API keys.
- It isn't a RAG library. The Python code is there to read, and the site doesn't run it.

### What is made up

Sam, the trip, the documents and the answers are invented, so don't use them as visa advice. The vector bars, hills and "close" or "far" labels in the Cinematic view are illustrations, not real scores.

## Run it

You need Node.js 20.9 or later and pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Before you commit:

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## How it is built

Next.js, React, TypeScript and Tailwind CSS. React Flow draws the Flat view, and three.js draws the 3D and Cinematic views.

The content is kept apart from the code that shows it:

| Path | What is in it |
| --- | --- |
| `content/` | Each page's text, graph, steps, algorithms and Cinematic shots |
| `components/` | The interface. `stage/` is the 3D view and `film/` is the Cinematic view |
| `lib/` | Stepping through a graph, laying it out and checking it |
| `app/` | Routes, and the colours in `globals.css` |
| `docs/images/` | Screenshots for this README |

[PRODUCT.md](PRODUCT.md) covers the goals and rules. [DESIGN.md](DESIGN.md) covers the visual design.

## Extend it

### Add a page

1. Copy a file in `content/`, such as `naive-rag.ts`, and edit it. `content/types.ts` describes every field.
2. In `content/index.ts`, replace the page's plain name with your new entry.

The build fails if a graph is broken, for example if a step can't reach Response.

`col` and `row` place a node on wide screens. Phones turn the graph to run top to bottom, which has room for three rows side by side.

### Algorithms

Every node needs an `algorithm`, which opens when its box is clicked. Shared ones are in `content/algorithms/shared.ts`. The code is Python in parts, each with a note, and the parts joined together must run. `example.output` must be what the code really prints, so run it before you write it down.

### Cinematic shots

Every step needs a shot in the page's `film` (see `content/film/`). A shot lists the lines of text on stage, and its `sky` sets the colours. Give a line the same `id` in two shots and its words travel from one to the other. Start a word with `-` to strike it out. The build fails if a step has no shot. `Shot` and `ShotLine` in `content/types.ts` explain every option.

## Licence

[MIT](LICENSE)
