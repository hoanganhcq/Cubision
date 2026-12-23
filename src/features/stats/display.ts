import { formatDuration } from '../../core/timer/format-duration';
import type { Score } from '../../core/statistics';
export const display = (ms: Score) =>
  ms === undefined ? '—' : ms === null ? 'DNF' : formatDuration(ms);
export const percent = (rate: number | undefined) =>
  rate === undefined ? '—' : (rate * 100).toFixed(1) + '%';
