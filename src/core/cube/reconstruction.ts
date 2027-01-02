import {
  applyTurn,
  IDENTITY_QUATERNION,
  isValidFacelets,
  normalizeQuaternion,
  parseTurn,
  slerpQuaternion,
  SOLVED_FACELETS,
  type CubeQuaternion,
} from './smart-cube';
import { analyzeCfop, type CfopFrame, type CfopResult } from './cfop';

/** Stored solve reconstruction (moves + optional gyro), keyed by the solve UUID. */
export const RECONSTRUCTION_VERSION = 1;
/** Hard caps keep a runaway stream from growing one record without bound. */
export const MAX_RECONSTRUCTION_MS = 10 * 60 * 1000;
export const MAX_RECONSTRUCTION_MOVES = 10000;
/** Gyro is thinned to at most ~30 Hz before it is stored. */
export const GYRO_MIN_INTERVAL_MS = 33;
export const MAX_GYRO_SAMPLES = Math.ceil(
  MAX_RECONSTRUCTION_MS / GYRO_MIN_INTERVAL_MS,
);
const QUAT_SCALE = 32767;

export type GyroStatus = 'RECORDED' | 'OFF' | 'UNSUPPORTED';

export interface ReconstructionGyro {
  /** Sample offsets in integer ms from solve start, non-decreasing. */
  timesMs: number[];
  /** Flattened x,y,z,w quaternions quantized to int16 (value × 32767). */
  quats: number[];
}

export interface Reconstruction {
  solveId: string;
  version: typeof RECONSTRUCTION_VERSION;
  createdAt: string;
  /** Cube state when the first solving move was made (54 URFDLB facelets). */
  startFacelets: string;
  moves: string[];
  /** Move offsets in integer ms from solve start, non-decreasing. */
  moveTimesMs: number[];
  /** Offset of the stop event (integer ms). */
  endMs: number;
  gyroStatus: GyroStatus;
  /**
   * `null` when no gyro was recorded, or when a `RECORDED` gyro stream was
   * left out of a file (main JSON backup keeps moves only).
   */
  gyro: ReconstructionGyro | null;
}

export type RecordingFailure = 'RESYNC' | 'INCOMPLETE' | 'TOO_LONG';
export type RecordingOutcome =
  | { readonly ok: true; readonly record: Reconstruction }
  | { readonly ok: false; readonly reason: RecordingFailure };

export function encodeQuaternion(
  q: CubeQuaternion,
): [number, number, number, number] {
  const n = normalizeQuaternion(q);
  const c = (v: number) =>
    Math.max(-QUAT_SCALE, Math.min(QUAT_SCALE, Math.round(v * QUAT_SCALE)));
  return [c(n.x), c(n.y), c(n.z), c(n.w)];
}

export function decodeQuaternion(
  quats: readonly number[],
  index: number,
): CubeQuaternion {
  const o = index * 4;
  return normalizeQuaternion({
    x: (quats[o] ?? 0) / QUAT_SCALE,
    y: (quats[o + 1] ?? 0) / QUAT_SCALE,
    z: (quats[o + 2] ?? 0) / QUAT_SCALE,
    w: (quats[o + 3] ?? QUAT_SCALE) / QUAT_SCALE,
  });
}

/**
 * Collects one attempt in memory. Nothing is written until the solve itself is
 * saved; a resync or an unverifiable sequence yields a failure, never a guess.
 */
export class ReconstructionRecorder {
  private startMs = 0;
  private startFacelets = SOLVED_FACELETS;
  private current = SOLVED_FACELETS;
  private moves: string[] = [];
  private moveTimesMs: number[] = [];
  private gyroTimes: number[] = [];
  private gyroQuats: number[] = [];
  private gyroMode: 'record' | 'off' | 'unsupported' = 'off';
  private failure: RecordingFailure | null = null;
  private active = false;

  get recording(): boolean {
    return this.active;
  }

  start(
    startFacelets: string,
    atMs: number,
    gyro: 'record' | 'off' | 'unsupported',
    initialQuaternion: CubeQuaternion | null = null,
  ): void {
    this.active = true;
    this.failure = isValidFacelets(startFacelets) ? null : 'RESYNC';
    this.startMs = atMs;
    this.startFacelets = startFacelets;
    this.current = startFacelets;
    this.moves = [];
    this.moveTimesMs = [];
    this.gyroTimes = [];
    this.gyroQuats = [];
    this.gyroMode = gyro;
    if (gyro === 'record' && initialQuaternion)
      this.pushGyro(0, initialQuaternion);
  }

  addMove(move: string, atMs: number): void {
    if (!this.active || this.failure) return;
    const turn = parseTurn(move);
    if (!turn) {
      this.failure = 'RESYNC';
      return;
    }
    if (this.moves.length >= MAX_RECONSTRUCTION_MOVES) {
      this.failure = 'TOO_LONG';
      return;
    }
    this.current = applyTurn(this.current, turn);
    this.moves.push(turn.notation);
    this.moveTimesMs.push(this.offset(atMs));
  }

  addGyro(q: CubeQuaternion, atMs: number): void {
    if (!this.active || this.failure || this.gyroMode !== 'record') return;
    const t = this.offset(atMs);
    const last = this.gyroTimes.at(-1);
    if (last !== undefined && t - last < GYRO_MIN_INTERVAL_MS) return;
    if (this.gyroTimes.length >= MAX_GYRO_SAMPLES) return;
    this.pushGyro(t, q);
  }

  /** The cube reported a state that is not the one the move stream predicts. */
  checkSync(facelets: string): void {
    if (this.active && !this.failure && facelets !== this.current)
      this.failure = 'RESYNC';
  }

  fail(reason: RecordingFailure): void {
    if (this.active && !this.failure) this.failure = reason;
  }

  cancel(): void {
    this.active = false;
    this.moves = [];
    this.moveTimesMs = [];
    this.gyroTimes = [];
    this.gyroQuats = [];
  }

  finish(atMs: number, solveId: string, createdAt: string): RecordingOutcome {
    const failure = this.failure;
    const endMs = this.offset(atMs);
    const record: Reconstruction = {
      solveId,
      version: RECONSTRUCTION_VERSION,
      createdAt,
      startFacelets: this.startFacelets,
      moves: this.moves,
      moveTimesMs: this.moveTimesMs,
      endMs,
      gyroStatus:
        this.gyroMode === 'off'
          ? 'OFF'
          : this.gyroMode === 'record' && this.gyroTimes.length > 0
            ? 'RECORDED'
            : 'UNSUPPORTED',
      gyro:
        this.gyroMode === 'record' && this.gyroTimes.length > 0
          ? { timesMs: this.gyroTimes, quats: this.gyroQuats }
          : null,
    };
    this.active = false;
    this.moves = [];
    this.moveTimesMs = [];
    this.gyroTimes = [];
    this.gyroQuats = [];
    if (failure) return { ok: false, reason: failure };
    if (atMs - this.startMs > MAX_RECONSTRUCTION_MS)
      return { ok: false, reason: 'TOO_LONG' };
    const problem = checkReconstruction(record);
    if (problem) return { ok: false, reason: 'INCOMPLETE' };
    return { ok: true, record };
  }

  private offset(atMs: number): number {
    return Math.max(0, Math.round(atMs - this.startMs));
  }

  private pushGyro(t: number, q: CubeQuaternion): void {
    this.gyroTimes.push(t);
    this.gyroQuats.push(...encodeQuaternion(q));
  }
}

function nonDecreasingInts(values: readonly number[], max: number): boolean {
  let prev = 0;
  for (const v of values) {
    if (!Number.isInteger(v) || v < prev || v > max) return false;
    prev = v;
  }
  return true;
}

/**
 * Semantic validation shared by the recorder, repositories and import.
 * Returns the first problem path, or `null` when the record replays to solved.
 */
export function checkReconstruction(r: Reconstruction): string | null {
  if (r.version !== RECONSTRUCTION_VERSION) return 'version';
  const created = Date.parse(r.createdAt);
  if (
    !Number.isFinite(created) ||
    new Date(created).toISOString() !== r.createdAt
  )
    return 'createdAt';
  if (!isValidFacelets(r.startFacelets)) return 'startFacelets';
  if (
    r.moves.length === 0 ||
    r.moves.length > MAX_RECONSTRUCTION_MOVES ||
    r.moves.length !== r.moveTimesMs.length
  )
    return 'moves';
  if (
    !Number.isInteger(r.endMs) ||
    r.endMs < 0 ||
    r.endMs > MAX_RECONSTRUCTION_MS
  )
    return 'endMs';
  if (!nonDecreasingInts(r.moveTimesMs, r.endMs)) return 'moveTimesMs';
  let state = r.startFacelets;
  for (const move of r.moves) {
    const turn = parseTurn(move);
    if (!turn || turn.notation !== move) return 'moves';
    state = applyTurn(state, turn);
  }
  if (state !== SOLVED_FACELETS) return 'moves';
  if (r.gyro) {
    if (r.gyroStatus !== 'RECORDED') return 'gyroStatus';
    const { timesMs, quats } = r.gyro;
    if (
      timesMs.length === 0 ||
      timesMs.length > MAX_GYRO_SAMPLES ||
      quats.length !== timesMs.length * 4
    )
      return 'gyro';
    if (!nonDecreasingInts(timesMs, r.endMs)) return 'gyro.timesMs';
    if (
      quats.some(
        (v) => !Number.isInteger(v) || v < -QUAT_SCALE || v > QUAT_SCALE,
      )
    )
      return 'gyro.quats';
  }
  return null;
}

/** Copy without the gyro stream (for the main JSON backup). */
export function withoutGyro(r: Reconstruction): Reconstruction {
  return r.gyro ? { ...r, gyro: null } : r;
}

/** Facelets after 0..n moves; `prefix[i]` is the state after `i` moves. */
export function replayStates(r: Reconstruction): string[] {
  const states = [r.startFacelets];
  let state = r.startFacelets;
  for (const move of r.moves) {
    const turn = parseTurn(move);
    if (!turn) break;
    state = applyTurn(state, turn);
    states.push(state);
  }
  return states;
}

/** Number of moves done at or before `tMs`. */
export function movesDoneAt(r: Reconstruction, tMs: number): number {
  let lo = 0,
    hi = r.moveTimesMs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (r.moveTimesMs[mid]! <= tMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Interpolated orientation at `tMs` (identity when no gyro is stored). */
export function gyroAt(r: Reconstruction, tMs: number): CubeQuaternion {
  const g = r.gyro;
  if (!g || g.timesMs.length === 0) return IDENTITY_QUATERNION;
  const times = g.timesMs;
  if (tMs <= times[0]!) return decodeQuaternion(g.quats, 0);
  const last = times.length - 1;
  if (tMs >= times[last]!) return decodeQuaternion(g.quats, last);
  let lo = 0,
    hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid]! <= tMs) lo = mid;
    else hi = mid;
  }
  const span = times[hi]! - times[lo]!;
  return slerpQuaternion(
    decodeQuaternion(g.quats, lo),
    decodeQuaternion(g.quats, hi),
    span > 0 ? (tMs - times[lo]!) / span : 1,
  );
}

/** CFOP breakdown derived from a stored reconstruction. */
export function reconstructionCfop(r: Reconstruction): CfopResult | null {
  const states = replayStates(r);
  const frames: CfopFrame[] = [{ facelets: r.startFacelets, atMs: 0 }];
  r.moveTimesMs.forEach((atMs, i) => {
    frames.push({ facelets: states[i + 1]!, atMs });
  });
  return analyzeCfop(frames, 0, r.endMs);
}

/** Gap between consecutive moves treated as a pause in the timeline chart. */
export const PAUSE_THRESHOLD_MS = 350;

export type ReconstructionPhaseKey = 'cross' | 'f2l' | 'oll' | 'pll' | 'solve';

export interface ReconstructionPause {
  readonly startMs: number;
  readonly endMs: number;
}

export interface ReconstructionPhaseRow {
  readonly key: string;
  readonly label: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly moves: readonly string[];
}

export interface ReconstructionPhaseGroup {
  readonly key: ReconstructionPhaseKey;
  readonly label: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly durationMs: number;
  readonly moveCount: number;
  readonly tps: number | null;
  readonly rows: readonly ReconstructionPhaseRow[];
}

export interface TpsSample {
  readonly tMs: number;
  readonly tps: number;
  readonly phaseKey: ReconstructionPhaseKey;
}

export interface DisplayMoveToken {
  readonly label: string;
  readonly rawMove: string;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly rotationsBefore: readonly string[];
}

const QUARTER_TURN_RE = /^[URFDLB]'?$/;

/**
 * Merges consecutive identical quarter-turns within a row into half-turns
 * (e.g. `R` + `R` or `U'` + `U'` -> `R2`, `U2`) for readability without
 * modifying the stored quarter-turn stream. Does not merge across rotations.
 */
export function mergeDisplayMoves(
  startIndex: number,
  endIndex: number,
  labelAt: (i: number) => string,
  rawAt: (i: number) => string,
  rotationsAt: (i: number) => readonly string[],
): DisplayMoveToken[] {
  const tokens: DisplayMoveToken[] = [];
  let i = startIndex;
  while (i < endIndex) {
    const label = labelAt(i);
    const rotationsBefore = rotationsAt(i);
    if (
      i + 1 < endIndex &&
      rotationsAt(i + 1).length === 0 &&
      QUARTER_TURN_RE.test(label) &&
      labelAt(i + 1) === label
    ) {
      tokens.push({
        label: label[0]! + '2',
        rawMove: rawAt(i),
        startIndex: i,
        endIndex: i + 2,
        rotationsBefore,
      });
      i += 2;
      continue;
    }
    tokens.push({
      label,
      rawMove: rawAt(i),
      startIndex: i,
      endIndex: i + 1,
      rotationsBefore,
    });
    i += 1;
  }
  return tokens;
}

export interface ReconstructionTimeline {
  readonly groups: readonly ReconstructionPhaseGroup[];
  readonly pauses: readonly ReconstructionPause[];
  readonly pauseMs: number;
  readonly solvingMs: number;
  readonly samples: readonly TpsSample[];
  readonly maxTps: number;
  readonly totalTps: number | null;
}

/**
 * Pure timeline analysis for the replay dashboard: CFOP phase groups, pause
 * intervals and a smoothed instantaneous TPS curve.
 */
export function analyzeReconstructionTimeline(
  r: Reconstruction,
): ReconstructionTimeline {
  const cfop = reconstructionCfop(r);
  const groups: ReconstructionPhaseGroup[] = [];

  if (cfop && cfop.steps.length === 7) {
    let cursorMs = 0;
    const stepBounds = cfop.steps.map((step) => {
      const startMs = cursorMs;
      const endMs = startMs + step.durationMs;
      cursorMs = endMs;
      return { label: step.label, startMs, endMs };
    });

    // Partition move indices 0..n-1 monotonically across the 7 CFOP steps.
    let moveCursor = 0;
    const stepRows: ReconstructionPhaseRow[] = stepBounds.map((b, stepIdx) => {
      const startIndex = moveCursor;
      if (stepIdx === stepBounds.length - 1) {
        moveCursor = r.moves.length;
      } else {
        while (
          moveCursor < r.moves.length &&
          r.moveTimesMs[moveCursor]! <= b.endMs
        ) {
          moveCursor++;
        }
      }
      return {
        key: `step-${stepIdx}`,
        label: b.label,
        startMs: b.startMs,
        endMs: b.endMs,
        startIndex,
        endIndex: moveCursor,
        moves: r.moves.slice(startIndex, moveCursor),
      };
    });

    const makeGroup = (
      key: ReconstructionPhaseKey,
      label: string,
      rows: ReconstructionPhaseRow[],
    ): ReconstructionPhaseGroup => {
      const startMs = rows[0]!.startMs;
      const endMs = rows.at(-1)!.endMs;
      const durationMs = Math.max(0, endMs - startMs);
      const moveCount = rows.reduce((sum, row) => sum + row.moves.length, 0);
      return {
        key,
        label,
        startMs,
        endMs,
        durationMs,
        moveCount,
        tps:
          moveCount > 0 && durationMs > 0
            ? (moveCount * 1000) / durationMs
            : null,
        rows,
      };
    };

    groups.push(
      makeGroup('cross', 'Cross', [stepRows[0]!]),
      makeGroup('f2l', 'F2L', stepRows.slice(1, 5)),
      makeGroup('oll', 'OLL', [stepRows[5]!]),
      makeGroup('pll', 'PLL', [stepRows[6]!]),
    );
  } else {
    groups.push({
      key: 'solve',
      label: 'Solve',
      startMs: 0,
      endMs: r.endMs,
      durationMs: r.endMs,
      moveCount: r.moves.length,
      tps: r.endMs > 0 ? (r.moves.length * 1000) / r.endMs : null,
      rows: [
        {
          key: 'step-0',
          label: 'Solve',
          startMs: 0,
          endMs: r.endMs,
          startIndex: 0,
          endIndex: r.moves.length,
          moves: r.moves,
        },
      ],
    });
  }

  const pauses: ReconstructionPause[] = [];
  let prevMs = 0;
  for (const tMs of r.moveTimesMs) {
    if (tMs - prevMs >= PAUSE_THRESHOLD_MS) {
      pauses.push({ startMs: prevMs, endMs: tMs });
    }
    prevMs = tMs;
  }
  if (r.endMs - prevMs >= PAUSE_THRESHOLD_MS) {
    pauses.push({ startMs: prevMs, endMs: r.endMs });
  }
  const pauseMs = pauses.reduce((sum, p) => sum + (p.endMs - p.startMs), 0);
  const solvingMs = Math.max(0, r.endMs - pauseMs);

  const phaseAt = (tMs: number): ReconstructionPhaseKey => {
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i]!;
      if (i === groups.length - 1 || tMs < g.endMs) return g.key;
    }
    return 'solve';
  };

  const samples: TpsSample[] = [];
  const duration = Math.max(1, r.endMs);
  const steps = Math.min(120, Math.max(24, Math.round(duration / 80)));
  const sigma = Math.max(70, Math.min(130, duration / 40));
  const norm = 1000 / (sigma * Math.sqrt(2 * Math.PI));
  let peak = 0;

  for (let i = 0; i <= steps; i++) {
    const tMs = Math.round((i / steps) * r.endMs);
    let density = 0;
    for (const mt of r.moveTimesMs) {
      const dt = (tMs - mt) / sigma;
      if (Math.abs(dt) <= 3.5) density += Math.exp(-0.5 * dt * dt);
    }
    const tps = density * norm;
    if (tps > peak) peak = tps;
    samples.push({ tMs, tps, phaseKey: phaseAt(tMs) });
  }

  const maxTps = Math.max(10, Math.ceil(peak / 5) * 5);
  const totalTps = r.endMs > 0 ? (r.moves.length * 1000) / r.endMs : null;

  return {
    groups,
    pauses,
    pauseMs,
    solvingMs,
    samples,
    maxTps,
    totalTps,
  };
}
