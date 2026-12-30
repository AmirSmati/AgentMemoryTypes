import type { Film, ShotLine } from "../types";

const question: ShotLine = {
  id: "q",
  source: "question",
  label: "Question",
  text: "Do I need a visa?",
};
/** The passages stay unread until a verdict is picked. */
const unread = (n: number, text: string): ShotLine => ({
  id: `d${n}`,
  source: "files",
  text,
});
const first = unread(1, "First passage");
const second = unread(2, "Second passage");
const third = unread(3, "Third passage");

const visa: ShotLine = {
  id: "p1",
  source: "files",
  label: "Visa PDF",
  text: "Short stays need no visa.",
};
const carry: ShotLine = {
  id: "u1",
  source: "files",
  label: "Your files",
  text: "Carry your travel documents with you.",
};
/** What is left of it after filtering. */
const carryKept: ShotLine = { ...carry, text: "Carry your travel documents" };
const keywords: ShotLine = {
  id: "k",
  source: "question",
  label: "Keywords",
  text: "visa requirements short stay",
  from: "q",
};
const web: ShotLine = {
  id: "w1",
  source: "web",
  label: "Web page",
  text: "Visa rules depend on your passport and length of stay.",
};
const advert: ShotLine = {
  id: "w2",
  source: "web",
  label: "Web page",
  text: "-Ten -cheap -flights -this -week.",
};
const crossedQuestion: ShotLine = {
  ...question,
  text: "-Do -I -need -a visa?",
  size: 0.8,
};
const goodAnswer: ShotLine = {
  id: "a",
  source: "answer",
  label: "Answer",
  text: "No. Your visa PDF says short stays don't need one.",
};
const unsureAnswer: ShotLine = {
  id: "a",
  source: "answer",
  label: "Answer",
  text: "It depends on your passport. Carry your travel documents.",
};
const badAnswer: ShotLine = {
  id: "a",
  source: "answer",
  label: "Answer",
  text: "It depends on your passport and length of stay.",
};

const quiet = (line: ShotLine): ShotLine => ({ ...line, quiet: true, size: 0.75 });

export const correctiveRagFilm: Film = {
  input: { sky: "dusk", lines: [{ ...question, label: undefined, size: 2 }] },
  retrieve: {
    sky: "night",
    lines: [
      question,
      { ...first, near: 0.5 },
      { ...second, near: 0.5 },
      { ...third, near: 0.5 },
    ],
    links: [
      ["q", "d1"],
      ["q", "d2"],
      ["q", "d3"],
    ],
    turn: 0.31,
  },
  evaluator: {
    sky: "lamp",
    lines: [
      first,
      second,
      third,
      {
        id: "verdict",
        source: "system",
        text: "Good Unsure Bad",
        size: 1.5,
        spread: true,
      },
    ],
    turn: -0.28,
  },

  "good-refine": {
    sky: "lamp",
    lines: [
      { ...visa, from: "d1", near: 1, tag: "kept" },
      {
        id: "p2",
        source: "files",
        label: "Visa PDF",
        text: "-The -office -opens -at -9.",
        from: "d2",
        tag: "dropped",
      },
    ],
    turn: 0.28,
  },
  "good-model": {
    sky: "forge",
    lines: [quiet(visa), quiet(question), { ...goodAnswer, stream: true }],
    gate: true,
  },
  "good-response": {
    sky: "dawn",
    lines: [{ ...goodAnswer, label: undefined, size: 1.4 }, quiet(visa)],
    links: [["p1", "a"]],
    turn: 0.12,
  },

  "unsure-both": {
    sky: "lamp",
    lines: [
      { ...carry, from: "d1", tag: "filter it" },
      { ...question, tag: "search the web" },
    ],
    turn: -0.31,
  },
  "unsure-parallel": {
    sky: "lamp",
    lines: [
      { ...carry, text: "Carry your travel documents -with -you." },
      crossedQuestion,
      keywords,
    ],
    links: [["q", "k"]],
    turn: 0.28,
  },
  "unsure-web": {
    sky: "abroad",
    lines: [
      { ...keywords, size: 0.8 },
      { ...web, near: 1, tag: "kept" },
      { ...advert, near: 0, tag: "dropped" },
      quiet(carryKept),
    ],
    links: [["k", "w1"]],
    turn: -0.31,
  },
  "unsure-model": {
    sky: "forge",
    lines: [
      quiet(carryKept),
      quiet(web),
      quiet(question),
      { ...unsureAnswer, stream: true },
    ],
    gate: true,
  },
  "unsure-response": {
    sky: "dawn",
    lines: [
      { ...unsureAnswer, label: undefined, size: 1.3 },
      quiet(web),
      quiet(carryKept),
    ],
    links: [
      ["w1", "a"],
      ["u1", "a"],
    ],
    turn: 0.12,
  },

  "bad-rewrite": {
    sky: "lamp",
    lines: [
      {
        id: "h1",
        source: "files",
        label: "Hotel guide",
        text: "-Check-in -starts -at -15:00.",
        from: "d1",
        size: 0.8,
        tag: "thrown away",
      },
      crossedQuestion,
      keywords,
    ],
    links: [["q", "k"]],
    turn: 0.28,
  },
  "bad-web": {
    sky: "abroad",
    lines: [
      { ...keywords, size: 0.8 },
      { ...web, near: 1, tag: "kept" },
      { ...advert, near: 0, tag: "dropped" },
    ],
    links: [["k", "w1"]],
    turn: -0.31,
  },
  "bad-model": {
    sky: "forge",
    lines: [quiet(web), quiet(question), { ...badAnswer, stream: true }],
    gate: true,
  },
  "bad-response": {
    sky: "dawn",
    lines: [{ ...badAnswer, label: undefined, size: 1.4 }, quiet(web)],
    links: [["w1", "a"]],
    turn: 0.12,
  },
};
