import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  LineSegments,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  WebGLRenderer,
} from "three";
import type { ArchNode, Architecture } from "@/content/types";
import { edgeLine, type GraphLayout } from "@/lib/layout";
import { edgeId, type getStatus, type NodeStatus } from "@/lib/walk";
import { buildObject, facing, LOOP, palette, type StageObject } from "./objects";

/** Height of the slab each object stands on. */
const SLAB = 14;
/** The resting camera. From here the slabs match the layout pixel for pixel. */
const REST = { turn: 0, lift: MathUtils.degToRad(50) };
const LIMIT = {
  turn: MathUtils.degToRad(28),
  low: MathUtils.degToRad(32),
  high: MathUtils.degToRad(82),
};
/** How long the packet travels. The CSS arrow drawing uses the same time. */
const TRAVEL = 0.52;
/** Objects move for two loops, under five seconds, then rest. */
const ACTIVE = LOOP * 2;

type Status = ReturnType<typeof getStatus>;
type Item = {
  node: ArchNode;
  status: NodeStatus;
  object: StageObject;
  slab: MeshLambertMaterial;
  startedAt: number | null;
  raised: number;
};
type Packet = { mesh: Mesh; points: { x: number; z: number }[]; length: number };

export type Stage = ReturnType<typeof createStage>;

/**
 * Draws the slabs and objects. Text, arrows and buttons are HTML in two flat
 * layers, kept in place by the matrices passed to `onView`.
 */
export function createStage(
  host: HTMLElement,
  arch: Architecture,
  {
    onView,
    onLost,
  }: {
    onView: (labels: string, floor: string, turned: boolean) => void;
    onLost: () => void;
  },
) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  // Always two pixels per CSS pixel: the thin outlines look jagged at one.
  renderer.setPixelRatio(2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.display = "block";
  host.append(canvas);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 8000);
  scene.add(new AmbientLight(0xffffff, 1.9));
  const sun = new DirectionalLight(0xffffff, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const floor = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new ShadowMaterial({ opacity: 0.13 }),
  );
  floor.receiveShadow = true;
  scene.add(floor);

  const packetGeometry = new BoxGeometry(9, 9, 9);
  const packetMaterial = new MeshLambertMaterial({ color: palette.olive });

  const world = new Group();
  scene.add(world);
  let items: Item[] = [];
  let packets: Packet[] = [];
  let packetsStart = 0;
  let layout: GraphLayout | null = null;
  let status: Status | null = null;
  let hovered: string | null = null;
  let size = { width: 1, height: 1 };
  // The first view starts low and to the side, then settles once.
  const view = reduced.matches ? { ...REST } : { turn: -0.34, lift: 0.62 };
  const goal = { ...REST };
  let frame = 0;
  let last = 0;
  let now = 0;

  const place = (x: number, y: number) => ({
    x: x - layout!.width / 2,
    z: (y - layout!.height / 2) / Math.sin(REST.lift),
  });

  function clearWorld() {
    world.traverse((child) => {
      if (child instanceof Mesh || child instanceof LineSegments) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
    world.clear();
    packets.forEach((p) => scene.remove(p.mesh));
    packets = [];
    items = [];
  }

  function build() {
    clearWorld();
    if (!layout) return;
    for (const node of arch.nodes) {
      const box = layout.nodes[node.id];
      const depth = box.height / Math.sin(REST.lift);
      const centre = place(box.x + box.width / 2, box.y + box.height / 2);
      const slab = new MeshLambertMaterial({ color: palette.paper });
      const base = new Mesh(new BoxGeometry(box.width, SLAB, depth), slab);
      base.position.set(centre.x, SLAB / 2, centre.z);
      base.castShadow = true;
      base.receiveShadow = true;
      const object = buildObject[node.role]();
      const spot = place(0, box.y + (layout.compact ? 31 : 38));
      object.group.position.set(centre.x, SLAB, spot.z);
      object.group.rotation.y = facing[node.role];
      object.group.scale.setScalar(layout.compact ? 1 : 1.3);
      object.pose(0);
      world.add(base, object.group);
      items.push({ node, status: "ahead", object, slab, startedAt: null, raised: 0 });
    }
    const w = layout.width;
    const d = layout.height / Math.sin(REST.lift);
    floor.scale.set(w * 1.5, 1, d * 1.5);
    const reach = Math.hypot(w, d) / 2 + 60;
    sun.position.set(-reach * 0.5, reach * 1.3, reach * 0.12);
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: reach * 3,
    });
    sun.shadow.camera.updateProjectionMatrix();
  }

  /** Colours for a status. Parts still ahead are pale, like the flat view. */
  function paint(item: Item) {
    const { status, object, slab } = item;
    const pale = (c: Color) =>
      status === "ahead" ? c.clone().lerp(palette.light, 0.62) : c;
    for (const p of object.paints)
      p.material.color.copy(status === "current" ? p.lit : pale(p.rest));
    object.outline.opacity = status === "ahead" ? 0.35 : 1;
    object.outline.transparent = status === "ahead";
    slab.color.copy(palette.paper);
  }

  function sendPackets(edges: Status["edges"]) {
    packets.forEach((p) => scene.remove(p.mesh));
    packets = [];
    for (const e of arch.edges) {
      if (edges[edgeId(e.from, e.to)] !== "current") continue;
      const points = edgeLine(layout!, e).points.map((p) => place(p.x, p.y));
      let length = 0;
      points.forEach((p, i) => {
        if (i) length += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
      });
      const mesh = new Mesh(packetGeometry, packetMaterial);
      mesh.castShadow = true;
      mesh.visible = false;
      scene.add(mesh);
      packets.push({ mesh, points, length });
    }
    packetsStart = now;
  }

  function movePackets() {
    const t = (now - packetsStart) / TRAVEL;
    if (t >= 1) {
      packets.forEach((p) => scene.remove(p.mesh));
      packets = [];
      return;
    }
    const eased = 1 - (1 - t) ** 3;
    for (const { mesh, points, length } of packets) {
      let left = eased * length;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const part = Math.hypot(b.x - a.x, b.z - a.z);
        if (left <= part || i === points.length - 1) {
          const k = part ? Math.min(1, left / part) : 1;
          mesh.position.set(
            a.x + (b.x - a.x) * k,
            6 + 10 * Math.sin(Math.PI * eased),
            a.z + (b.z - a.z) * k,
          );
          break;
        }
        left -= part;
      }
      mesh.visible = true;
    }
  }

  function aim() {
    if (!layout) return;
    const { turn, lift } = view;
    const [ct, st, cl, sl] = [
      Math.cos(turn),
      Math.sin(turn),
      Math.cos(lift),
      Math.sin(lift),
    ];
    camera.position.set(cl * st * 3000, SLAB + sl * 3000, cl * ct * 3000);
    camera.lookAt(0, SLAB, 0);

    const w = layout.width;
    const d = layout.height / Math.sin(REST.lift);
    const spanX = w * ct + d * Math.abs(st);
    const spanY = (w * Math.abs(st) + d * ct) * sl;
    const zoom = Math.min(layout.zoom, size.width / spanX, size.height / spanY);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();

    // The same view as a flat matrix, for the HTML layers.
    const k = 1 / Math.sin(REST.lift);
    const m = [ct, sl * st, -st * k, sl * ct * k].map((n) => (n * zoom).toFixed(5));
    const matrix = (y: number) => `matrix(${m.join(",")},0,${(y * zoom).toFixed(2)})`;
    onView(
      matrix(0),
      matrix(SLAB * cl),
      Math.abs(goal.turn - REST.turn) + Math.abs(goal.lift - REST.lift) > 0.01,
    );
  }

  /** Draws one frame. Returns whether anything is still moving. */
  function draw(delta: number) {
    let moving = false;
    const still = reduced.matches;
    for (const key of ["turn", "lift"] as const) {
      view[key] = still ? goal[key] : MathUtils.damp(view[key], goal[key], 6, delta);
      if (Math.abs(view[key] - goal[key]) < 0.0005) view[key] = goal[key];
      else moving = true;
    }
    aim();
    if (packets.length > 0) {
      movePackets();
      moving = true;
    }
    for (const item of items) {
      const target = item.node.id === hovered && !still ? 5 : 0;
      item.raised = still ? 0 : MathUtils.damp(item.raised, target, 14, delta);
      if (Math.abs(item.raised - target) < 0.05) item.raised = target;
      else moving = true;
      item.object.group.position.y = SLAB + item.raised;
      if (item.startedAt === null) continue;
      const age = now - item.startedAt;
      if (still || age >= ACTIVE) {
        item.startedAt = null;
        item.object.pose(0);
      } else {
        item.object.pose(age <= 0 ? 0 : (age % LOOP) / LOOP);
        moving = true;
      }
    }
    renderer.render(scene, camera);
    return moving;
  }

  function tick(time: number) {
    frame = 0;
    const delta = last ? Math.min((time - last) / 1000, 0.5) : 1 / 60;
    now += delta;
    last = time;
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
    setLayout(next: GraphLayout) {
      layout = next;
      size = {
        width: next.width * next.zoom,
        height: next.height * next.zoom,
      };
      renderer.setSize(size.width, size.height);
      camera.left = -size.width / 2;
      camera.right = size.width / 2;
      camera.top = size.height / 2;
      camera.bottom = -size.height / 2;
      build();
      if (status) {
        for (const item of items) {
          item.status = status.nodes[item.node.id];
          paint(item);
        }
      }
      // Drawn now, not next frame, because resizing clears the canvas.
      draw(0);
      request();
    },
    /** `forward` sends packets first, and the objects start when they arrive. */
    setStatus(next: Status, forward: boolean) {
      status = next;
      const travel = forward && !reduced.matches;
      if (travel) sendPackets(next.edges);
      else {
        packets.forEach((p) => scene.remove(p.mesh));
        packets = [];
      }
      for (const item of items) {
        item.status = next.nodes[item.node.id];
        paint(item);
        item.object.pose(0);
        item.startedAt =
          item.status === "current" ? now + (travel ? TRAVEL * 0.7 : 0) : null;
      }
      request();
    },
    /** Replays one object's motion, when its box is picked. */
    play(id: string) {
      const item = items.find((i) => i.node.id === id);
      if (item) item.startedAt = now;
      request();
    },
    setHovered(id: string | null) {
      hovered = id;
      request();
    },
    turnBy(turn: number, lift: number) {
      goal.turn = MathUtils.clamp(goal.turn + turn, -LIMIT.turn, LIMIT.turn);
      goal.lift = MathUtils.clamp(goal.lift + lift, LIMIT.low, LIMIT.high);
      request();
    },
    resetView() {
      Object.assign(goal, REST);
      request();
    },
    dispose() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      reduced.removeEventListener("change", request);
      clearWorld();
      packetGeometry.dispose();
      packetMaterial.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      sun.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
