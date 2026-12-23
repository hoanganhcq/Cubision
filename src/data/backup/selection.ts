import type { Choice, Mapping } from './cstimer';
import { convert } from './cstimer';
import type { readImport } from './detect';
import { validate, type Backup } from './schema';
export type Loaded = Awaited<ReturnType<typeof readImport>>;
export function importChoices(source: Loaded): Choice[] {
  if (source.format === 'CSTIMER_JSON')
    return source.choices.map((entry) => {
      const { rows, ...choice } = entry;
      void rows;
      return choice;
    });
  const choices = source.backup.sessions.map((s, i): Choice => ({
    key: s.id,
    name: s.name,
    event: '333',
    support: 'yes',
    rank: i + 1,
    count: 0,
    invalid: 0,
    errors: [],
    bestMs: null,
    from: '',
    to: '',
  }));
  const byId = new Map(choices.map((choice) => [choice.key, choice]));
  for (const row of source.backup.solves) {
    const choice = byId.get(row.sessionId);
    if (!choice || row.deletedAt) continue;
    choice.count++;
    if (!choice.from || choice.from > row.solvedAt) choice.from = row.solvedAt;
    if (choice.to < row.solvedAt) choice.to = row.solvedAt;
    if (row.penalty !== 'DNF') {
      const ms = row.durationMs + (row.penalty === 'PLUS2' ? 2000 : 0);
      choice.bestMs = Math.min(choice.bestMs ?? Infinity, ms);
    }
  }
  return choices;
}
export async function selectBackup(
  source: Loaded,
  mappings: Mapping[],
): Promise<Backup> {
  if (
    !mappings.length ||
    new Set(mappings.map((m) => m.key)).size !== mappings.length
  )
    throw Error('selection');
  if (source.format === 'CSTIMER_JSON')
    return convert(source.choices, mappings);
  const names = new Map(mappings.map((m) => [m.key, m.name.trim()]));
  if (mappings.some((m) => !source.backup.sessions.some((s) => s.id === m.key)))
    throw Error('selection');
  const sessions = source.backup.sessions
    .filter((s) => names.has(s.id))
    .map((s) => ({ ...s, name: names.get(s.id)! }));
  const solves = source.backup.solves.filter((s) => names.has(s.sessionId));
  const all = sessions.length === source.backup.sessions.length;
  return validate({
    ...source.backup,
    scope: all ? source.backup.scope : 'selected',
    settings: all ? source.backup.settings : null,
    sessions,
    solves,
    counts: { sessions: sessions.length, solves: solves.length },
  });
}
