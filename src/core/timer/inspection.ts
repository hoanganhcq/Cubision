export type Penalty = 'NONE' | 'PLUS2' | 'DNF';
export function inspectionPenalty(ms: number): Penalty {
  return ms >= 17000 ? 'DNF' : ms >= 15000 ? 'PLUS2' : 'NONE';
}
export function warningAt(ms: number): 0 | 8 | 12 {
  return ms >= 12000 ? 12 : ms >= 8000 ? 8 : 0;
}
