import type { Algorithm } from "../types";

const py = (text: TemplateStringsArray) => String.raw(text).replace(/^\n|\n$/g, "");

/** Algorithms used on more than one page. */

export const loadFiles: Algorithm = {
  name: "Pull the text out of each file",
  parts: [
    {
      note: "A PDF stores pages, not one piece of text. Read each page and join them.",
      code: py`
from pathlib import Path
from pypdf import PdfReader

def load(path):
    if path.suffix == ".pdf":
        pages = PdfReader(path).pages
        return "\n".join(p.extract_text() for p in pages)`,
    },
    {
      note: "Other files here are plain text already, so they are read as they are.",
      code: py`
    return path.read_text(encoding="utf-8")`,
    },
    {
      note: "Do this for every file in the folder.",
      code: py`
documents = [load(p) for p in Path("travel").iterdir()]`,
    },
  ],
  outside:
    "pypdf is a Python library. It can't read scanned pages, which are pictures of text.",
};

export const splitText: Algorithm = {
  name: "Fixed-size chunks with overlap",
  parts: [
    {
      note: "Cut the text into words. Each chunk will hold up to 200 of them. The sizes are example values, and people tune them.",
      code: py`
def split(text, size=200, overlap=40):
    words = text.split()
    chunks = []`,
    },
    {
      note: "Move forward by less than a full chunk each time. Neighbouring chunks then share 40 words, so text near a cut appears in both.",
      code: py`
    step = size - overlap
    last = max(1, len(words) - overlap)
    for start in range(0, last, step):`,
    },
    {
      note: "Take the words from this position and join them back into text.",
      code: py`
        chunks.append(" ".join(words[start:start + size]))
    return chunks`,
    },
  ],
  example: {
    code: py`
text = "Short stays need no visa. Longer stays need one before travel."
for chunk in split(text, size=6, overlap=2):
    print(chunk)`,
    output: `Short stays need no visa. Longer
visa. Longer stays need one before
one before travel.`,
  },
};

const embedParts: Algorithm["parts"] = [
  {
    note: "Cut the text into tokens, which are words or pieces of words. The encoder, a neural network, gives each token a vector (a list of numbers) that depends on the words around it.",
    code: py`
import math

def embed(text):
    tokens = tokenizer(text)
    vectors = encoder(tokens)`,
  },
  {
    note: "Average the token vectors, position by position. This leaves one vector for the whole text. Many embedding models do this, and some use a special token's vector instead.",
    code: py`
    count = len(vectors)
    mean = [sum(column) / count for column in zip(*vectors)]`,
  },
  {
    note: "Scale the vector to length 1, so long and short texts can be compared fairly.",
    code: py`
    length = math.sqrt(sum(x * x for x in mean))
    return [x / length for x in mean]`,
  },
];

const embedOutside =
  "The tokenizer and the encoder come with the embedding model. Real vectors have hundreds of numbers or more.";

export const embedText: Algorithm = {
  name: "Encode, average, scale",
  parts: embedParts,
  example: {
    code: py`
# Pretend the encoder returned these two token vectors.
encoder = lambda tokens: [[1.0, 2.0], [5.0, 6.0]]
print(embed("short stay"))`,
    output: "[0.6, 0.8]",
  },
  outside: embedOutside,
};

export const embedQuestion: Algorithm = {
  name: "Encode, average, scale",
  parts: [
    ...embedParts,
    {
      note: "Run it on the question. It must be the same model that embedded the chunks, because vectors from different models can't be compared.",
      code: py`
question_vector = embed(question)`,
    },
  ],
  outside: embedOutside,
};

export const buildIndex: Algorithm = {
  name: "A flat vector index",
  parts: [
    {
      note: "The simplest index is two lists kept in the same order: the vectors, and the chunks they came from.",
      code: py`
class Index:
    def __init__(self):
        self.vectors = []
        self.chunks = []`,
    },
    {
      note: "Adding puts one item at the end of each list. Vector number 5 always belongs to chunk number 5.",
      code: py`
    def add(self, vector, chunk):
        self.vectors.append(vector)
        self.chunks.append(chunk)`,
    },
    {
      note: "Fill it once, before any question arrives.",
      code: py`
index = Index()
for document in documents:
    for chunk in split(document):
        index.add(embed(chunk), chunk)`,
    },
  ],
  outside:
    "Large collections use an approximate index, such as HNSW. It checks only some of the vectors, so it is much faster but can miss a match.",
};

export const similarityParts: Algorithm["parts"] = [
  {
    note: "Cosine similarity measures how closely two vectors point the same way. 1 means the same direction, and 0 means unrelated.",
    code: py`
import math

def similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    length_a = math.sqrt(sum(x * x for x in a))
    length_b = math.sqrt(sum(x * x for x in b))
    return dot / (length_a * length_b)`,
  },
  {
    note: "Compare the question with every chunk in the index and keep each score.",
    code: py`
def search(query, index, k=3):
    scored = []
    for vector, chunk in zip(index.vectors, index.chunks):
        scored.append((similarity(query, vector), chunk))`,
  },
  {
    note: "Put the best scores first and return the top k. There is no minimum score, so this returns something even when nothing fits.",
    code: py`
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return scored[:k]`,
  },
];

export const searchExample: Algorithm["example"] = {
  code: py`
index.add([0.8, 0.2, 0.1], "Short stays need no visa.")
index.add([0.1, 0.9, 0.3], "Check-in starts at 15:00.")
index.add([0.5, 0.2, 0.9], "The visa office opens at 9.")

for score, chunk in search([0.9, 0.1, 0.2], index, k=2):
    print(round(score, 2), chunk)`,
  output: `0.99 Short stays need no visa.
0.67 The visa office opens at 9.`,
};

export const searchIndex: Algorithm = {
  name: "Top-k search by cosine similarity",
  parts: similarityParts,
  example: searchExample,
};

export const generateParts: Algorithm["parts"] = [
  {
    note: "Turn the prompt into tokens. The model works on these, not on letters.",
    code: py`
def generate(prompt, max_tokens=200):
    tokens = tokenize(prompt)
    start = len(tokens)`,
  },
  {
    note: "The model reads everything so far and gives every token it knows a score for coming next. The highest score wins here. Real systems often pick at random among the likely ones, which makes answers vary.",
    code: py`
    for _ in range(max_tokens):
        scores = llm(tokens)
        token = max(range(len(scores)), key=lambda i: scores[i])`,
  },
  {
    note: "Stop if the model chose its end marker. Otherwise add the token and go round again, so each new token depends on all the earlier ones.",
    code: py`
        if token == END:
            break
        tokens.append(token)`,
  },
  {
    note: "Turn the new tokens back into text, leaving out the prompt.",
    code: py`
    return detokenize(tokens[start:])`,
  },
];

export const generateOutside =
  "llm, tokenize, detokenize and END come with the language model. If you use a hosted model, this whole loop runs on its server.";

export const generateAnswer: Algorithm = {
  name: "Write one token at a time",
  parts: [
    ...generateParts,
    {
      note: "Run it on the prompt built in the previous step.",
      code: py`
answer = generate(prompt)`,
    },
  ],
  outside: generateOutside,
};

export const readQuestion: Algorithm = {
  name: "Read the question",
  parts: [
    {
      note: "There is no real algorithm here. The text is taken as typed, without corrections or rewording.",
      code: py`
question = input("Ask about your trip: ")`,
    },
  ],
};

export const showAnswer: Algorithm = {
  name: "Show the answer",
  parts: [
    {
      note: "There is no real algorithm here either. The answer is passed on as the model wrote it, and nothing checks it at this point.",
      code: py`
print(answer)`,
    },
  ],
};

export const buildPrompt: Algorithm = {
  name: "Fill in a prompt template",
  parts: [
    {
      note: "Number the passages, so the model and the reader can tell them apart.",
      code: py`
def build_prompt(question, passages):
    numbered = [f"[{i}] {p}" for i, p in enumerate(passages, 1)]`,
    },
    {
      note: "Put the instruction first, then the passages, then the question. The instruction asks the model to stay with the passages. It is a request, and the model can still ignore it.",
      code: py`
    return "\n".join([
        "Answer using only these passages.",
        "If they don't contain the answer, say so.",
        "",
        *numbered,
        "",
        f"Question: {question}",
    ])`,
    },
    {
      note: "Use the passages that the search returned.",
      code: py`
results = search(question_vector, index)
passages = [chunk for score, chunk in results]
prompt = build_prompt(question, passages)`,
    },
  ],
  example: {
    code: py`
print(build_prompt("Do I need a visa?", ["Short stays need no visa."]))`,
    output: `Answer using only these passages.
If they don't contain the answer, say so.

[1] Short stays need no visa.

Question: Do I need a visa?`,
  },
};
