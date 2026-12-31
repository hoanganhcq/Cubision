import type { SmartScrambleSnapshot } from './smart-cube';

export type ScrambleCue = 'step' | 'half' | 'wrong' | 'undo' | 'ready' | null;

export interface ScrambleProgressInfo {
  readonly completed: number;
  readonly total: number;
  readonly ratio: number;
}

/** Fully turned moves, counting commuting opposite-face moves done ahead. */
function doneCount(snapshot: SmartScrambleSnapshot): number {
  if (snapshot.correctionMoves.length > 0) return snapshot.completedMoves;
  return (
    snapshot.completedMoves +
    snapshot.aheadMoves.filter((move) => !move.half).length
  );
}

/** Quarter turns of X2 moves still awaiting their second half. */
function halfCount(snapshot: SmartScrambleSnapshot): number {
  if (snapshot.phase !== 'SCRAMBLING' || snapshot.correctionMoves.length > 0) {
    return 0;
  }
  return (
    (snapshot.halfTurnPending ? 1 : 0) +
    snapshot.aheadMoves.filter((move) => move.half).length
  );
}

export function scrambleProgress(
  snapshot: SmartScrambleSnapshot | null,
): ScrambleProgressInfo {
  if (!snapshot || snapshot.moves.length === 0) {
    return { completed: 0, total: 0, ratio: 0 };
  }
  const total = snapshot.moves.length;
  if (snapshot.phase === 'READY') {
    return { completed: total, total, ratio: 1 };
  }
  const completed = Math.max(0, Math.min(total, doneCount(snapshot)));
  const half = halfCount(snapshot) * 0.5;
  return {
    completed,
    total,
    ratio: Math.min(1, (completed + half) / total),
  };
}

/**
 * Classifies a state transition between two consecutive SmartScrambleSnapshots
 * into a concise audio/visual feedback cue. Pure and side-effect free.
 */
export function detectScrambleCue(
  prev: SmartScrambleSnapshot | null,
  next: SmartScrambleSnapshot | null,
): ScrambleCue {
  if (!prev || !next) return null;
  if (!next.scramble || prev.scramble !== next.scramble) return null;
  if (prev.phase === 'SYNCING' || next.phase === 'SYNCING') {
    return null;
  }

  if (next.phase === 'READY' && prev.phase !== 'READY') {
    return 'ready';
  }
  if (next.correctionMoves.length > prev.correctionMoves.length) {
    return 'wrong';
  }
  if (next.correctionMoves.length < prev.correctionMoves.length) {
    return 'undo';
  }
  const prevDone = doneCount(prev);
  const nextDone = doneCount(next);
  if (nextDone > prevDone) {
    return 'step';
  }
  if (nextDone === prevDone && halfCount(next) > halfCount(prev)) {
    return 'half';
  }
  return null;
}

export type ScrambleTokenTier =
  'done' | 'next' | 'half' | 'upcoming' | 'far' | 'plain';

export function tokenTier(
  index: number,
  snapshot: SmartScrambleSnapshot | null,
  tracking: boolean,
): ScrambleTokenTier {
  if (!tracking || !snapshot || snapshot.moves.length === 0) return 'plain';
  if (snapshot.phase === 'READY') return 'done';
  if (snapshot.phase !== 'SCRAMBLING') return 'plain';
  if (index < snapshot.completedMoves) return 'done';
  if (index === snapshot.completedMoves) {
    if (snapshot.correctionMoves.length > 0) return 'plain';
    return snapshot.halfTurnPending ? 'half' : 'next';
  }
  const ahead = snapshot.aheadMoves.find((move) => move.index === index);
  if (ahead) return ahead.half ? 'half' : 'done';
  if (index <= snapshot.completedMoves + 2) return 'upcoming';
  return 'far';
}
