import { expect, it } from 'vitest';
import {
  inspectionLeft,
  inspectionPhase,
} from '../../src/core/timer/inspection';

it.each([
  [0, 'inspect', 1],
  [7999, 'inspect', 7001 / 15000],
  [8000, 'inspect-warn', 7000 / 15000],
  [12000, 'inspect-danger', 0.2],
  [15000, 'inspect-danger', 0],
  [17000, 'inspect-danger', 0],
] as const)('inspection indicator at %i ms', (ms, phase, left) => {
  expect(inspectionPhase(ms)).toBe(phase);
  expect(inspectionLeft(ms)).toBeCloseTo(left);
});
it('keeps penalties visible when 8/12 s warnings are off', () => {
  expect(inspectionPhase(12000, false)).toBe('inspect');
  expect(inspectionPhase(15000, false)).toBe('inspect-danger');
});
