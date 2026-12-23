import { expect, it } from 'vitest';
import { timerText } from '../../src/ui/time-display';
import { initial } from '../../src/data/database';
it('running update modes affect rendering only', () => {
  for (const [mode, expected] of [
    ['full', '1:23.456'],
    ['tenths', '1:23.4'],
    ['seconds', '1:23'],
    ['hidden', '—'],
  ] as const) {
    const options = { ...initial, precision: 3, mode } as const;
    expect(timerText(83456, options, true)).toBe(expected);
    expect(timerText(83456, options, false)).toBe('1:23.456');
  }
  expect(timerText(3600019, initial, false)).toBe('1:00:00.01');
});
