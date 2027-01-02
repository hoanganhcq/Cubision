import { t } from '../ui/i18n.svelte';
import { Series, Statistics, label, type RecordPB } from '../core/statistics';
import { formatDuration } from '../core/timer/format-duration';
import { repositories, UnavailableSession } from '../data/repositories';
import {
  initial,
  type Preferences,
  type Session,
  type Settings,
} from '../data/database';
import type { Solve } from './solves/practice-solve';
import type { Reconstruction } from '../core/cube/reconstruction';
export class Practice {
  stats = $state.raw(new Statistics());
  notice = $state('');
  pbWins = $state.raw<readonly number[]>([]);
  freshSolveId = $state('');
  private noticeTimer?: ReturnType<typeof setTimeout>;
  private freshTimer?: ReturnType<typeof setTimeout>;
  readSolve(id: string) {
    return this.repo.solves.getById(id);
  }
  readReconstruction(id: string) {
    return this.repo.solves.getReconstruction(id);
  }
  async otherRecords() {
    const results: RecordPB[] = [];
    for (const session of this.sessions) {
      if (session.id === this.current?.id) continue;
      const stats = new Statistics();
      await this.repo.solves.visit(session.id, (row) => stats.append(row));
      for (const series of stats.series)
        if (series.best) results.push({ ...series.best });
    }
    return results;
  }
  prefs = $state.raw<Settings>();
  get options(): Preferences {
    return this.prefs ?? initial;
  }
  sessions = $state.raw<(Session & { count: number })[]>([]);
  solves = $state.raw<Solve[]>([]);
  busy = $state(false);
  error = $state('');
  undo = $state.raw<Solve>();
  private expires = 0;
  private timeout?: ReturnType<typeof setTimeout>;
  private retryJob: (() => Promise<void>) | undefined;
  constructor(private repo = repositories()) {}
  private channel?: BroadcastChannel;
  remoteChange = $state(false);
  recover = $state<(() => Promise<void>) | undefined>();
  watchChanges() {
    if (typeof BroadcastChannel === 'undefined') return;
    this.channel = new BroadcastChannel(
      'cubision:committed:' + this.databaseName,
    );
    this.channel.onmessage = () => {
      this.remoteChange = true;
    };
  }
  notifyCommit() {
    this.channel?.postMessage('changed');
  }
  get databaseName() {
    return this.repo.databaseName;
  }
  get current() {
    return this.sessions.find((s) => s.id === this.prefs?.activeSessionId);
  }
  async run(job: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      await job();
      this.retryJob = undefined;
    } catch (error) {
      this.retryJob = job;
      this.error = String(error).includes('Quota')
        ? t('Device storage is full.')
        : t('Could not read or save data.');
    } finally {
      this.busy = false;
    }
  }
  retry() {
    if (this.retryJob) void this.run(this.retryJob);
  }
  async load() {
    const prefs = await this.repo.sessions.initialize();
    const sessions = await this.repo.sessions.list();
    const counts = await Promise.all(
      sessions.map(async (s) => ({
        ...s,
        count: await this.repo.solves.countBySession(s.id),
      })),
    );
    const solves = await this.repo.solves.listBySession(prefs.activeSessionId);
    this.undo = undefined;
    this.sessions = counts;
    this.stats = new Statistics(solves);
    this.notice = '';
    this.pbWins = [];
    this.freshSolveId = '';
    this.solves = solves;
    this.prefs = prefs;
  }
  change(job: (repo: ReturnType<typeof repositories>) => Promise<unknown>) {
    let committed = false;
    return this.run(async () => {
      if (!committed) {
        await job(this.repo);
        this.notifyCommit();
        committed = true;
      }
      await this.load();
    });
  }
  preferences(patch: Partial<Preferences>, reset = false) {
    return this.run(async () => {
      const saved = await this.repo.settings.update(patch, reset);
      this.notifyCommit();
      this.prefs = {
        ...saved,
        activeSessionId: this.prefs?.activeSessionId ?? saved.activeSessionId,
      };
    });
  }
  save(
    input: Solve,
    action: 'create' | 'edit' | 'delete' | 'undo',
    after?: () => void,
    reconstruction?: Reconstruction,
  ) {
    return this.run(async () => {
      let row: Solve;
      try {
        row = await this.repo.solves.write(input, action, reconstruction);
      } catch (error) {
        if (error instanceof UnavailableSession) {
          this.recover = () => {
            let replacement: Solve | undefined;
            return this.run(async () => {
              const prefs = await this.repo.sessions.initialize();
              replacement ??= { ...input, sessionId: prefs.activeSessionId };
              await this.repo.solves.create(
                replacement,
                reconstruction && {
                  ...reconstruction,
                  solveId: replacement.id,
                },
              );
              this.notifyCommit();
              await this.load();
              this.recover = undefined;
              after?.();
            });
          };
        }
        throw error;
      }
      this.recover = undefined;
      this.notifyCommit();
      const list = this.solves.filter((s) => s.id !== row.id);
      if (!row.deletedAt) list.push(row);
      if (
        action === 'undo' ||
        action === 'edit' ||
        (list.at(-2)?.solvedAt ?? '') >= row.solvedAt
      )
        list.sort(
          (a, b) =>
            a.solvedAt.localeCompare(b.solvedAt) || a.id.localeCompare(b.id),
        );
      const old = this.stats.series.map((s) => s.best?.ms);
      if (action === 'create' && list.at(-1) === row) {
        this.stats.series = this.stats.series.map((series) =>
          Object.assign(new Series(series.n), series),
        );
        this.stats.append(row);
        this.stats = Object.assign(new Statistics(), this.stats);
      } else this.stats = new Statistics(list);
      this.notice = '';
      this.pbWins = [];
      if (action === 'create' || action === 'undo') {
        this.freshSolveId = row.id;
        clearTimeout(this.freshTimer);
        this.freshTimer = setTimeout(() => {
          if (this.freshSolveId === row.id) this.freshSolveId = '';
        }, 900);
      }
      if (action === 'create') {
        const wonSizes: number[] = [];
        const wins = this.stats.series.flatMap((s, i) => {
          const pb = s.best,
            prev = old[i];
          if (
            pb &&
            pb.end.id === row.id &&
            (prev === undefined || pb.ms < prev)
          ) {
            wonSizes.push(s.n);
            return [
              label(s.n) +
                ' ' +
                formatDuration(pb.ms) +
                (prev === undefined
                  ? ''
                  : ' (−' + formatDuration(prev - pb.ms) + ')'),
            ];
          }
          return [];
        });
        if (this.options.pb && wins.length) {
          this.notice = t('Session PB') + ' · ' + wins.join(' · ');
          this.pbWins = wonSizes;
          clearTimeout(this.noticeTimer);
          this.noticeTimer = setTimeout(() => {
            this.notice = '';
            this.pbWins = [];
          }, 4000);
        }
      }
      this.solves = list;
      this.sessions = this.sessions.map((s) =>
        s.id === row.sessionId
          ? { ...s, count: list.length, revision: s.revision + 1 }
          : s,
      );
      if (action === 'delete') {
        this.undo = row;
        this.expires = performance.now() + 10000;
        clearTimeout(this.timeout);
        this.timeout = setTimeout(() => {
          this.undo = undefined;
        }, 10000);
      }
      if (action === 'undo') this.undo = undefined;
      after?.();
    });
  }
  restore() {
    if (this.undo && performance.now() < this.expires)
      void this.save(this.undo, 'undo');
  }
  destroy() {
    clearTimeout(this.timeout);
    clearTimeout(this.noticeTimer);
    clearTimeout(this.freshTimer);
    this.channel?.close();
    this.repo.close();
  }
}
