import {
  BoxGeometry,
  CanvasTexture,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Texture,
} from "three";
import type { TextSource } from "@/content/types";

/** Colours are plain sRGB numbers, because the shader writes them unchanged. */
const rgb = (hex: string) =>
  new Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

/** One colour per place the text came from. The labels say the same in words. */
export const sourceColour: Record<TextSource, Vector3> = {
  question: rgb("#ffc247"),
  files: rgb("#86d3b4"),
  web: rgb("#ff8b6b"),
  answer: rgb("#fff3df"),
  system: rgb("#b9c6dc"),
};
const ink = rgb("#1d1418");

/** Colours of the current sky, shared by everything on the stage. */
export const createSky = () => ({
  background: { value: new Vector3() },
  foreground: { value: new Vector3() },
  sun: { value: new Vector3() },
  land: { value: new Vector3() },
});
export type SkyColours = ReturnType<typeof createSky>;

export type Kind = "word" | "bar" | "label";

/** Font size, padding and height of a word block, for size 1. */
export const FONT = 0.36;
export const PAD = 0.15;
export const TALL = 0.62;

const PIXELS = 72;
const geometry = new BoxGeometry(1, 1, 1);

let ruler: CanvasRenderingContext2D | null = null;
export function measure(text: string, font: string) {
  ruler ??= document.createElement("canvas").getContext("2d")!;
  ruler.font = `500 ${PIXELS}px ${font}`;
  return (ruler.measureText(text).width / PIXELS) * FONT;
}

function drawText(text: string, width: number, font: string): Texture {
  const canvas = document.createElement("canvas");
  const scale = PIXELS / FONT;
  canvas.width = Math.max(2, Math.ceil(width * scale));
  canvas.height = Math.ceil(TALL * scale);
  const context = canvas.getContext("2d")!;
  context.font = `500 ${PIXELS}px ${font}`;
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillText(text, canvas.width / 2, canvas.height * 0.5 + PIXELS * 0.34);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** A word on a solid block, a bar of a vector, or a bare label. */
export function createBlock(
  kind: Kind,
  text: string,
  width: number,
  height: number,
  font: string,
  sky: SkyColours,
) {
  const material = new ShaderMaterial({
    transparent: true,
    defines: { [kind.toUpperCase()]: "" },
    uniforms: {
      text: { value: kind === "bar" ? null : drawText(text, width, font) },
      size: { value: new Vector2(width, height) },
      colour: { value: new Vector3() },
      ink: { value: ink },
      background: sky.background,
      foreground: sky.foreground,
      opacity: { value: 0 },
      strike: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 at;
      varying vec3 side;
      varying float depth;
      void main() {
        at = uv;
        side = normal;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        depth = -view.z;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D text;
      uniform vec2 size;
      uniform vec3 colour, ink, background, foreground;
      uniform float opacity, strike;
      varying vec2 at;
      varying vec3 side;
      varying float depth;
      void main() {
        #ifdef LABEL
          if (side.z < 0.5) discard;
          gl_FragColor = vec4(foreground, texture2D(text, at).a * opacity);
        #else
          vec3 shade = side.y > 0.5 ? mix(colour, vec3(1.0), 0.35) : colour * 0.58;
          // A dropped word loses its paint and keeps only an outline.
          shade = mix(shade, mix(background, colour, 0.45), strike);
          if (side.z > 0.5) {
            shade = colour;
            #ifndef BAR
              float letters = texture2D(text, at).a;
              vec2 rim = min(at, 1.0 - at) * size;
              float near = min(rim.x, rim.y);
              float edge = 1.0 - smoothstep(0.016, 0.016 + fwidth(near) * 1.5, near);
              float bar = 1.0 - smoothstep(0.012, 0.012 + fwidth(at.y) * size.y, abs(at.y - 0.47) * size.y);
              vec3 hollow = mix(mix(background, colour, 0.08), foreground, letters * 0.8);
              hollow = mix(hollow, colour, max(edge * 0.8, bar));
              shade = mix(mix(colour, ink, letters), hollow, strike);
            #endif
          }
          gl_FragColor = vec4(shade, opacity);
        #endif
      }
    `,
  });
  const mesh = new Mesh(geometry, material);
  return {
    mesh,
    material,
    dispose() {
      (material.uniforms.text.value as Texture | null)?.dispose();
      material.dispose();
    },
  };
}
