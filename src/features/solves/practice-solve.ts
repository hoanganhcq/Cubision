import { score } from '../../core/statistics';
import type { ClockSource, TimerResult } from '../../core/timer/timer-engine';
import type { Penalty } from '../../core/timer/inspection';
import { formatDuration } from '../../core/timer/format-duration';
import { PUZZLE } from '../cube/scramble';

export interface PracticeSolve extends Omit<
  TimerResult,
  'penalty' | 'inspectionMs' | 'source' | 'clockSource'
> {
  readonly source: TimerResult['source'] | 'MANUAL' | 'CSTIMER';
  readonly clockSource: ClockSource | null;
  readonly solvedAt: string;
  readonly penalty: Penalty;
  readonly inspectionMs: number | null;
  readonly penaltyReason: 'NONE' | 'INSPECTION' | 'MANUAL_OVERRIDE';
  readonly scramble: string;
  readonly puzzleType: typeof PUZZLE;
  readonly orientation: 'U_WHITE_F_GREEN';
  readonly generator: string;
}
export function recordSolve(
  result: TimerResult,
  scramble: string,
  solvedAt: string,
): PracticeSolve {
  return {
    ...result,
    scramble,
    solvedAt,
    puzzleType: PUZZLE,
    orientation: 'U_WHITE_F_GREEN',
    generator: 'cubing@0.54.5',
    inspectionMs: result.inspectionMs ?? null,
    penalty: result.penalty ?? 'NONE',
    penaltyReason:
      result.penalty && result.penalty !== 'NONE' ? 'INSPECTION' : 'NONE',
  };
}
export function editPenalty(
  solve: PracticeSolve,
  penalty: Penalty,
): PracticeSolve {
  return penalty === solve.penalty
    ? solve
    : { ...solve, penalty, penaltyReason: 'MANUAL_OVERRIDE' };
}
export function scoreCs(solve: PracticeSolve) {
  const value = score(solve);
  return value === null ? null : value / 10;
}
export function single(solve: PracticeSolve) {
  const cs = scoreCs(solve);
  return cs === null ? 'DNF' : formatDuration(cs * 10);
}
export function bestSingle(solves: readonly PracticeSolve[]) {
  return solves.reduce<number | null>((best, s) => {
    const cs = scoreCs(s);
    return cs !== null && (best === null || cs < best) ? cs : best;
  }, null);
}
export function parseTime(value: string): number | null {
  const match = /^(?:(\d+):([0-5]\d)|(\d+))\.(\d{2,3})$/.exec(value.trim());
  if (!match) return null;
  const ms =
    (Number(match[1] ?? 0) * 60 + Number(match[2] ?? match[3])) * 1000 +
    Number(match[4]?.padEnd(3, '0'));
  return ms <= 86400000 ? ms : null;
}
export interface Solve extends PracticeSolve {
  sessionId: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  revision: number;
}
export function draft(
  result: PracticeSolve,
  sessionId: string,
  comment = '',
): Solve {
  return {
    ...result,
    sessionId,
    comment,
    createdAt: result.solvedAt,
    updatedAt: result.solvedAt,
    deletedAt: null,
    revision: 1,
  };
}
export function manual(
  durationMs: number,
  penalty: Penalty,
  scramble: string,
  comment: string,
  sessionId: string,
) {
  const solvedAt = new Date().toISOString();
  return draft(
    {
      id: crypto.randomUUID(),
      durationMs,
      solvedAt,
      penalty,
      penaltyReason: 'MANUAL_OVERRIDE',
      inspectionMs: null,
      source: 'MANUAL',
      clockSource: null,
      scramble,
      generator: scramble ? 'cubing@0.54.5' : '',
      orientation: 'U_WHITE_F_GREEN',
      puzzleType: PUZZLE,
      interrupted: false,
    },
    sessionId,
    comment,
  );
}
