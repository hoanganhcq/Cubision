import { expect, it, vi } from 'vitest';
import { TimerEngine } from '../../src/core/timer/timer-engine';
import { warningAt } from '../../src/core/timer/inspection';
import {
  ScrambleQueue,
  type ScrambleView,
} from '../../src/features/cube/scramble';
import {
  bestSingle,
  recordSolve,
  single,
  editPenalty,
} from '../../src/features/solves/practice-solve';
const down = {
  type: 'DOWN',
  input: 'space',
  source: 'KEYBOARD',
  inspection: true,
} as const;
const up = { type: 'UP', input: 'space' } as const;
function inspecting() {
  let now = 0,
    id = 0;
  const timer = new TimerEngine({ now: () => now }, () => String(++id));
  expect(timer.dispatch(down)).toMatchObject({
    state: 'INSPECTING',
    inspectingMs: 0,
  });
  expect(timer.dispatch(up).state).toBe('INSPECTING');
  return {
    timer,
    at: (ms: number) => {
      now = ms;
    },
  };
}
it('starts inspection on press and ignores repeat and the first release, even after a long press', () => {
  let now = 1234;
  const timer = new TimerEngine({ now: () => now }, () => 'attempt');
  expect(timer.dispatch(down).state).toBe('INSPECTING');
  now += 1500;
  timer.dispatch({ ...down, repeat: true });
  timer.dispatch(down);
  expect(timer.dispatch({ type: 'TICK' })).toMatchObject({
    state: 'INSPECTING',
    inspectingMs: 1500,
  });
  expect(timer.dispatch(up).state).toBe('INSPECTING');
  expect(timer.dispatch(down).state).toBe('HOLDING');
  now += 300;
  expect(timer.dispatch(up).state).toBe('RUNNING');
  now += 900;
  expect(timer.dispatch(down).result).toMatchObject({
    inspectionMs: 1800,
    durationMs: 900,
  });
  timer.dispatch(up);
  expect(timer.dispatch(down)).toMatchObject({
    state: 'INSPECTING',
    inspectingMs: 0,
    result: null,
  });
});
it.each([
  [14999, 'NONE'],
  [15001, 'PLUS2'],
  [17001, 'DNF'],
  [15000, 'PLUS2'],
  [16999, 'PLUS2'],
  [17000, 'DNF'],
  [24000, 'DNF'],
] as const)('inspection release at %i ms', (ms, penalty) => {
  const { timer, at } = inspecting();
  at(14000);
  timer.dispatch(down);
  at(ms - 1);
  expect(timer.dispatch({ type: 'TICK' })).toMatchObject({
    state: 'READY',
    inspectingMs: ms - 1,
  });
  at(ms);
  expect(timer.dispatch(up).state).toBe('RUNNING');
  at(ms + 1234.99);
  expect(timer.dispatch(down).result).toMatchObject({
    inspectionMs: ms,
    penalty,
    durationMs: ms + 1234.99 - ms,
  });
  timer.dispatch(up);
  timer.dispatch({ ...down, inspection: false });
  at(ms + 1600);
  timer.dispatch(up);
  at(ms + 1800);
  expect(timer.dispatch(down).result).toEqual({
    durationMs: 200,
    id: '2',
    source: 'KEYBOARD',
    interrupted: false,
    clockSource: 'DISPATCH',
  });
});
it('keeps original clock on short release, repeat, pointer cancellation and blur', () => {
  const { timer, at } = inspecting();
  at(500);
  expect(timer.dispatch({ ...down, repeat: true }).state).toBe('INSPECTING');
  timer.dispatch(down);
  at(699);
  expect(timer.dispatch(up).state).toBe('INSPECTING');
  timer.dispatch({ ...down, input: 'pointer:4', source: 'TOUCH' });
  expect(timer.dispatch({ type: 'CANCEL', input: 'pointer:4' }).state).toBe(
    'INSPECTING',
  );
  timer.dispatch(down);
  expect(timer.dispatch({ type: 'INTERRUPT' }).state).toBe('INSPECTING');
  at(16000);
  timer.dispatch(down);
  at(17000);
  timer.dispatch(up);
  expect(timer.dispatch(down)).toMatchObject({
    needsReview: true,
    result: { interrupted: true, inspectionMs: 17000, penalty: 'DNF' },
  });
});
it('cancel while holding does not start or create a result', () => {
  const { timer, at } = inspecting();
  timer.dispatch(down);
  at(19000);
  timer.dispatch({ type: 'CANCEL_INSPECTION' });
  expect(timer.dispatch(up)).toMatchObject({ state: 'IDLE', result: null });
});
it('warns at both thresholds', () =>
  expect([7999, 8000, 11999, 12000].map(warningAt)).toEqual([0, 8, 8, 12]));
it('manual edits preserve raw data and recompute best', () => {
  const first = recordSolve(
    {
      id: 'a',
      durationMs: 9999,
      inspectionMs: 15000,
      penalty: 'PLUS2',
      source: 'TOUCH',
      clockSource: 'DISPATCH',
      interrupted: false,
    },
    'U R',
    '2026-12-23T00:00:00Z',
  );
  const other = { ...first, id: 'b', durationMs: 8500 };
  expect(single(first)).toBe('11.99');
  expect(bestSingle([first, other])).toBe(1050);
  const changed = editPenalty(first, 'NONE');
  expect(changed).toMatchObject({
    scramble: 'U R',
    durationMs: 9999,
    inspectionMs: 15000,
    penaltyReason: 'MANUAL_OVERRIDE',
  });
  expect(bestSingle([changed, other])).toBe(999);
  const dnf = editPenalty(changed, 'DNF');
  expect(single(dnf)).toBe('DNF');
  expect(bestSingle([dnf])).toBeNull();
  expect(bestSingle([dnf, other])).toBe(1050);
});
it('buffers event 333, navigates and rejects late results after going back', async () => {
  const views: ScrambleView[] = [];
  let resolve!: (alg: string) => void;
  const pending = new Promise<string>((r) => (resolve = r));
  const generate = vi
    .fn()
    .mockResolvedValueOnce('R')
    .mockResolvedValueOnce('U')
    .mockReturnValueOnce(pending);
  const queue = new ScrambleQueue((v) => views.push(v), generate);
  await queue.next();
  expect(generate).toHaveBeenCalledWith('333');
  expect(generate).toHaveBeenCalledTimes(2);
  await queue.next();
  queue.previous();
  expect(views.at(-1)?.current).toBe('R');
  await queue.next();
  expect(views.at(-1)?.current).toBe('U');
  const late = queue.next();
  queue.previous();
  resolve('F');
  await late;
  expect(views.at(-1)?.current).toBe('U');
});
it('fails closed then retries; teardown drops late response', async () => {
  const publish = vi.fn();
  const queue = new ScrambleQueue(
    publish,
    vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue('R2'),
  );
  await queue.next();
  expect(publish).toHaveBeenLastCalledWith({
    current: null,
    status: 'error',
    canBack: false,
  });
  await queue.next();
  expect(publish).toHaveBeenLastCalledWith({
    current: 'R2',
    status: 'ready',
    canBack: false,
  });
  const late = queue.next();
  queue.destroy();
  publish.mockClear();
  await late;
  expect(publish).not.toHaveBeenCalled();
});
it('new request wins even if an older generation finishes later', async () => {
  let finish!: (alg: string) => void;
  const slow = new Promise<string>((resolve) => (finish = resolve));
  const publish = vi.fn();
  const queue = new ScrambleQueue(
    publish,
    vi.fn().mockReturnValueOnce(slow).mockResolvedValue('R2'),
  );
  const first = queue.next();
  await queue.next();
  finish('U2');
  await first;
  expect(publish).toHaveBeenLastCalledWith({
    current: 'R2',
    status: 'ready',
    canBack: false,
  });
});
