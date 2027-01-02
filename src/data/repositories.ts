import type { Point } from '../core/statistics';
import {
  initial,
  holds,
  HEX_COLOR_RE,
  type Preferences,
  Database,
  type Session,
  type Settings,
} from './database';
import type { Solve } from '../features/solves/practice-solve';
import {
  checkReconstruction,
  type Reconstruction,
} from '../core/cube/reconstruction';
const now = () => new Date().toISOString();
export class UnavailableSession extends Error {}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Dữ liệu không hợp lệ hoặc đã thay đổi ở tab khác.');
}
function defaults(activeSessionId: string): Settings {
  return {
    key: 'global',
    activeSessionId,
    selectedPuzzleType: '333',
    ...initial,
    revision: 1,
  };
}
function session(name = 'Luyện tập 3×3'): Session {
  name = name.trim();
  check(name && name.length <= 80);
  const date = now();
  return {
    id: crypto.randomUUID(),
    name,
    puzzleType: '333',
    createdAt: date,
    updatedAt: date,
    revision: 1,
    archivedAt: null,
  };
}
export class SettingsRepository {
  constructor(private db: Database) {}
  async load() {
    const saved = await this.db.settings.get('global');
    return saved && { ...initial, ...saved };
  }
  update(
    patch: Partial<Preferences & { activeSessionId: string }>,
    reset = false,
  ) {
    return this.db.transaction(
      'rw',
      this.db.sessions,
      this.db.settings,
      async () => {
        const old = await this.load();
        check(old);
        const next = {
          ...initial,
          ...(reset ? defaults(old.activeSessionId) : old),
          ...patch,
          revision: old.revision + 1,
        };
        check(
          (await this.db.sessions.get(next.activeSessionId))?.archivedAt ===
            null,
        );
        check(
          holds.includes(next.holdDurationMs) &&
            [0, 7, 30].includes(next.reminderDays) &&
            (next.precision === 2 || next.precision === 3) &&
            Number.isInteger(next.volume) &&
            next.volume >= 0 &&
            next.volume <= 100 &&
            Number.isInteger(next.scale) &&
            next.scale >= 70 &&
            next.scale <= 125 &&
            Number.isInteger(next.scrambleSize) &&
            next.scrambleSize >= 16 &&
            next.scrambleSize <= 32 &&
            (next.timerColor === null ||
              (typeof next.timerColor === 'string' &&
                HEX_COLOR_RE.test(next.timerColor))) &&
            (next.scrambleColor === null ||
              (typeof next.scrambleColor === 'string' &&
                HEX_COLOR_RE.test(next.scrambleColor))) &&
            (next.panelTransparency === null ||
              (Number.isInteger(next.panelTransparency) &&
                next.panelTransparency >= 0 &&
                next.panelTransparency <= 100)) &&
            typeof next.scrambleSound === 'boolean' &&
            typeof next.reconstruction === 'boolean' &&
            typeof next.reconstructionGyro === 'boolean' &&
            new Set(next.metrics).size === next.metrics.length &&
            next.metrics.every((n) => [3, 5, 12, 50, 100].includes(n)),
        );
        if (next.timerColor !== null)
          next.timerColor = next.timerColor.toLowerCase();
        if (next.scrambleColor !== null)
          next.scrambleColor = next.scrambleColor.toLowerCase();
        await this.db.settings.put(next);
        return next;
      },
    );
  }
  reset() {
    return this.update({}, true);
  }
}
export class SessionRepository {
  constructor(private db: Database) {}
  getById(id: string) {
    return this.db.sessions.get(id);
  }
  async list() {
    const items = await this.db.sessions.orderBy('createdAt').toArray();
    return items.sort((a, b) => (a.importRank ?? 0) - (b.importRank ?? 0));
  }
  initialize() {
    return this.db.transaction(
      'rw',
      this.db.sessions,
      this.db.settings,
      async () => {
        const existing = await this.db.settings.get('global');
        if (existing) {
          check(
            (await this.getById(existing.activeSessionId))?.archivedAt === null,
          );
          return { ...initial, ...existing };
        }
        let first = (await this.list()).find((s) => !s.archivedAt);
        if (!first) {
          first = session();
          await this.db.sessions.add(first);
        }
        const settings = defaults(first.id);
        await this.db.settings.add(settings);
        return settings;
      },
    );
  }
  createActive(name: string) {
    return this.db.transaction(
      'rw',
      this.db.sessions,
      this.db.settings,
      async () => {
        const created = await this.create(name);
        await new SettingsRepository(this.db).update({
          activeSessionId: created.id,
        });
        return created;
      },
    );
  }
  async create(name: string) {
    const s = session(name);
    await this.db.sessions.add(s);
    return s;
  }
  change(
    target: Session,
    action: 'rename' | 'archive' | 'restore' | 'delete',
    name = '',
  ) {
    const db = this.db;
    return db.transaction(
      'rw',
      [db.sessions, db.solves, db.settings, db.reconstructions],
      async () => {
        const s = await this.getById(target.id);
        check(s && s.revision === target.revision);
        const prefs = await db.settings.get('global');
        check(prefs);
        if (action === 'delete') {
          const solveIds = await db.solves
            .where('sessionId')
            .equals(s.id)
            .primaryKeys();
          await db.reconstructions.bulkDelete(solveIds);
          await db.solves.where('sessionId').equals(s.id).delete();
          await db.sessions.delete(s.id);
        } else {
          if (action === 'rename') {
            s.name = name.trim();
            check(s.name && s.name.length <= 80);
          } else s.archivedAt = action === 'archive' ? now() : null;
          await db.sessions.put({
            ...s,
            revision: s.revision + 1,
            updatedAt: now(),
          });
        }
        if (
          (action === 'delete' || action === 'archive') &&
          prefs.activeSessionId === s.id
        ) {
          const other =
            (await this.list()).find((item) => !item.archivedAt) ??
            (await this.create('Luyện tập 3×3'));
          await db.settings.put({
            ...prefs,
            activeSessionId: other.id,
            revision: prefs.revision + 1,
          });
        }
      },
    );
  }
}
export class SolveRepository {
  constructor(private db: Database) {}
  getById(id: string) {
    return this.db.solves.get(id);
  }
  private visible(id: string) {
    return this.db.solves
      .where('[sessionId+solvedAt+id]')
      .between([id, '', ''], [id, '~', '~']);
  }
  visit(id: string, accept: (point: Point) => void) {
    return this.visible(id).each(
      ({ deletedAt, id, sessionId, solvedAt, durationMs, penalty }) => {
        if (!deletedAt)
          accept({ id, sessionId, solvedAt, durationMs, penalty });
      },
    );
  }
  listBySession(id: string) {
    return this.visible(id)
      .toArray()
      .then((rows) => rows.filter((s) => !s.deletedAt));
  }
  countBySession(id: string) {
    return this.db.transaction('r', this.db.solves, async () => {
      const total = await this.db.solves.where('sessionId').equals(id).count();
      const deleted = await this.db.solves
        .where('[sessionId+deletedAt]')
        .between([id, ''], [id, '~'])
        .count();
      return total - deleted;
    });
  }
  getLatestBySession(id: string) {
    return this.visible(id)
      .reverse()
      .filter((s) => !s.deletedAt)
      .first();
  }
  getReconstruction(id: string) {
    return this.db.reconstructions.get(id);
  }
  create(s: Solve, reconstruction?: Reconstruction) {
    return this.write(s, 'create', reconstruction);
  }
  /** A reconstruction is only written with `create`, in the solve's transaction. */
  write(
    input: Solve,
    action: 'create' | 'edit' | 'delete' | 'undo',
    reconstruction?: Reconstruction,
  ) {
    const db = this.db;
    // An unusable reconstruction never blocks saving the solve itself.
    const linked =
      reconstruction &&
      action === 'create' &&
      reconstruction.solveId === input.id &&
      input.source === 'SMART_CUBE' &&
      checkReconstruction(reconstruction) === null
        ? reconstruction
        : undefined;
    const attach = async () => {
      if (linked && !(await db.reconstructions.get(input.id)))
        await db.reconstructions.add(linked);
    };
    return db.transaction(
      'rw',
      db.sessions,
      db.solves,
      db.reconstructions,
      async () => {
        const parent = await db.sessions.get(input.sessionId);
        if (action === 'create' && (!parent || parent.archivedAt))
          throw new UnavailableSession('Session no longer available');
        check(
          parent &&
            parent.archivedAt === null &&
            input.puzzleType === parent.puzzleType,
        );
        const old = await this.getById(input.id);
        let row = input;
        if (action === 'create') {
          check(
            input.id &&
              input.revision === 1 &&
              !input.deletedAt &&
              Number.isFinite(input.durationMs) &&
              input.durationMs >= 0 &&
              input.durationMs <= 86400000 &&
              Number.isFinite(Date.parse(input.solvedAt)),
          );
          check(
            input.inspectionMs === null ||
              (Number.isInteger(input.inspectionMs) &&
                input.inspectionMs >= 0 &&
                input.inspectionMs <= 86400000),
          );
          if (old) {
            check(JSON.stringify(old) === JSON.stringify(input));
            await attach();
            return old;
          }
        } else {
          check(
            old &&
              old.sessionId === input.sessionId &&
              old.revision === input.revision &&
              Boolean(old.deletedAt) === (action === 'undo'),
          );
          row = {
            ...old,
            revision: old.revision + 1,
            updatedAt: now(),
            deletedAt: action === 'delete' ? now() : null,
          };
          if (action === 'edit')
            row = {
              ...row,
              comment: input.comment,
              penalty: input.penalty,
              penaltyReason: input.penaltyReason,
            };
        }
        check(
          typeof row.comment === 'string' &&
            row.comment.length <= 2000 &&
            ['NONE', 'PLUS2', 'DNF'].includes(row.penalty),
        );
        await db.solves.put(row);
        if (action === 'create') await attach();
        await db.sessions.update(parent.id, {
          revision: parent.revision + 1,
          updatedAt: now(),
        });
        return row;
      },
    );
  }
}
export function repositories(db = new Database()) {
  return {
    databaseName: db.name,
    sessions: new SessionRepository(db),
    solves: new SolveRepository(db),
    settings: new SettingsRepository(db),
    close: () => db.close(),
  };
}
