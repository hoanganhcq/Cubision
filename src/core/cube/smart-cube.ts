export const SOLVED_FACELETS =
  'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export interface CubeQuaternion {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

export const IDENTITY_QUATERNION: CubeQuaternion = Object.freeze({
  x: 0,
  y: 0,
  z: 0,
  w: 1,
});

export function normalizeQuaternion(q: CubeQuaternion): CubeQuaternion {
  const len = Math.hypot(q.x, q.y, q.z, q.w);
  if (!Number.isFinite(len) || len < 1e-9) return IDENTITY_QUATERNION;
  return {
    x: q.x / len,
    y: q.y / len,
    z: q.z / len,
    w: q.w / len,
  };
}

export function conjugateQuaternion(q: CubeQuaternion): CubeQuaternion {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

export function multiplyQuaternions(
  a: CubeQuaternion,
  b: CubeQuaternion,
): CubeQuaternion {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/**
 * Convert GAN hardware quaternion (+X Red, +Y Blue, +Z White)
 * into Three.js / cubing.js scene space (+X Red/Right, +Y White/Up, +Z Green/Front).
 */
export function ganGyroToSceneQuaternion(raw: CubeQuaternion): CubeQuaternion {
  return normalizeQuaternion({
    x: raw.x,
    y: raw.z,
    z: -raw.y,
    w: raw.w,
  });
}

export function relativeGyroQuaternion(
  homeScene: CubeQuaternion,
  currentScene: CubeQuaternion,
): CubeQuaternion {
  return normalizeQuaternion(
    multiplyQuaternions(conjugateQuaternion(homeScene), currentScene),
  );
}

export function slerpQuaternion(
  from: CubeQuaternion,
  to: CubeQuaternion,
  alpha: number,
): CubeQuaternion {
  const t = Math.min(1, Math.max(0, alpha));
  let bx = to.x,
    by = to.y,
    bz = to.z,
    bw = to.w;
  let cosHalfTheta = from.x * bx + from.y * by + from.z * bz + from.w * bw;
  if (cosHalfTheta < 0) {
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
    cosHalfTheta = -cosHalfTheta;
  }
  if (cosHalfTheta >= 0.9995) {
    return normalizeQuaternion({
      x: from.x + (bx - from.x) * t,
      y: from.y + (by - from.y) * t,
      z: from.z + (bz - from.z) * t,
      w: from.w + (bw - from.w) * t,
    });
  }
  const halfTheta = Math.acos(Math.min(1, cosHalfTheta));
  const sinHalfTheta = Math.sqrt(1 - cosHalfTheta * cosHalfTheta);
  if (sinHalfTheta < 1e-6) return normalizeQuaternion(to);
  const ratioA = Math.sin((1 - t) * halfTheta) / sinHalfTheta;
  const ratioB = Math.sin(t * halfTheta) / sinHalfTheta;
  return normalizeQuaternion({
    x: from.x * ratioA + bx * ratioB,
    y: from.y * ratioA + by * ratioB,
    z: from.z * ratioA + bz * ratioB,
    w: from.w * ratioA + bw * ratioB,
  });
}

export function quaternionDelta(a: CubeQuaternion, b: CubeQuaternion): number {
  const dot = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
  return 1 - Math.min(1, dot);
}

export interface CubeTurn {
  readonly face: Face;
  readonly quarterTurns: 1 | 2 | 3;
  readonly notation: string;
}

export type CubingOrbitState = {
  EDGES: {
    pieces: number[];
    orientation: number[];
  };
  CORNERS: {
    pieces: number[];
    orientation: number[];
  };
  CENTERS: {
    pieces: number[];
    orientation: number[];
    orientationMod: number[];
  };
};

export type CubingTransformationState = {
  EDGES: {
    permutation: number[];
    orientationDelta: number[];
  };
  CORNERS: {
    permutation: number[];
    orientationDelta: number[];
  };
  CENTERS: {
    permutation: number[];
    orientationDelta: number[];
  };
};

const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE_AXIS: Record<Face, 'UD' | 'RL' | 'FB'> = {
  U: 'UD',
  D: 'UD',
  R: 'RL',
  L: 'RL',
  F: 'FB',
  B: 'FB',
};
const FACE_OFFSET: Record<Face, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

const SIDE_CYCLES: Record<
  Face,
  readonly (readonly [number, number, number, number])[]
> = {
  U: [
    [47, 11, 20, 38],
    [46, 10, 19, 37],
    [45, 9, 18, 36],
  ],
  R: [
    [8, 45, 35, 26],
    [5, 48, 32, 23],
    [2, 51, 29, 20],
  ],
  F: [
    [6, 9, 29, 44],
    [7, 12, 28, 41],
    [8, 15, 27, 38],
  ],
  D: [
    [24, 15, 51, 42],
    [25, 16, 52, 43],
    [26, 17, 53, 44],
  ],
  L: [
    [0, 18, 27, 53],
    [3, 21, 30, 50],
    [6, 24, 33, 47],
  ],
  B: [
    [2, 36, 33, 17],
    [1, 39, 34, 14],
    [0, 42, 35, 11],
  ],
};

function buildCwCycles(
  face: Face,
): readonly (readonly [number, number, number, number])[] {
  const o = FACE_OFFSET[face];
  return [
    [o, o + 2, o + 8, o + 6],
    [o + 1, o + 5, o + 7, o + 3],
    ...SIDE_CYCLES[face],
  ];
}

const CW_CYCLES: Record<
  Face,
  readonly (readonly [number, number, number, number])[]
> = {
  U: buildCwCycles('U'),
  R: buildCwCycles('R'),
  F: buildCwCycles('F'),
  D: buildCwCycles('D'),
  L: buildCwCycles('L'),
  B: buildCwCycles('B'),
};

const CUBING_CORNERS = [
  [8, 9, 20], // 0: URF
  [2, 45, 11], // 1: UBR
  [0, 36, 47], // 2: ULB
  [6, 18, 38], // 3: UFL
  [29, 26, 15], // 4: DFR
  [27, 44, 24], // 5: DLF
  [33, 53, 42], // 6: DBL
  [35, 17, 51], // 7: DRB
] as const;

const CUBING_EDGES = [
  [7, 19], // 0: UF
  [5, 10], // 1: UR
  [1, 46], // 2: UB
  [3, 37], // 3: UL
  [28, 25], // 4: DF
  [32, 16], // 5: DR
  [34, 52], // 6: DB
  [30, 43], // 7: DL
  [23, 12], // 8: FR
  [21, 41], // 9: FL
  [48, 14], // 10: BR
  [50, 39], // 11: BL
] as const;

const CORNER_NAMES = CUBING_CORNERS.map(
  ([a, b, c]) =>
    `${SOLVED_FACELETS[a]}${SOLVED_FACELETS[b]}${SOLVED_FACELETS[c]}`,
);
const EDGE_NAMES = CUBING_EDGES.map(
  ([a, b]) => `${SOLVED_FACELETS[a]}${SOLVED_FACELETS[b]}`,
);

export function isFace(value: string): value is Face {
  return (FACES as readonly string[]).includes(value);
}

export function formatTurn(face: Face, quarterTurns: 1 | 2 | 3): string {
  return quarterTurns === 1
    ? face
    : quarterTurns === 2
      ? `${face}2`
      : `${face}'`;
}

export function parseTurn(token: string): CubeTurn | null {
  const trimmed = token.trim();
  const match = /^([URFDLB])(['2])?$/.exec(trimmed);
  if (!match) return null;
  const face = match[1] as Face;
  const suffix = match[2];
  const quarterTurns: 1 | 2 | 3 = suffix === '2' ? 2 : suffix === "'" ? 3 : 1;
  return { face, quarterTurns, notation: formatTurn(face, quarterTurns) };
}

export function parseAlgTurns(alg: string): CubeTurn[] {
  const trimmed = alg.trim();
  if (!trimmed) return [];
  const tokens = trimmed.split(/\s+/);
  const turns: CubeTurn[] = [];
  for (const token of tokens) {
    const parsed = parseTurn(token);
    if (!parsed) throw new RangeError(`Unsupported 3x3 move token: ${token}`);
    turns.push(parsed);
  }
  return turns;
}

export function invertTurn(turn: CubeTurn): CubeTurn {
  const inv: 1 | 2 | 3 =
    turn.quarterTurns === 1 ? 3 : turn.quarterTurns === 3 ? 1 : 2;
  return {
    face: turn.face,
    quarterTurns: inv,
    notation: formatTurn(turn.face, inv),
  };
}

function rotateCw(chars: string[], face: Face): void {
  for (const [a, b, c, d] of CW_CYCLES[face]) {
    const last = chars[d]!;
    chars[d] = chars[c]!;
    chars[c] = chars[b]!;
    chars[b] = chars[a]!;
    chars[a] = last;
  }
}

export function applyTurn(facelets: string, turn: CubeTurn): string {
  if (facelets.length !== 54) {
    throw new RangeError('Facelets string must have 54 characters.');
  }
  const chars = Array.from(facelets);
  for (let i = 0; i < turn.quarterTurns; i++) {
    rotateCw(chars, turn.face);
  }
  return chars.join('');
}

export function applyFaceMove(facelets: string, move: string): string {
  const turn = parseTurn(move);
  if (!turn) throw new RangeError(`Invalid 3x3 face move: ${move}`);
  return applyTurn(facelets, turn);
}

export function applyAlgToFacelets(facelets: string, alg: string): string {
  let next = facelets;
  for (const turn of parseAlgTurns(alg)) {
    next = applyTurn(next, turn);
  }
  return next;
}

export function isSolvedFacelets(facelets: string): boolean {
  return facelets === SOLVED_FACELETS;
}

export function isValidFacelets(facelets: string): boolean {
  return faceletsToCubingOrbits(facelets) !== null;
}

export function faceletsToCubingOrbits(
  facelets: string,
): CubingOrbitState | null {
  if (facelets.length !== 54) return null;
  for (const face of FACES) {
    if (facelets[FACE_OFFSET[face] + 4] !== face) return null;
  }

  const cornerPieces: number[] = [];
  const cornerOri: number[] = [];
  const seenCorners = new Set<number>();
  let cornerOriSum = 0;

  for (const slot of CUBING_CORNERS) {
    const colors = [facelets[slot[0]]!, facelets[slot[1]]!, facelets[slot[2]]!];
    const ori = colors.findIndex((c) => c === 'U' || c === 'D');
    if (ori === -1) return null;
    const key = `${colors[ori]}${colors[(ori + 1) % 3]}${colors[(ori + 2) % 3]}`;
    const piece = CORNER_NAMES.indexOf(key);
    if (piece === -1 || seenCorners.has(piece)) return null;
    seenCorners.add(piece);
    cornerPieces.push(piece);
    cornerOri.push(ori);
    cornerOriSum += ori;
  }
  if (cornerOriSum % 3 !== 0) return null;

  const edgePieces: number[] = [];
  const edgeOri: number[] = [];
  const seenEdges = new Set<number>();
  let edgeOriSum = 0;

  for (const [a, b] of CUBING_EDGES) {
    const c0 = facelets[a]!;
    const c1 = facelets[b]!;
    let piece = EDGE_NAMES.indexOf(`${c0}${c1}`);
    let ori = 0;
    if (piece === -1) {
      piece = EDGE_NAMES.indexOf(`${c1}${c0}`);
      ori = 1;
    }
    if (piece === -1 || seenEdges.has(piece)) return null;
    seenEdges.add(piece);
    edgePieces.push(piece);
    edgeOri.push(ori);
    edgeOriSum += ori;
  }
  if (edgeOriSum % 2 !== 0) return null;

  return {
    EDGES: { pieces: edgePieces, orientation: edgeOri },
    CORNERS: { pieces: cornerPieces, orientation: cornerOri },
    CENTERS: {
      pieces: [0, 1, 2, 3, 4, 5],
      orientation: [0, 0, 0, 0, 0, 0],
      orientationMod: [1, 1, 1, 1, 1, 1],
    },
  };
}

export function faceletsToCubingTransformation(
  facelets: string,
): CubingTransformationState | null {
  const orbits = faceletsToCubingOrbits(facelets);
  if (!orbits) return null;
  return {
    EDGES: {
      permutation: orbits.EDGES.pieces,
      orientationDelta: orbits.EDGES.orientation,
    },
    CORNERS: {
      permutation: orbits.CORNERS.pieces,
      orientationDelta: orbits.CORNERS.orientation,
    },
    CENTERS: {
      permutation: [0, 1, 2, 3, 4, 5],
      orientationDelta: [0, 0, 0, 0, 0, 0],
    },
  };
}

function appendSimplifiedTurn(
  stack: readonly CubeTurn[],
  turn: CubeTurn,
): CubeTurn[] {
  const prev = stack.at(-1);
  if (!prev || prev.face !== turn.face) return [...stack, turn];
  const merged = (prev.quarterTurns + turn.quarterTurns) % 4;
  if (merged === 0) return stack.slice(0, -1);
  const q = merged as 1 | 2 | 3;
  return [
    ...stack.slice(0, -1),
    { face: turn.face, quarterTurns: q, notation: formatTurn(turn.face, q) },
  ];
}

export type SmartScramblePhase =
  'SYNCING' | 'UNSOLVED' | 'SCRAMBLING' | 'READY';

/**
 * A scramble move that was turned ahead of `completedMoves` because it sits on
 * the opposite face of the same axis (e.g. `B2 F2`): such moves commute, so
 * the cuber may perform them in any order.
 */
export interface SmartAheadMove {
  readonly index: number;
  /** True when only one quarter of an X2 move has been turned. */
  readonly half: boolean;
}

export interface SmartScrambleSnapshot {
  readonly phase: SmartScramblePhase;
  readonly scramble: string;
  readonly moves: readonly CubeTurn[];
  readonly targetFacelets: string;
  readonly currentFacelets: string | null;
  readonly completedMoves: number;
  readonly halfTurnPending: boolean;
  /** Commuting opposite-face moves already turned out of order (see SmartAheadMove). */
  readonly aheadMoves: readonly SmartAheadMove[];
  readonly correctionMoves: readonly string[];
}

export interface SmartMoveOutcome {
  readonly snapshot: SmartScrambleSnapshot;
  readonly justMatchedScramble: boolean;
  readonly isSolved: boolean;
}

interface PartialTurnOption {
  readonly turn: CubeTurn | null;
  readonly status: 'none' | 'half' | 'done';
}

interface TrackerMatch {
  readonly step: number;
  readonly halfTurn: boolean;
  readonly ahead: readonly SmartAheadMove[];
  /** Turns applied on top of prefixes[step] to reach the matched state. */
  readonly remainder: readonly CubeTurn[];
}

const NO_AHEAD: readonly SmartAheadMove[] = Object.freeze([]);

function quarterTurn(face: Face, quarterTurns: 1 | 3): CubeTurn {
  return { face, quarterTurns, notation: formatTurn(face, quarterTurns) };
}

/** Half-way states of an X2 move: one quarter turn in either direction. */
function halfTurnOptions(expected: CubeTurn): PartialTurnOption[] {
  if (expected.quarterTurns !== 2) return [];
  return [
    { turn: quarterTurn(expected.face, 1), status: 'half' },
    { turn: quarterTurn(expected.face, 3), status: 'half' },
  ];
}

export function isOppositeFace(a: Face, b: Face): boolean {
  return a !== b && FACE_AXIS[a] === FACE_AXIS[b];
}

/** Pure tracker matching physical smart-cube facelets/moves against a target 3x3 scramble. */
export class SmartScrambleTracker {
  private scramble = '';
  private moves: readonly CubeTurn[] = [];
  private prefixes: readonly string[] = [SOLVED_FACELETS];
  private currentFacelets: string | null = null;
  private anchorStep = -1;
  private offTrackTurns: CubeTurn[] = [];
  private snapshot: SmartScrambleSnapshot = this.buildSnapshot();

  getSnapshot(): SmartScrambleSnapshot {
    return this.snapshot;
  }

  setScramble(scramble: string): SmartScrambleSnapshot {
    const normalized = scramble.trim();
    const turns = normalized ? parseAlgTurns(normalized) : [];
    const prefixes: string[] = [SOLVED_FACELETS];
    let state = SOLVED_FACELETS;
    for (const turn of turns) {
      state = applyTurn(state, turn);
      prefixes.push(state);
    }
    this.scramble = normalized;
    this.moves = turns;
    this.prefixes = prefixes;
    this.anchorStep = -1;
    this.offTrackTurns = [];
    this.reconcileFromFacelets();
    return this.snapshot;
  }

  syncFacelets(facelets: string): SmartScrambleSnapshot {
    if (!isValidFacelets(facelets)) return this.snapshot;
    // A confirming BLE snapshot must not erase the known recovery path.
    if (facelets === this.currentFacelets) return this.snapshot;
    this.currentFacelets = facelets;
    this.reconcileFromFacelets();
    return this.snapshot;
  }

  resetDisconnected(): SmartScrambleSnapshot {
    this.currentFacelets = null;
    this.anchorStep = -1;
    this.offTrackTurns = [];
    this.snapshot = this.buildSnapshot();
    return this.snapshot;
  }

  applyMove(move: string): SmartMoveOutcome {
    const turn = parseTurn(move);
    if (!turn || this.currentFacelets === null) {
      return {
        snapshot: this.snapshot,
        justMatchedScramble: false,
        isSolved:
          this.currentFacelets !== null &&
          isSolvedFacelets(this.currentFacelets),
      };
    }
    const previousPhase = this.snapshot.phase;
    this.currentFacelets = applyTurn(this.currentFacelets, turn);

    const matched = this.matchProgress(this.currentFacelets);
    if (matched !== null) {
      this.acceptMatch(matched);
    } else if (this.anchorStep >= 0) {
      this.offTrackTurns = appendSimplifiedTurn(this.offTrackTurns, turn);
      const corrections = [...this.offTrackTurns]
        .reverse()
        .map((t) => invertTurn(t).notation);
      this.snapshot = this.buildSnapshot(
        this.anchorStep,
        false,
        NO_AHEAD,
        corrections,
      );
    } else {
      this.snapshot = this.buildSnapshot();
    }

    return {
      snapshot: this.snapshot,
      justMatchedScramble:
        previousPhase !== 'READY' &&
        this.snapshot.phase === 'READY' &&
        this.moves.length > 0,
      isSolved: isSolvedFacelets(this.currentFacelets),
    };
  }

  private reconcileFromFacelets(): void {
    if (this.currentFacelets === null) {
      this.anchorStep = -1;
      this.offTrackTurns = [];
      this.snapshot = this.buildSnapshot();
      return;
    }
    const matched = this.matchProgress(this.currentFacelets);
    if (matched !== null) {
      this.acceptMatch(matched);
      return;
    }
    this.anchorStep = -1;
    this.offTrackTurns = [];
    this.snapshot = this.buildSnapshot();
  }

  private acceptMatch(matched: TrackerMatch): void {
    this.anchorStep = matched.step;
    this.offTrackTurns = [...matched.remainder];
    this.snapshot = this.buildSnapshot(
      matched.step,
      matched.halfTurn,
      matched.ahead,
      [],
    );
  }

  private matchProgress(facelets: string): TrackerMatch | null {
    if (this.moves.length === 0) {
      return isSolvedFacelets(facelets)
        ? { step: 0, halfTurn: false, ahead: NO_AHEAD, remainder: [] }
        : null;
    }
    const target = this.prefixes[this.moves.length]!;
    if (facelets === target) {
      return {
        step: this.moves.length,
        halfTurn: false,
        ahead: NO_AHEAD,
        remainder: [],
      };
    }
    for (let k = this.moves.length - 1; k >= 0; k--) {
      const prefix = this.prefixes[k]!;
      if (facelets === prefix) {
        return { step: k, halfTurn: false, ahead: NO_AHEAD, remainder: [] };
      }
      const expected = this.moves[k]!;
      for (const option of halfTurnOptions(expected)) {
        if (facelets === applyTurn(prefix, option.turn!)) {
          return {
            step: k,
            halfTurn: true,
            ahead: NO_AHEAD,
            remainder: [option.turn!],
          };
        }
      }
      const parallel = this.matchParallel(facelets, k);
      if (parallel !== null) return parallel;
    }
    return null;
  }

  /**
   * Moves k and k+1 on opposite faces of one axis commute, so turning k+1
   * (fully or half) before finishing k is still on track.
   */
  private matchParallel(facelets: string, k: number): TrackerMatch | null {
    const first = this.moves[k]!;
    const second = this.moves[k + 1];
    if (!second || !isOppositeFace(first.face, second.face)) return null;
    const prefix = this.prefixes[k]!;
    const firstOptions: PartialTurnOption[] = [
      { turn: null, status: 'none' },
      ...halfTurnOptions(first),
    ];
    const secondOptions: PartialTurnOption[] = [
      { turn: second, status: 'done' },
      ...halfTurnOptions(second),
    ];
    for (const a of firstOptions) {
      const base = a.turn ? applyTurn(prefix, a.turn) : prefix;
      for (const b of secondOptions) {
        if (facelets !== applyTurn(base, b.turn!)) continue;
        return {
          step: k,
          halfTurn: a.status === 'half',
          ahead: Object.freeze([
            Object.freeze({ index: k + 1, half: b.status === 'half' }),
          ]),
          remainder: a.turn ? [a.turn, b.turn!] : [b.turn!],
        };
      }
    }
    return null;
  }

  private buildSnapshot(
    completedMoves = 0,
    halfTurnPending = false,
    aheadMoves: readonly SmartAheadMove[] = NO_AHEAD,
    correctionMoves: readonly string[] = [],
  ): SmartScrambleSnapshot {
    const targetFacelets = this.prefixes[this.moves.length] ?? SOLVED_FACELETS;
    let phase: SmartScramblePhase;
    if (this.currentFacelets === null) {
      phase = 'SYNCING';
    } else if (
      this.moves.length > 0 &&
      this.currentFacelets === targetFacelets
    ) {
      phase = 'READY';
    } else if (this.anchorStep >= 0 || isSolvedFacelets(this.currentFacelets)) {
      phase = 'SCRAMBLING';
    } else {
      phase = 'UNSOLVED';
    }
    return Object.freeze({
      phase,
      scramble: this.scramble,
      moves: this.moves,
      targetFacelets,
      currentFacelets: this.currentFacelets,
      completedMoves: phase === 'READY' ? this.moves.length : completedMoves,
      halfTurnPending: phase === 'SCRAMBLING' && halfTurnPending,
      aheadMoves: phase === 'SCRAMBLING' ? aheadMoves : NO_AHEAD,
      correctionMoves: phase === 'SCRAMBLING' ? correctionMoves : [],
    });
  }
}
