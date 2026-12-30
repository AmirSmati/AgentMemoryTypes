import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  OctahedronGeometry,
  Path,
  Shape,
  TorusGeometry,
} from "three";
import type { Role } from "@/content/types";

/** One loop of an object's motion, in seconds. */
export const LOOP = 2.2;

export const palette = {
  ink: new Color("#1a1d1e"),
  dark: new Color("#535c59"),
  mid: new Color("#a9b2ae"),
  light: new Color("#e3e7e5"),
  paper: new Color("#ffffff"),
  olive: new Color("#476600"),
  oliveLight: new Color("#b9cb87"),
};

type Paint = { material: MeshLambertMaterial; rest: Color; lit: Color };

export type StageObject = {
  group: Group;
  paints: Paint[];
  outline: LineBasicMaterial;
  /** Poses the object. `t` runs from 0 to 1 over a loop; both ends are at rest. */
  pose: (t: number) => void;
};

/** Rises and falls once between `start` and `start + length`. */
function bump(t: number, start: number, length: number) {
  const p = (t - start) / length;
  return p <= 0 || p >= 1 ? 0 : Math.sin(p * Math.PI) ** 2;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

function kit() {
  const group = new Group();
  const paints: Paint[] = [];
  const outline = new LineBasicMaterial({ color: palette.ink });

  const paint = (rest: Color, lit: Color) => {
    const material = new MeshLambertMaterial({ color: rest });
    paints.push({ material, rest, lit });
    return material;
  };
  const add = (
    geometry: BufferGeometry,
    material: MeshLambertMaterial,
    { parent = group, lines = true }: { parent?: Group; lines?: boolean } = {},
  ) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (lines) mesh.add(new LineSegments(new EdgesGeometry(geometry, 35), outline));
    parent.add(mesh);
    return mesh;
  };
  return { group, paints, outline, paint, add };
}

/** A sheet of text. Its lines write themselves. */
function sheet(): StageObject {
  const { group, paints, outline, paint, add } = kit();
  const paper = paint(palette.paper, palette.paper);
  const ink = paint(palette.ink, palette.olive);
  add(new BoxGeometry(32, 2, 38), paper).position.y = 1;
  const top = new Group();
  top.position.set(0, 13, 0);
  top.rotation.x = 0.5;
  group.add(top);
  add(new BoxGeometry(32, 2, 38), paper, { parent: top });
  const lines = [22, 22, 13].map((length, i) => {
    const bar = new BoxGeometry(length, 1.4, 3.4).translate(length / 2, 0, 0);
    const line = add(bar, ink, { parent: top, lines: false });
    line.position.set(-11, 1.6, -9 + i * 9);
    return line;
  });
  return {
    group,
    paints,
    outline,
    pose: (t) =>
      lines.forEach((line, i) => {
        const written = t === 0 ? 1 : clamp((t - 0.06 - i * 0.2) / 0.2);
        line.scale.x = Math.max(0.001, smooth(written));
      }),
  };
}

/** A stack of layers. A pulse climbs through them. */
function layers(): StageObject {
  const { group, paints, outline, paint, add } = kit();
  outline.color.set(palette.mid);
  const plates = [0, 1, 2, 3].map((i) => {
    const plate = add(new BoxGeometry(34, 4.5, 34), paint(palette.ink, palette.olive));
    plate.position.y = 3 + i * 8.5;
    return plate;
  });
  return {
    group,
    paints,
    outline,
    pose: (t) =>
      plates.forEach((plate, i) => {
        const b = bump(t, 0.05 + i * 0.15, 0.4);
        plate.scale.set(1 + b * 0.2, 1, 1 + b * 0.2);
        plate.position.y = 3 + i * 8.5 + b * 2;
      }),
  };
}

/** Stacked discs. They open to show what is stored, then close. */
function discs(): StageObject {
  const { group, paints, outline, paint, add } = kit();
  outline.color.set(palette.light);
  const grey = paint(palette.dark, palette.olive);
  const stack = [0, 1, 2].map((i) => {
    const disc = add(new CylinderGeometry(18, 18, 8, 40), grey);
    disc.position.y = 4 + i * 10;
    return disc;
  });
  return {
    group,
    paints,
    outline,
    pose: (t) =>
      stack.forEach((disc, i) => {
        disc.position.y = 4 + i * 10 + i * 5 * bump(t, 0.05, 0.85);
      }),
  };
}

/** A lens over a row of tiles. It passes along them and one stands out. */
function lens(): StageObject {
  const { group, paints, outline, paint, add } = kit();
  const tile = paint(palette.mid, palette.mid);
  const match = paint(palette.mid, palette.olive);
  const frame = paint(palette.ink, palette.ink);
  const places = [-20, -10, 0, 10, 20];
  const tiles = places.map((x, i) => {
    const box = new BoxGeometry(8, 5, 22).translate(0, 2.5, 0);
    const mesh = add(box, i === 3 ? match : tile);
    mesh.position.x = x;
    return mesh;
  });
  const glass = new Group();
  add(new TorusGeometry(11, 1.9, 10, 36).rotateX(Math.PI / 2), frame, {
    parent: glass,
    lines: false,
  });
  const handle = new CylinderGeometry(1.9, 2.4, 15, 12).rotateX(Math.PI / 2);
  add(handle, frame, { parent: glass, lines: false }).position.z = 19;
  glass.rotation.y = 0.5;
  group.add(glass);
  return {
    group,
    paints,
    outline,
    pose: (t) => {
      // Out to the left, along the row, and back to the match.
      const x =
        t < 0.25
          ? 10 - 30 * smooth(t / 0.25)
          : t < 0.75
            ? -20 + 40 * smooth((t - 0.25) / 0.5)
            : 20 - 10 * smooth((t - 0.75) / 0.25);
      glass.position.set(x, 21, -1);
      tiles.forEach((mesh, i) => {
        const near = Math.max(0, 1 - Math.abs(places[i] - x) / 10);
        mesh.scale.y = 1 + near * (i === 3 ? 1.6 : 0.6);
      });
    },
  };
}

/** The flowchart diamond, made solid. It turns while it weighs the options. */
function diamond(): StageObject {
  const { group, paints, outline, paint, add } = kit();
  const base = new CylinderGeometry(11, 11, 2, 32);
  add(base, paint(palette.light, palette.light)).position.y = 1;
  const body = add(
    new OctahedronGeometry(18).scale(1, 0.95, 1),
    paint(palette.paper, palette.oliveLight),
  );
  return {
    group,
    paints,
    outline,
    pose: (t) => {
      body.rotation.y = smooth(t) * Math.PI;
      body.position.y = 20 + 3 * bump(t, 0, 1);
    },
  };
}

/** A gear. It turns by whole teeth, so it always stops where it started. */
function gear(): StageObject {
  const { group, paints, outline, paint, add } = kit();
  const teeth = 9;
  const shape = new Shape();
  for (let i = 0; i < teeth; i++) {
    const at = (part: number, r: number) => {
      const angle = ((i + part) / teeth) * Math.PI * 2;
      return [Math.cos(angle) * r, Math.sin(angle) * r] as const;
    };
    if (i === 0) shape.moveTo(...at(0, 15));
    shape.lineTo(...at(0.12, 20));
    shape.lineTo(...at(0.42, 20));
    shape.lineTo(...at(0.54, 15));
    shape.lineTo(...at(1, 15));
  }
  shape.holes.push(new Path().absarc(0, 0, 6, 0, Math.PI * 2, true));
  const solid = new ExtrudeGeometry(shape, {
    depth: 9,
    bevelEnabled: false,
    curveSegments: 20,
  });
  const wheel = add(solid.rotateX(-Math.PI / 2), paint(palette.mid, palette.olive));
  wheel.position.y = 3;
  add(
    new CylinderGeometry(4, 4, 16, 24).translate(0, 8, 0),
    paint(palette.light, palette.light),
  );
  return {
    group,
    paints,
    outline,
    pose: (t) => {
      wheel.rotation.y = -smooth(t) * ((Math.PI * 2) / teeth) * 4;
    },
  };
}

/** One object per role, the same on every page. */
export const buildObject: Record<Role, () => StageObject> = {
  io: sheet,
  model: layers,
  storage: discs,
  retrieval: lens,
  decision: diamond,
  process: gear,
};

/** How far each object is turned on its slab, to show two of its sides. */
export const facing: Record<Role, number> = {
  io: 0.4,
  model: 0.6,
  storage: 0,
  retrieval: 0.2,
  decision: 0.35,
  process: 0,
};
