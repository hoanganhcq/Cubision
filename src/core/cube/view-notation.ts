import {
  parseTurn,
  formatTurn,
  type CubeQuaternion,
  type Face,
} from './smart-cube';
import { gyroAt, type Reconstruction } from './reconstruction';

/**
 * Hand-relative notation for gyro reconstructions.
 *
 * Stored moves use fixed colour notation (white U, green F). The gyro stream
 * (relative to the gyro reset, which is expected to be taken in that standard
 * orientation) tells which body face points up / toward the viewer at each
 * move, so each move can be renamed as the player saw it and whole-cube
 * rotations (x, y, z) can be inserted where the grip changed.
 *
 * Scene axes follow the renderer: +X right (red), +Y up (white), +Z front (green).
 */

type Vec = readonly [number, number, number];
/** Body face → face label as seen by the player. */
export type ViewOrientation = Readonly<Record<Face, Face>>;

const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const NORMAL: Readonly<Record<Face, Vec>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};
const OPPOSITE: Readonly<Record<Face, Face>> = {
  U: 'D',
  D: 'U',
  R: 'L',
  L: 'R',
  F: 'B',
  B: 'F',
};
export const STANDARD_ORIENTATION: ViewOrientation = {
  U: 'U',
  R: 'R',
  F: 'F',
  D: 'D',
  L: 'L',
  B: 'B',
};
/** A newly snapped grip must beat the current one by this much (≈ 17° hysteresis). */
const HYSTERESIS = 0.3;

function rotate(q: CubeQuaternion, v: Vec): Vec {
  // v' = q v q*, expanded (unit quaternion).
  const [vx, vy, vz] = v;
  const tx = 2 * (q.y * vz - q.z * vy);
  const ty = 2 * (q.z * vx - q.x * vz);
  const tz = 2 * (q.x * vy - q.y * vx);
  return [
    vx + q.w * tx + (q.y * tz - q.z * ty),
    vy + q.w * ty + (q.z * tx - q.x * tz),
    vz + q.w * tz + (q.x * ty - q.y * tx),
  ];
}

function faceOf(v: Vec): Face {
  const found = FACES.find((f) => {
    const n = NORMAL[f];
    return n[0] === v[0] && n[1] === v[1] && n[2] === v[2];
  });
  if (!found) throw new RangeError('Not an axis vector');
  return found;
}

function cross(a: Vec, b: Vec): Vec {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/** Orientation from the body faces that point up and toward the viewer. */
function orientationFrom(up: Face, front: Face): ViewOrientation {
  const right = faceOf(cross(NORMAL[up], NORMAL[front]));
  return {
    [up]: 'U',
    [OPPOSITE[up]]: 'D',
    [front]: 'F',
    [OPPOSITE[front]]: 'B',
    [right]: 'R',
    [OPPOSITE[right]]: 'L',
  } as Record<Face, Face>;
}

function bodyFaceAt(o: ViewOrientation, view: Face): Face {
  return FACES.find((f) => o[f] === view)!;
}

/** How well `o` matches gyro `q`: up alignment + front alignment, in [-2, 2]. */
function score(o: ViewOrientation, q: CubeQuaternion): number {
  return (
    rotate(q, NORMAL[bodyFaceAt(o, 'U')])[1] +
    rotate(q, NORMAL[bodyFaceAt(o, 'F')])[2]
  );
}

/** Nearest of the 24 grips; keeps `current` unless another is clearly better. */
export function snapOrientation(
  q: CubeQuaternion,
  current: ViewOrientation | null = null,
): ViewOrientation {
  const rotated = new Map(FACES.map((f) => [f, rotate(q, NORMAL[f])]));
  let up: Face = 'U';
  for (const f of FACES) if (rotated.get(f)![1] > rotated.get(up)![1]) up = f;
  let front: Face | null = null;
  for (const f of FACES) {
    if (f === up || f === OPPOSITE[up]) continue;
    if (front === null || rotated.get(f)![2] > rotated.get(front)![2])
      front = f;
  }
  const best = orientationFrom(up, front!);
  if (current && score(best, q) - score(current, q) < HYSTERESIS)
    return current;
  return best;
}

/** Rename a stored (colour) move to what the player saw with grip `o`. */
export function toViewMove(move: string, o: ViewOrientation): string {
  const turn = parseTurn(move);
  if (!turn) return move;
  return formatTurn(o[turn.face], turn.quarterTurns);
}

/** Inverse of `toViewMove`. */
export function toColorMove(move: string, o: ViewOrientation): string {
  const turn = parseTurn(move);
  if (!turn) return move;
  return formatTurn(bodyFaceAt(o, turn.face), turn.quarterTurns);
}

// Whole-cube rotations act on view labels: x like R (F→U), y like U (F→L), z like F (U→R).
type ViewMap = Readonly<Record<Face, Face>>;
const QUARTER: Readonly<Record<'x' | 'y' | 'z', ViewMap>> = {
  x: { F: 'U', U: 'B', B: 'D', D: 'F', R: 'R', L: 'L' },
  y: { F: 'L', L: 'B', B: 'R', R: 'F', U: 'U', D: 'D' },
  z: { U: 'R', R: 'D', D: 'L', L: 'U', F: 'F', B: 'B' },
};
const compose = (a: ViewMap, b: ViewMap): ViewMap =>
  Object.fromEntries(FACES.map((f) => [f, b[a[f]]])) as Record<Face, Face>;
const keyOf = (m: ViewMap) => FACES.map((f) => m[f]).join('');

const GENERATORS: readonly (readonly [string, ViewMap])[] = (
  ['x', 'y', 'z'] as const
).flatMap((axis) => {
  const q = QUARTER[axis];
  const q2 = compose(q, q);
  return [
    [axis, q],
    [axis + '2', q2],
    [axis + "'", compose(q2, q)],
  ] as const;
});

/** Shortest rotation sequence for each of the 24 view permutations (BFS). */
const ROTATIONS: ReadonlyMap<string, readonly string[]> = (() => {
  const table = new Map<string, readonly string[]>([
    [keyOf(STANDARD_ORIENTATION), []],
  ]);
  let frontier: [ViewMap, readonly string[]][] = [[STANDARD_ORIENTATION, []]];
  while (frontier.length) {
    const next: [ViewMap, readonly string[]][] = [];
    for (const [map, path] of frontier)
      for (const [name, gen] of GENERATORS) {
        const m = compose(map, gen);
        const k = keyOf(m);
        if (!table.has(k)) {
          const p = [...path, name];
          table.set(k, p);
          next.push([m, p]);
        }
      }
    frontier = next;
  }
  return table;
})();

/** Rotation tokens that turn grip `from` into grip `to`. */
export function rotationBetween(
  from: ViewOrientation,
  to: ViewOrientation,
): readonly string[] {
  // Permutation P on view labels with to = P ∘ from.
  const p = Object.fromEntries(
    FACES.map((body) => [from[body], to[body]]),
  ) as Record<Face, Face>;
  return ROTATIONS.get(keyOf(p)) ?? [];
}

/** Apply rotation tokens to a grip (used by tests and as the inverse check). */
export function applyRotations(
  o: ViewOrientation,
  tokens: readonly string[],
): ViewOrientation {
  let map: ViewMap = o;
  for (const token of tokens) {
    const gen = GENERATORS.find(([name]) => name === token)?.[1];
    if (!gen) throw new RangeError('Unknown rotation: ' + token);
    map = compose(map, gen);
  }
  return map;
}

export interface ViewNotation {
  /** Move i renamed as seen by the player. */
  readonly moves: readonly string[];
  /** Whole-cube rotations performed just before move i (index 0 = initial grip). */
  readonly rotationsBefore: readonly (readonly string[])[];
  /** Grip at each move. */
  readonly orientations: readonly ViewOrientation[];
  readonly rotationCount: number;
}

/**
 * Hand-relative notation for a reconstruction with gyro; `null` without gyro,
 * so callers keep the fixed colour notation.
 */
export function viewNotation(r: Reconstruction): ViewNotation | null {
  if (!r.gyro || r.gyro.timesMs.length === 0) return null;
  const moves: string[] = [];
  const rotationsBefore: (readonly string[])[] = [];
  const orientations: ViewOrientation[] = [];
  let grip: ViewOrientation = STANDARD_ORIENTATION;
  let current: ViewOrientation | null = null;
  let rotationCount = 0;
  r.moves.forEach((move, i) => {
    const next = snapOrientation(gyroAt(r, r.moveTimesMs[i]!), current);
    const tokens = rotationBetween(current ?? grip, next);
    rotationsBefore.push(tokens);
    if (current) rotationCount += tokens.length;
    current = next;
    grip = next;
    orientations.push(next);
    moves.push(toViewMove(move, next));
  });
  return { moves, rotationsBefore, orientations, rotationCount };
}
