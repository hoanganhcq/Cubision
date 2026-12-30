import type { SmartScrambleSnapshot } from './smart-cube';

export type ScrambleCue = 'step' | 'half' | 'wrong' | 'undo' | 'ready' | null;

export interface ScrambleProgressInfo {
  readonly completed: number;
  readonly total: number;
  readonly ratio: number;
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
  const completed = Math.max(0, Math.min(total, snapshot.completedMoves));
  const half =
    snapshot.phase === 'SCRAMBLING' &&
    snapshot.halfTurnPending &&
    snapshot.correctionMoves.length === 0
      ? 0.5
      : 0;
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
  if (next.completedMoves > prev.completedMoves) {
    return 'step';
  }
  if (
    next.phase === 'SCRAMBLING' &&
    next.halfTurnPending &&
    !prev.halfTurnPending &&
    next.completedMoves === prev.completedMoves &&
    next.correctionMoves.length === 0
  ) {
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
  if (index <= snapshot.completedMoves + 2) return 'upcoming';
  return 'far';
}
