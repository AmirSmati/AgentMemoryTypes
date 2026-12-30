import type { Shot, ShotLine, TextSource } from "@/content/types";
import { measure, PAD, TALL, type Kind } from "./block";

/** Where one block belongs in a shot. */
export type Placed = {
  key: string;
  line: string;
  kind: Kind;
  text: string;
  source: TextSource;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  scale: number;
  quiet: boolean;
  dropped: boolean;
  /** Order in which blocks set off. */
  order: number;
};

export type Box = { left: number; right: number; top: number; bottom: number; z: number };

const GAP = 0.07;
const BARS = 30;
const PITCH = 0.2;
/** Bar heights are decoration, not real embedding values. */
const barHeight = (i: number) =>
  0.22 + 0.78 * Math.abs(Math.sin(i * 12.9 + 1.7) * Math.cos(i * 4.1));

/** Sets a shot like a page of type: labels in a column, words wrapped beside them. */
export function planShot(shot: Shot, stageWidth: number, font: string) {
  const narrow = stageWidth < 10;
  const placed: Placed[] = [];
  const boxes: Record<string, Box> = {};
  const labelScale = 0.72;
  const labelWidth = (text: string) => measure(text, font) * labelScale;
  const column = narrow
    ? 0
    : Math.max(0, ...shot.lines.map((l) => (l.label ? labelWidth(l.label) + 0.45 : 0)));
  const room = stageWidth - column;
  let y = 0;
  let order = 0;

  const label = (
    line: ShotLine,
    part: "label" | "tag",
    x: number,
    at: number,
    z: number,
  ) => {
    const text = line[part]!;
    const width = measure(text, font);
    placed.push({
      key: `${line.id}:${part}`,
      line: line.id,
      kind: "label",
      text,
      source: line.source,
      x: x + (width * labelScale) / 2,
      y: at,
      z,
      width,
      height: TALL,
      scale: labelScale,
      quiet: !!line.quiet,
      dropped: false,
      order,
    });
    return width * labelScale;
  };

  for (const line of shot.lines) {
    const tokens = (line.text ?? "")
      .split(" ")
      .filter(Boolean)
      .map((raw) => ({
        text: raw.replace(/^-(?=.)/, ""),
        dropped: /^-./.test(raw),
      }));
    // A long line is shrunk a little if one word would not fit.
    const longest = Math.max(0, ...tokens.map((t) => measure(t.text, font) + PAD * 2));
    const size = Math.min(line.size ?? 1, longest ? room / longest : 9);
    const z = line.near === undefined ? 0 : (line.near - 0.5) * 2.4;
    const row = TALL * size;
    if (narrow && line.label) {
      label(line, "label", 0, y - 0.2, z);
      y -= 0.48;
    }
    const top = y;
    let x = column;
    let right = x;
    let centre = y - row / 2;

    if (line.vector) {
      const pitch = Math.min(PITCH * size, room / BARS);
      for (let i = 0; i < BARS; i++) {
        const height = barHeight(i) * TALL * 1.5;
        placed.push({
          key: `${line.id}:${i}`,
          line: line.id,
          kind: "bar",
          text: "",
          source: line.source,
          x: x + pitch * (i + 0.5),
          y: centre,
          z,
          width: PITCH * 0.62,
          height,
          scale: pitch / PITCH,
          quiet: !!line.quiet,
          dropped: false,
          order: order++,
        });
      }
      right = x + pitch * BARS;
      y -= row * 1.5;
    } else {
      const widths = tokens.map((t) => (measure(t.text, font) + PAD * 2) * size);
      const total = widths.reduce((a, b) => a + b, 0);
      const gap =
        line.spread && tokens.length > 1
          ? Math.max(GAP, Math.min(1.6, (room - total) / (tokens.length - 1)))
          : GAP * size;
      tokens.forEach((token, i) => {
        if (x > column && x + widths[i] > column + room + 0.01) {
          x = column;
          y -= row + 0.12 * size;
          centre = y - row / 2;
        }
        placed.push({
          key: `${line.id}:${i}:${token.text}`,
          line: line.id,
          kind: "word",
          text: token.text,
          source: line.source,
          x: x + widths[i] / 2,
          y: centre,
          z,
          width: widths[i] / size,
          height: TALL,
          scale: size,
          quiet: !!line.quiet,
          dropped: token.dropped,
          order: order++,
        });
        x += widths[i] + gap;
        right = Math.max(right, x - gap);
      });
      y -= row;
    }
    if (!narrow && line.label) label(line, "label", 0, top - row / 2, z);
    if (line.tag) {
      const width = labelWidth(line.tag);
      const inline = x + 0.2 + width <= column + room;
      if (inline) label(line, "tag", x + 0.2, centre, z);
      else {
        label(line, "tag", column, y - 0.26, z);
        y -= 0.62;
      }
      right = Math.max(right, inline ? x + 0.2 + width : column + width);
    }
    boxes[line.id] = { left: column, right, top, bottom: y, z };
    y -= narrow ? 0.26 : 0.4;
  }

  // Centre the whole block on the origin.
  const left = Math.min(...placed.map((p) => p.x - (p.width * p.scale) / 2));
  const right = Math.max(...placed.map((p) => p.x + (p.width * p.scale) / 2));
  const bottom = Math.min(...Object.values(boxes).map((b) => b.bottom));
  const dx = -(left + right) / 2;
  const dy = -bottom / 2;
  for (const p of placed) {
    p.x += dx;
    p.y += dy;
  }
  for (const b of Object.values(boxes)) {
    b.left += dx;
    b.right += dx;
    b.top += dy;
    b.bottom += dy;
  }
  return { placed, boxes, width: right - left, height: -bottom };
}
