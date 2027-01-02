export type Penalty = 'NONE' | 'PLUS2' | 'DNF';
export function inspectionPenalty(ms: number): Penalty {
  return ms >= 17000 ? 'DNF' : ms >= 15000 ? 'PLUS2' : 'NONE';
}
export function warningAt(ms: number): 0 | 8 | 12 {
  return ms >= 12000 ? 12 : ms >= 8000 ? 8 : 0;
}
/** Share of the 15 s left, for a draining indicator. */
export function inspectionLeft(ms: number): number {
  return Math.max(0, Math.min(1, 1 - ms / 15000));
}
export function inspectionPhase(
  ms: number,
  warnings = true,
): 'inspect' | 'inspect-warn' | 'inspect-danger' {
  const warning = warnings ? warningAt(ms) : 0;
  return inspectionPenalty(ms) !== 'NONE' || warning === 12
    ? 'inspect-danger'
    : warning === 8
      ? 'inspect-warn'
      : 'inspect';
}
