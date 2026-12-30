import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Vector3,
} from "three";

export const MAX_HILLS = 4;

const height = /* glsl */ `
  uniform float time;
  uniform vec3 hills[${MAX_HILLS}];

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float hillAt(vec2 p) {
    float sum = 0.0;
    for (int i = 0; i < ${MAX_HILLS}; i++) {
      vec2 d = (p - hills[i].xy) * vec2(0.34, 0.5);
      sum += hills[i].z * exp(-dot(d, d));
    }
    return sum;
  }
  float landAt(vec2 p) {
    float drift = time * 0.05;
    float n = noise(p * 0.16 + vec2(drift, -drift * 0.6));
    return n * 1.7 + noise(p * 0.37 - drift) * 0.45 - 1.0;
  }
`;

/** A contour map under the words. Hills rise below text that matches. */
export function createGround() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      hills: { value: Array.from({ length: MAX_HILLS }, () => new Vector3(0, 0, 0)) },
    },
    vertexShader: /* glsl */ `
      ${height}
      varying vec2 spot;
      varying float depth;
      void main() {
        spot = position.xz;
        vec3 p = position;
        p.y += landAt(spot) * 0.7 + hillAt(spot);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        depth = -view.z;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      ${height}
      varying vec2 spot;
      varying float depth;
      float contour(float h, float width) {
        float d = abs(fract(h - 0.5) - 0.5) / fwidth(h);
        return 1.0 - smoothstep(width - 0.6, width + 0.9, d);
      }
      void main() {
        float hill = hillAt(spot);
        float h = (landAt(spot) + hill * 1.1) * 7.0;
        float line = contour(h, 0.7) * 0.42 + contour(h / 4.0, 1.1) * 0.75;
        // Where lines crowd together, they fade into a haze instead of flickering.
        line *= 1.0 - smoothstep(0.35, 0.9, fwidth(h));

        float sweep = spot.x * 0.09 + noise(spot * 0.12) * 1.4;
        vec3 cool = vec3(0.35, 0.55, 0.78), warm = vec3(0.80, 0.56, 0.30);
        vec3 rose = vec3(0.66, 0.42, 0.62), lime = vec3(0.73, 0.83, 0.42);
        vec3 colour = mix(rose, warm, smoothstep(-1.4, 0.1, sweep));
        colour = mix(colour, cool, smoothstep(0.3, 1.7, sweep));
        float lit = smoothstep(0.12, 0.9, hill);
        colour = mix(colour, lime, lit);

        float fade = smoothstep(34.0, 11.0, depth) * smoothstep(15.0, 7.0, abs(spot.x));
        gl_FragColor = vec4(colour, line * fade * mix(0.42, 0.95, lit));
      }
    `,
  });
  const mesh = new Mesh(
    new PlaneGeometry(34, 26, 110, 84).rotateX(-Math.PI / 2).translate(0, 0, -5),
    material,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return mesh;
}

/** Dust in the air. It gives the camera moves something to pass. */
export function createDust() {
  const count = 240;
  const position = new Float32Array(count * 3);
  const colour = new Float32Array(count * 3);
  const tints = [
    [0.73, 0.83, 0.42],
    [0.42, 0.6, 0.85],
    [0.85, 0.62, 0.36],
    [0.62, 0.66, 0.68],
    [0.62, 0.66, 0.68],
  ];
  // A fixed sequence, so the dust is the same on every visit.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    position.set(
      [(random() - 0.5) * 34, (random() - 0.35) * 13, -random() * 22 + 4],
      i * 3,
    );
    colour.set(tints[Math.floor(random() * tints.length)], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("color", new BufferAttribute(colour, 3));
  const dust = new Points(
    geometry,
    new PointsMaterial({
      size: 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  dust.renderOrder = -1;
  return dust;
}
