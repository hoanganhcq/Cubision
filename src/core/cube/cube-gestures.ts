import { parseTurn, type Face } from './smart-cube';

export type PostSolveGestureAction =
  'NEXT' | 'PLAY_PAUSE' | 'PLUS2' | 'DNF' | 'DELETE';

export interface PostSolveGestureSpec {
  readonly face: Face;
  readonly action: PostSolveGestureAction;
  readonly pairLabel: string;
}

/** Back-and-forth quarter-turn pairs that return the cube to solved. */
export const POST_SOLVE_GESTURES: readonly PostSolveGestureSpec[] = [
  { face: 'U', action: 'NEXT', pairLabel: "U U'" },
  { face: 'R', action: 'PLAY_PAUSE', pairLabel: "R R'" },
  { face: 'L', action: 'PLUS2', pairLabel: "L L'" },
  { face: 'F', action: 'DNF', pairLabel: "F F'" },
  { face: 'D', action: 'DELETE', pairLabel: "D D'" },
] as const;

const FACE_TO_ACTION: Partial<Record<Face, PostSolveGestureAction>> = {
  U: 'NEXT',
  R: 'PLAY_PAUSE',
  L: 'PLUS2',
  F: 'DNF',
  D: 'DELETE',
};

export const GESTURE_PAIR_WINDOW_MS = 1800;
export const GESTURE_COOLDOWN_MS = 450;

export interface ArmedGesture {
  readonly face: Face;
  readonly action: PostSolveGestureAction;
  readonly firstMove: string;
  readonly expectedMove: string;
  readonly atMs: number;
}

export type GestureEvent =
  | { readonly kind: 'ignored' }
  | { readonly kind: 'armed'; readonly armed: ArmedGesture }
  | {
      readonly kind: 'triggered';
      readonly action: PostSolveGestureAction;
      readonly face: Face;
    };

/**
 * Recognizes opposite quarter-turn pairs on the same face (e.g. U then U' or
 * U' then U) within a short window so cube navigation leaves the cube solved.
 */
export class CubeGestureDetector {
  private pending: (ArmedGesture & { readonly quarterTurns: 1 | 3 }) | null =
    null;
  private cooldownUntilMs = -Infinity;

  feed(move: string, atMs: number): GestureEvent {
    if (atMs < this.cooldownUntilMs) {
      return { kind: 'ignored' };
    }
    const turn = parseTurn(move);
    if (!turn || (turn.quarterTurns !== 1 && turn.quarterTurns !== 3)) {
      this.pending = null;
      return { kind: 'ignored' };
    }
    const action = FACE_TO_ACTION[turn.face];
    if (!action) {
      this.pending = null;
      return { kind: 'ignored' };
    }

    if (
      this.pending &&
      atMs - this.pending.atMs <= GESTURE_PAIR_WINDOW_MS &&
      this.pending.face === turn.face &&
      this.pending.quarterTurns + turn.quarterTurns === 4
    ) {
      this.pending = null;
      this.cooldownUntilMs = atMs + GESTURE_COOLDOWN_MS;
      return { kind: 'triggered', action, face: turn.face };
    }

    const expectedMove = turn.face + (turn.quarterTurns === 1 ? "'" : '');
    const armed: ArmedGesture = {
      face: turn.face,
      action,
      firstMove: turn.notation,
      expectedMove,
      atMs,
    };
    this.pending = { ...armed, quarterTurns: turn.quarterTurns };
    return { kind: 'armed', armed };
  }

  getPending(nowMs: number): ArmedGesture | null {
    if (!this.pending) return null;
    if (nowMs - this.pending.atMs > GESTURE_PAIR_WINDOW_MS) {
      this.pending = null;
      return null;
    }
    return this.pending;
  }

  reset(): void {
    this.pending = null;
    this.cooldownUntilMs = -Infinity;
  }
}
