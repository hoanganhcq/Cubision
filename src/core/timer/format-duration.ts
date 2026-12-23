/** Display truncates to centiseconds. Raw duration is never modified. */
export function formatDuration(durationMs: number): string {
  const totalCs = Math.floor(Math.max(0, durationMs) / 10);
  const cs = String(totalCs % 100).padStart(2, '0');
  const totalSeconds = Math.floor(totalCs / 100);
  const seconds = totalSeconds % 60;
  if (totalSeconds < 60) return `${seconds}.${cs}`;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  if (totalSeconds < 3600)
    return `${minutes}:${String(seconds).padStart(2, '0')}.${cs}`;
  return `${Math.floor(totalSeconds / 3600)}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${cs}`;
}
