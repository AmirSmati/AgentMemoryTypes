import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Shot } from "@/content/types";
import { createBlock, createSky, sourceColour, TALL } from "./block";
import { createDust, createGround, createSun, MAX_HILLS } from "./ground";
import { planShot, type Box, type Placed } from "./plan";

/** Seconds a block takes to reach its place. */
const FLIGHT = 0.95;
/** Everything, including the drifting background, is still after this long. */
const REST_AFTER = 4.8;
const TUBE_STEPS = 60;
const SUN_DISTANCE = 42;

type Pose = {
  x: number;
  y: number;
  z: number;
  tilt: number;
  scale: number;
  opacity: number;
  strike: number;
};
type Actor = ReturnType<typeof createBlock> & {
  key: string;
  line: string;
  width: number;
  height: number;
  from: Pose;
  to: Pose;
  now: Pose;
  delay: number;
  leaving: boolean;
};
type Prop = {
  mesh: Mesh<TubeGeometry | BoxGeometry, MeshBasicMaterial>;
  opacity: number;
  delay: number;
  /** Tubes are drawn from one end to the other. */
  tube: boolean;
  /** Position in the model's tunnel, for the pulse that runs through it. */
  ring?: number;
};

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const lerp = MathUtils.lerp;

const ember = new Vector3(1, 0.6, 0.34);
const dawnInk = new Vector3(0.17, 0.08, 0.07);

export type FilmStage = ReturnType<typeof createFilm>;

/** Plays shots made of words. It only draws while something is moving. */
export function createFilm(
  host: HTMLElement,
  font: string,
  { onLost }: { onLost: () => void },
) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio, 1.5), 2));
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.display = "block";
  host.append(canvas);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 120);
  const sky = createSky();
  const style = getComputedStyle(host);
  const paint = new Color();
  const mixed = { r: 0, g: 0, b: 0 };
  const ground = createGround(sky);
  const sun = createSun(sky);
  const dust = createDust();
  const props = new Group();
  scene.add(sun, ground, dust, props);

  const actors = new Map<string, Actor>();
  let extras: Prop[] = [];
  let shot: Shot | null = null;
  let size = { width: 1, height: 1, captions: 0 };
  let started = 0;
  let now = 0;
  let last = 0;
  let frame = 0;
  let lastArrival = 0;
  let corners: Vector3[] = [];
  const eye = { turn: 0.35, lift: 0.2, distance: 26, floor: -3 };
  const goal = { turn: 0, lift: 0.07, distance: 16, floor: -3 };
  const pointer = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  const hills = ground.material.uniforms.hills.value as Vector3[];
  const hillGoals = hills.map(() => new Vector3());

  /** Takes the sky from the page's CSS, which also animates it. */
  function readSky() {
    for (const name of ["background", "foreground", "sun", "land"] as const) {
      paint.set(style.getPropertyValue(`--${name}`).trim()).getRGB(mixed, SRGBColorSpace);
      sky[name].value.set(mixed.r, mixed.g, mixed.b);
    }
    renderer.setClearColor(paint.set(style.getPropertyValue("--background").trim()));
    // The sun keeps its place on the screen while the camera moves. Height 0 is
    // the top of the captions and 1 is the top of the stage.
    const floor = (2 * size.captions) / size.height - 1;
    const height = Number(style.getPropertyValue("--sun-height"));
    sun.position
      .set(size.width < 640 ? 0.35 : 0.42, lerp(floor, 1, height), 0.5)
      .unproject(camera)
      .sub(camera.position)
      .setLength(SUN_DISTANCE)
      .add(camera.position);
    sun.quaternion.copy(camera.quaternion);
  }

  function clearExtras() {
    for (const { mesh } of extras) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    props.clear();
    extras = [];
  }

  function addExtra(
    geometry: TubeGeometry | BoxGeometry,
    colour: Vector3,
    opacity: number,
    delay: number,
    ring?: number,
  ) {
    const material = new MeshBasicMaterial({
      color: new Color().setRGB(colour.x, colour.y, colour.z, "srgb"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new Mesh(geometry, material);
    props.add(mesh);
    extras.push({ mesh, opacity, delay, tube: geometry instanceof TubeGeometry, ring });
    return mesh;
  }

  /** A rectangle standing up, made of four thin bars. */
  function addOutline(
    box: Box,
    thick: number,
    colour: Vector3,
    opacity: number,
    delay: number,
    ring?: number,
  ) {
    const [w, h] = [box.right - box.left, box.top - box.bottom];
    const [cx, cy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    for (const [bw, bh, x, y] of [
      [w + thick, thick, cx, box.top],
      [w + thick, thick, cx, box.bottom],
      [thick, h - thick, box.left, cy],
      [thick, h - thick, box.right, cy],
    ]) {
      addExtra(
        new BoxGeometry(bw, bh, thick * 2),
        colour,
        opacity,
        delay,
        ring,
      ).position.set(x, y, box.z);
    }
  }

  function buildExtras(shot: Shot, plan: ReturnType<typeof planShot>) {
    clearExtras();
    const { boxes } = plan;
    const light = shot.sky === "dawn";
    const sourceOf = (id: string) => shot.lines.find((l) => l.id === id)!;
    shot.links?.forEach(([from, to], i) => {
      const [a, b] = [boxes[from], boxes[to]];
      const target = sourceOf(to);
      const start = new Vector3(a.right + 0.12, (a.top + a.bottom) / 2, a.z);
      const end = new Vector3(b.right + 0.12, (b.top + b.bottom) / 2, b.z);
      const out = Math.max(start.x, end.x) + 0.55 + i * 0.22;
      const curve = new CatmullRomCurve3([
        start,
        new Vector3(out, lerp(start.y, end.y, 0.2), start.z),
        new Vector3(out, lerp(start.y, end.y, 0.8), end.z),
        end,
      ]);
      const strength = target.quiet ? 0.3 : 0.5 + 0.5 * (target.near ?? 1);
      addExtra(
        new TubeGeometry(curve, TUBE_STEPS, 0.012 + 0.014 * strength, 6),
        light ? dawnInk : sourceColour[sourceOf(from).source],
        strength,
        0.75 + i * 0.18,
      );
    });
    if (shot.page) {
      const all = {
        left: -plan.width / 2 - 0.4,
        right: plan.width / 2 + 0.4,
        top: plan.height / 2 + 0.38,
        bottom: -plan.height / 2 - 0.38,
        z: -0.25,
      };
      addOutline(all, 0.035, sourceColour.answer, 0.9, 0.7);
    }
    if (shot.gate) {
      for (let i = 0; i < 7; i++) {
        const grow = 0.55 + i * 0.12;
        addOutline(
          {
            left: -plan.width / 2 - grow,
            right: plan.width / 2 + grow,
            top: plan.height / 2 + grow * 0.7,
            bottom: -plan.height / 2 - grow * 0.7,
            z: -0.8 - i * 1.5,
          },
          0.03,
          ember,
          0.85 * 0.6 ** i,
          0.1 + i * 0.06,
          i,
        );
      }
    }
  }

  const homeOf = (p: Placed): Pose => ({
    x: p.x,
    y: p.dropped ? p.y - 0.09 : p.y,
    z: p.dropped ? p.z - 0.1 : p.z,
    tilt: p.dropped ? (p.order % 2 ? -0.09 : 0.07) : 0,
    scale: p.scale,
    opacity: p.dropped ? 0.9 : p.quiet && p.kind !== "label" ? 0.8 : 1,
    strike: p.dropped ? 1 : 0,
  });

  function play(next: Shot, forward: boolean) {
    const still = reduced.matches;
    const plan = planShot(next, stageWidth(), font);
    // Where each line is now, for lines that grow out of another one.
    const centres = new Map<string, { x: number; y: number; z: number; n: number }>();
    for (const a of actors.values()) {
      const c = centres.get(a.line) ?? { x: 0, y: 0, z: 0, n: 0 };
      centres.set(a.line, {
        x: c.x + a.now.x,
        y: c.y + a.now.y,
        z: c.z + a.now.z,
        n: c.n + 1,
      });
    }
    started = now;
    lastArrival = 0;
    const wanted = new Set(plan.placed.map((p) => p.key));
    const lineOf = new Map(next.lines.map((l) => [l.id, l]));
    let streamed = 0;

    for (const p of plan.placed) {
      const line = lineOf.get(p.line)!;
      const to = homeOf(p);
      let actor = actors.get(p.key);
      // A quicker cascade for longer shots, so none of them drags.
      const pace = Math.min(0.045, 1.1 / plan.placed.length);
      let delay = forward ? p.order * pace : 0;
      if (!actor) {
        const block = createBlock(p.kind, p.text, p.width, p.height, font, sky);
        const origin = line.from && centres.get(line.from);
        const from: Pose = origin
          ? {
              x: origin.x / origin.n,
              y: origin.y / origin.n,
              z: origin.z / origin.n,
              tilt: 0.5,
              scale: 0.2,
              opacity: 0,
              strike: 0,
            }
          : line.stream
            ? { x: 0, y: 0, z: -11, tilt: 0, scale: p.scale, opacity: 0, strike: 0 }
            : {
                x: p.x * 1.7,
                y: p.y + 1.4,
                z: -9 - (p.order % 5),
                tilt: 0.3,
                scale: p.scale,
                opacity: 0,
                strike: 0,
              };
        actor = {
          ...block,
          key: p.key,
          line: p.line,
          width: p.width,
          height: p.height,
          from,
          to,
          now: { ...from },
          delay: 0,
          leaving: false,
        };
        actors.set(p.key, actor);
        scene.add(block.mesh);
        // Words come out of the model one at a time.
        if (line.stream && forward)
          delay = 0.8 + (p.kind === "word" ? streamed++ * 0.19 : 0);
      }
      actor.material.uniforms.colour.value.copy(sourceColour[p.source]);
      actor.from = { ...actor.now };
      actor.to = to;
      // Text is read in place first, and struck out after that.
      actor.delay = p.dropped && forward ? delay + 0.35 : delay;
      actor.leaving = false;
      lastArrival = Math.max(lastArrival, actor.delay + FLIGHT);
    }
    for (const actor of actors.values()) {
      if (wanted.has(actor.key) || actor.leaving) continue;
      actor.leaving = true;
      actor.from = { ...actor.now };
      actor.to = {
        ...actor.now,
        y: goal.floor + 0.3,
        z: actor.now.z - 2.5,
        tilt: actor.now.tilt + 0.6,
        scale: actor.now.scale * 0.6,
        opacity: 0,
      };
      actor.delay = 0;
    }

    buildExtras(next, plan);
    hillGoals.forEach((h) => h.setZ(0));
    next.lines
      .filter((l) => l.near !== undefined)
      .slice(0, MAX_HILLS)
      .forEach((l, i, all) => {
        // Hills stand side by side, in the order of the lines above.
        const x =
          all.length > 1
            ? lerp(-0.36, 0.36, i / (all.length - 1)) * Math.min(plan.width, 11)
            : 0;
        hillGoals[i].set(x, -2.5, 0.2 + l.near! * 1.3);
      });

    corners = plan.placed.flatMap((p) => {
      const [w, h] = [(p.width * p.scale) / 2, (p.height * p.scale) / 2];
      return [-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => new Vector3(p.x + w * sx, p.y + h * sy, p.z + 0.15)),
      );
    });
    for (const { mesh, tube } of extras) {
      if (!tube) continue;
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!;
      corners.push(box.min.clone(), box.max.clone());
    }
    goal.turn = size.width < 640 ? (next.turn ?? 0) * 0.4 : (next.turn ?? 0);
    const hilly = next.lines.some((l) => l.near !== undefined);
    goal.floor = -plan.height / 2 - (hilly ? 1.75 : 1.15);
    goal.distance = fit();
    shot = next;
    if (still) finish();
    request();
  }

  const stageWidth = () => (size.width < 640 ? 6.4 : 13);

  function aim(turn: number, lift: number, distance: number) {
    camera.position.set(
      Math.sin(turn) * Math.cos(lift) * distance,
      Math.sin(lift) * distance,
      Math.cos(turn) * Math.cos(lift) * distance,
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    // Shifts the picture up, so the words are centred above the captions.
    camera.projectionMatrix.elements[9] = -size.captions / size.height;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  /** The closest the camera can stand with every word inside the frame. */
  function fit() {
    const shift = size.captions / size.height;
    const point = new Vector3();
    const fits = (distance: number) => {
      aim(goal.turn, goal.lift, distance);
      return corners.every((c) => {
        point.copy(c).project(camera);
        return Math.abs(point.x) < 0.95 && Math.abs(point.y - shift) < (1 - shift) * 0.9;
      });
    };
    let [near, far] = [6, 70];
    for (let i = 0; i < 18; i++) {
      const middle = (near + far) / 2;
      if (fits(middle)) far = middle;
      else near = middle;
    }
    // Room for the camera to lean, and a limit so short lines don't shout.
    return Math.max(far * 1.03, 13);
  }

  function pose(actor: Actor, raw: number) {
    const t = ease(clamp(raw));
    const { from, to, now: at } = actor;
    for (const key of Object.keys(to) as (keyof Pose)[])
      at[key] = lerp(from[key], to[key], t);
    at.opacity = lerp(from.opacity, to.opacity, clamp(raw * 1.6));
    const { mesh, material, width, height } = actor;
    const travel = Math.hypot(to.x - from.x, to.y - from.y);
    // Blocks lift towards the viewer as they cross each other.
    const arc = Math.sin(Math.PI * t) * Math.min(1.1, travel * 0.25);
    mesh.position.set(at.x, at.y, at.z + arc);
    mesh.rotation.set(
      0,
      actor.leaving ? at.tilt * 0.5 : 0,
      at.tilt * (actor.leaving ? 0.6 : 1),
    );
    mesh.scale.set(
      width * at.scale,
      height * at.scale,
      height === TALL ? 0.15 * at.scale : 0.04,
    );
    material.uniforms.opacity.value = at.opacity;
    material.uniforms.strike.value = at.strike;
    mesh.visible = at.opacity > 0.01;
    mesh.renderOrder = Math.round(mesh.position.z * 10) + 20;
    material.depthWrite = at.opacity > 0.9;
  }

  /** Jumps to the end of the shot, for people who prefer no motion. */
  function finish() {
    for (const actor of [...actors.values()]) {
      if (actor.leaving) remove(actor);
      else pose(actor, 1);
    }
    Object.assign(eye, goal);
    hills.forEach((h, i) => h.copy(hillGoals[i]));
    started = now - REST_AFTER;
  }

  function remove(actor: Actor) {
    scene.remove(actor.mesh);
    actor.dispose();
    actors.delete(actor.key);
  }

  function draw(delta: number) {
    const still = reduced.matches;
    if (still) finish();
    const age = now - started;
    for (const actor of [...actors.values()]) {
      const t = (age - actor.delay) / (actor.leaving ? FLIGHT * 0.7 : FLIGHT);
      if (actor.leaving && t >= 1) remove(actor);
      else pose(actor, t);
    }
    for (const { mesh, opacity, delay, tube, ring } of extras) {
      const t = clamp((age - delay) / 0.7);
      // One pulse per word runs forward through the model while it writes.
      const writing = ring !== undefined && age < lastArrival && !still;
      const pulse = writing ? 0.55 + 0.45 * Math.sin(age * 9 + ring * 0.9) : 1;
      mesh.material.opacity = opacity * (tube ? 1 : t) * pulse;
      if (tube) mesh.geometry.setDrawRange(0, Math.floor(ease(t) * TUBE_STEPS) * 36);
    }

    let moving = age < Math.max(REST_AFTER, lastArrival);
    const settle = (value: number, target: number, speed: number) => {
      const next = still ? target : MathUtils.damp(value, target, speed, delta);
      if (Math.abs(next - target) < 0.0008) return target;
      moving = true;
      return next;
    };
    eye.turn = settle(eye.turn, goal.turn, 2.4);
    eye.lift = settle(eye.lift, goal.lift, 2.4);
    eye.distance = settle(eye.distance, goal.distance, 3);
    eye.floor = settle(eye.floor, goal.floor, 3);
    lean.x = settle(lean.x, still ? 0 : pointer.x, 4);
    lean.y = settle(lean.y, still ? 0 : pointer.y, 4);
    hills.forEach((h, i) => {
      h.x = hillGoals[i].x;
      h.y = hillGoals[i].y;
      h.z = settle(h.z, hillGoals[i].z, 2.2);
    });

    // The background slows to a stop, so the last thing moving is never behind the text.
    const drift = still ? 0 : 1 - MathUtils.smoothstep(age, REST_AFTER - 2, REST_AFTER);
    ground.material.uniforms.time.value += delta * drift;
    dust.rotation.y += delta * drift * 0.012;
    ground.position.y = eye.floor;
    // A small step back between shots, like a camera on a rail.
    const back = still ? 0 : Math.sin(Math.PI * clamp(age / 1.3)) * 0.05;
    aim(eye.turn + lean.x * 0.05, eye.lift + lean.y * 0.03, eye.distance * (1 + back));
    readSky();
    renderer.render(scene, camera);
    return moving;
  }

  function tick(time: number) {
    frame = 0;
    const delta = last ? Math.min((time - last) / 1000, 0.25) : 1 / 60;
    last = time;
    now += delta;
    if (draw(delta)) request();
    else last = 0;
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);
  reduced.addEventListener("change", request);

  return {
    /** `captions` is the height the captions cover at the bottom. */
    resize(width: number, height: number, captions: number) {
      const rewrap = shot && size.width < 640 !== width < 640;
      size = { width, height, captions };
      renderer.setSize(width, height);
      sun.material.uniforms.tall.value = renderer.domElement.height;
      camera.aspect = width / height;
      if (shot) {
        if (rewrap) play(shot, false);
        goal.distance = eye.distance = fit();
        draw(0);
        request();
      }
    },
    play,
    /** Pointer position from -1 to 1. The camera leans a little towards it. */
    point(x: number, y: number) {
      if (reduced.matches) return;
      Object.assign(pointer, { x, y });
      request();
    },
    dispose() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      reduced.removeEventListener("change", request);
      clearExtras();
      [...actors.values()].forEach(remove);
      ground.geometry.dispose();
      ground.material.dispose();
      sun.geometry.dispose();
      sun.material.dispose();
      dust.geometry.dispose();
      dust.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
