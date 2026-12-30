import type { Algorithm } from "../types";
import { generateOutside, generateParts, searchExample, similarityParts } from "./shared";

const py = (text: TemplateStringsArray) => String.raw(text).replace(/^\n|\n$/g, "");

export const retrieve: Algorithm = {
  name: "Top-k search by cosine similarity",
  parts: [
    ...similarityParts,
    {
      note: "Embed the question with the same model as the chunks, then search. The scores are dropped, because CRAG does its own scoring next.",
      code: py`
results = search(embed(question), index)
documents = [chunk for score, chunk in results]`,
    },
  ],
  example: searchExample,
  outside: "embed is the function shown in the Embeddings box.",
};

export const judge: Algorithm = {
  name: "Two cut-offs, three verdicts",
  parts: [
    {
      note: "Scores run from -1 (not relevant) to 1 (relevant). These two cut-offs are the ones the paper used on one of its test sets, PopQA. It set them by experiment and used different values for other sets.",
      code: py`
UPPER = 0.59
LOWER = -0.99`,
    },
    {
      note: "Score each document against the question, one at a time.",
      code: py`
def judge(question, documents):
    scores = [evaluator(question, d) for d in documents]`,
    },
    {
      note: "One clearly relevant document is enough for Good. The paper calls this verdict Correct.",
      code: py`
    if any(score > UPPER for score in scores):
        return "good"`,
    },
    {
      note: "Bad needs every document to fail. The paper calls it Incorrect.",
      code: py`
    if all(score < LOWER for score in scores):
        return "bad"`,
    },
    {
      note: "Anything in between is Unsure, which the paper calls Ambiguous.",
      code: py`
    return "unsure"`,
    },
  ],
  example: {
    code: py`
# Pretend the evaluator gave each document the score shown.
evaluator = lambda question, score: score

print(judge("Do I need a visa?", [0.8, -0.7, -1.0]))
print(judge("Do I need a visa?", [0.2, -0.7, -1.0]))
print(judge("Do I need a visa?", [-1.0, -1.0, -1.0]))`,
    output: `good
unsure
bad`,
  },
  outside:
    "evaluator is a small language model, T5-large, that the authors trained to score relevance.",
};

export const doBoth: Algorithm = {
  name: "Follow both paths, then join",
  parts: [
    {
      note: "Filter the retrieved documents, exactly as after a Good verdict.",
      code: py`
def do_both(question, documents):
    internal = refine(question, documents)`,
    },
    {
      note: "Also search the web, exactly as after a Bad verdict. Neither path needs the other's result, so they can run at the same time.",
      code: py`
    external = web_search(rewrite(question), question)`,
    },
    {
      note: "Put the two texts together. The model will read both.",
      code: py`
    return internal + "\n" + external`,
    },
  ],
  outside: "refine, rewrite and web_search are shown in the next boxes on each path.",
};

export const refine: Algorithm = {
  name: "Split, score, filter, rejoin",
  parts: [
    {
      note: "Cut each document into strips of up to three sentences. The paper says “a few sentences”, so three is our choice. A document of one or two sentences stays whole.",
      code: py`
import re

def to_strips(document, size=3):
    sentences = re.split(r"(?<=[.!?])\s+", document.strip())
    return [" ".join(sentences[i:i + size])
            for i in range(0, len(sentences), size)]`,
    },
    {
      note: "Score every strip with the same evaluator that judged the documents. Remember each strip's position for later.",
      code: py`
def select(question, strips, k=5, cutoff=-0.5):
    scored = [(evaluator(question, strip), position, strip)
              for position, strip in enumerate(strips)]`,
    },
    {
      note: "Drop strips that score -0.5 or less, then keep the best five. Both numbers come from the paper.",
      code: py`
    kept = [item for item in scored if item[0] > cutoff]
    best = sorted(kept, reverse=True)[:k]`,
    },
    {
      note: "Put the survivors back in their original order, so the text still reads properly.",
      code: py`
    in_order = sorted(best, key=lambda item: item[1])
    return "\n".join(strip for _, _, strip in in_order)`,
    },
    {
      note: "Run this over the strips of all the documents.",
      code: py`
def refine(question, documents):
    strips = [s for d in documents for s in to_strips(d)]
    return select(question, strips)`,
    },
  ],
  example: {
    code: py`
# Pretend only strips that mention a visa are relevant.
evaluator = lambda q, strip: 0.9 if "visa" in strip else -0.9

page = ("Short stays need no visa. Bring your passport. "
        "It must be valid. The office opens at 9. "
        "It closes at 17. Lunch is at noon.")
print(refine("Do I need a visa?", [page]))`,
    output: "Short stays need no visa. Bring your passport. It must be valid.",
  },
  outside: "evaluator is the same small model as in the Evaluator box.",
};

export const rewrite: Algorithm = {
  name: "Ask a model for keywords",
  parts: [
    {
      note: "The instruction and the example are shortened from the paper's prompt. The full version has four examples, which show the model the format to copy.",
      code: py`
PROMPT = """Extract at most three keywords separated by comma
from the question, as queries for the web search.

question: What is Henry Feilden's occupation?
query: Henry Feilden, occupation

question: {question}
query:"""`,
    },
    {
      note: "Put Sam's question in the gap. The prompt stops at “query:”, so the natural next words are the keywords.",
      code: py`
def rewrite(question):
    prompt = PROMPT.format(question=question)
    return generate(prompt, max_tokens=20).strip()`,
    },
  ],
  outside:
    "generate is the loop shown in the Language model box. The paper used GPT-3.5 Turbo for this step.",
};

export const webSearch: Algorithm = {
  name: "Search, prefer Wikipedia, filter",
  parts: [
    {
      note: "Send the keywords to a search engine. It returns a list of page addresses.",
      code: py`
import re

def web_search(query, question, k=5):
    urls = search_engine(query)`,
    },
    {
      note: "Move Wikipedia pages to the front and keep five pages. False sorts before True, and pages that tie stay in the search engine's order.",
      code: py`
    urls.sort(key=lambda url: "wikipedia.org" not in url)
    paragraphs = []
    for url in urls[:k]:`,
    },
    {
      note: "Download each page and take the text between its paragraph tags. This simple pattern shows the idea. Real pages need a proper HTML parser.",
      code: py`
        html = fetch(url)
        paragraphs += re.findall(r"<p>(.*?)</p>", html, re.S)`,
    },
    {
      note: "Keep only the paragraphs that help with the question, scored the same way as the documents.",
      code: py`
    return select(question, paragraphs)`,
    },
  ],
  example: {
    code: py`
# Pretend web: two pages, and an evaluator that looks for "visa".
pages = {
    "https://blog.example/trip": "<p>Pack light.</p>",
    "https://en.wikipedia.org/wiki/Visa":
        "<p>A visa is a permit.</p><p>See also.</p>",
}
search_engine = lambda query: list(pages)
fetch = lambda url: pages[url]
evaluator = lambda q, text: 0.9 if "visa" in text else -0.9

print(web_search("visa, short stay", "Do I need a visa?"))`,
    output: "A visa is a permit.",
  },
  outside:
    "search_engine and fetch call the internet. select is shown in the Filter documents box.",
};

export const answer: Algorithm = {
  name: "Write one token at a time",
  parts: [
    {
      note: "Each verdict leads to a different text. It holds the filtered documents, the web results, or both.",
      code: py`
def find_knowledge(question, documents):
    verdict = judge(question, documents)
    if verdict == "good":
        return refine(question, documents)
    if verdict == "bad":
        return web_search(rewrite(question), question)
    return do_both(question, documents)`,
    },
    ...generateParts,
    {
      note: "Put the text and the question into one prompt, and let the model write.",
      code: py`
knowledge = find_knowledge(question, documents)
answer = generate(f"{knowledge}\n\nQuestion: {question}")`,
    },
  ],
  outside: generateOutside,
};
