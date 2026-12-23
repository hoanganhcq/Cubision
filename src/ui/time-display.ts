import type { Preferences } from '../data/database';
import { formatDuration } from '../core/timer/format-duration';
export function timerText(
  ms: number,
  options: Pick<Preferences, 'precision' | 'mode'>,
  running: boolean,
) {
  const mode = running ? options.mode : 'full';
  if (mode === 'hidden') return '—';
  const time = formatDuration(ms);
  if (mode === 'seconds') return time.slice(0, -3);
  if (mode === 'tenths') return time.slice(0, -1);
  return options.precision === 3 ? time + Math.floor(ms % 10) : time;
}
