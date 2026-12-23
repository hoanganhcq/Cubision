import type { Snapshot } from './schema';
import { compareSolves } from './export';
function equal<T extends { id: string }>(a: T, b: T) {
  return (
    Object.keys(a).length === Object.keys(b).length &&
    (Object.keys(a) as (keyof T)[]).every((k) => a[k] === b[k])
  );
}
// Rows are flat and read in primary-key order. A restore can reuse a revision.
export function unchanged(previous: Snapshot, current: Snapshot) {
  function sameRows<T extends { id: string }>(a: T[], b: T[]) {
    return a.length === b.length && a.every((row, i) => equal(row, b[i]!));
  }
  return (
    JSON.stringify(previous.settings) === JSON.stringify(current.settings) &&
    sameRows(previous.sessions, current.sessions) &&
    sameRows(previous.solves, current.solves)
  );
}
export function compare(local: Snapshot, incoming: Snapshot) {
  let duplicates = 0,
    conflicts = 0;
  const examples: string[] = [];
  function missing<T extends { id: string }>(existing: T[], rows: T[]) {
    const index = new Map(existing.map((s) => [s.id, s]));
    return rows.filter((s) => {
      const old = index.get(s.id);
      if (!old) return true;
      if (equal(old, s)) duplicates++;
      else {
        conflicts++;
        if (examples.length < 8)
          examples.push('name' in s ? String(s.name) + ' · ' + s.id : s.id);
      }
      return false;
    });
  }
  const sessions = missing(local.sessions, incoming.sessions);
  const solves = missing(local.solves, incoming.solves);
  return { sessions, solves, duplicates, conflicts, examples };
}
export function clone(data: Snapshot) {
  const ids = new Map<string, string>();
  const sessions = data.sessions.map((s) => {
    const id = crypto.randomUUID();
    ids.set(s.id, id);
    return { ...s, id, revision: 1 };
  });
  const ordered = [...data.solves].sort(compareSolves);
  const fresh = ordered.map(() => crypto.randomUUID()).sort();
  const solves = ordered.map((s, i) => ({
    ...s,
    sessionId: ids.get(s.sessionId)!,
    id: fresh[i]!,
    revision: 1,
  }));
  return { sessions, solves };
}
