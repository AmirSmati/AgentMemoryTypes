import type { Film, ShotLine } from "../types";

const question: ShotLine = {
  id: "q",
  source: "question",
  label: "Question",
  text: "Do I need a visa?",
};
const instruction: ShotLine = {
  id: "i",
  source: "system",
  label: "Instruction",
  text: "Answer using only these passages.",
};
const visa: ShotLine = {
  id: "p1",
  source: "files",
  label: "Visa PDF",
  text: "Short stays need no visa.",
};
const office: ShotLine = {
  id: "p2",
  source: "files",
  label: "Visa PDF",
  text: "The visa office opens at 9.",
};
const checkIn: ShotLine = {
  id: "p3",
  source: "files",
  label: "Hotel guide",
  text: "Check-in starts at 15:00.",
};
const answer: ShotLine = {
  id: "a",
  source: "answer",
  label: "Answer",
  text: "No. Your visa PDF says short stays don't need one.",
};

export const naiveRagFilm: Film = {
  input: { sky: "dusk", lines: [{ ...question, label: undefined, size: 2 }] },
  embed: {
    sky: "night",
    lines: [
      { ...question, quiet: true },
      {
        id: "v",
        source: "question",
        label: "Vector",
        vector: true,
        from: "q",
        size: 1.5,
      },
    ],
    turn: -0.28,
  },
  search: {
    sky: "night",
    lines: [
      { id: "v", source: "question", label: "Vector", vector: true, size: 0.8 },
      { ...visa, near: 1, tag: "close" },
      { ...office, near: 0.5, tag: "less close" },
      { ...checkIn, near: 0, tag: "far", quiet: true },
    ],
    links: [
      ["v", "p1"],
      ["v", "p2"],
      ["v", "p3"],
    ],
    turn: 0.31,
  },
  prompt: {
    sky: "lamp",
    lines: [{ ...instruction, quiet: true }, visa, office, question],
    page: true,
    turn: -0.34,
  },
  model: {
    sky: "forge",
    lines: [
      { ...visa, quiet: true, size: 0.75 },
      { ...office, quiet: true, size: 0.75 },
      { ...question, quiet: true, size: 0.75 },
      { ...answer, stream: true },
    ],
    gate: true,
  },
  response: {
    sky: "dawn",
    lines: [
      { ...answer, label: undefined, size: 1.4 },
      { ...visa, quiet: true, size: 0.75 },
    ],
    links: [["p1", "a"]],
    turn: 0.12,
  },
};
