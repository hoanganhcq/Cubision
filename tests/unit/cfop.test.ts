import { describe, expect, it } from 'vitest';
import { analyzeCfop } from '../../src/core/cube/cfop';
import {
  applyAlgToFacelets,
  SOLVED_FACELETS,
} from '../../src/core/cube/smart-cube';

describe('CFOP stable phase analysis', () => {
  it('keeps F2L/OLL completed when a PLL algorithm temporarily breaks the cross', () => {
    const pll = "R U R' U' R' F R2 U' R' U' R U R' F'";
    const inverse = pll
      .split(' ')
      .reverse()
      .map((move) =>
        move.endsWith('2')
          ? move
          : move.endsWith("'")
            ? move.slice(0, -1)
            : move + "'",
      )
      .join(' ');
    let state = applyAlgToFacelets(SOLVED_FACELETS, inverse);
    const frames = [{ facelets: state, atMs: 0 }];
    pll.split(' ').forEach((move, i) => {
      state = applyAlgToFacelets(state, move);
      frames.push({ facelets: state, atMs: (i + 1) * 100 });
    });
    expect(state).toBe(SOLVED_FACELETS);
    const result = analyzeCfop(frames, 0, 1400);
    expect(result?.crossFace).toBe('D');
    expect(result?.durationsMs).toEqual([0, 0, 0, 1400]);
    expect(result?.steps).toHaveLength(7);
    expect(
      result?.steps.slice(1, 5).every((step) => step.durationMs === 0),
    ).toBe(true);
    expect(result?.recognitionMs).toEqual([null, 0, 0, 100]);
    expect(result?.steps.at(-1)?.executionMs).toBe(1300);
    expect(result?.steps.at(-1)?.turns).toBe(14);
    expect(result?.steps.reduce((sum, step) => sum + step.durationMs, 0)).toBe(
      1400,
    );
  });
  it('recognizes an already-oriented last layer and attributes AUF to PLL', () => {
    const result = analyzeCfop(
      [
        { facelets: applyAlgToFacelets(SOLVED_FACELETS, 'U'), atMs: 10 },
        { facelets: SOLVED_FACELETS, atMs: 1010 },
      ],
      10,
      1010,
    );
    expect(result?.crossFace).toBe('D');
    expect(result?.durationsMs).toEqual([0, 0, 0, 1000]);
    expect(result?.steps[0]?.recognitionMs).toBeNull();
    expect(result?.steps.at(-1)?.recognitionMs).toBe(1000);
  });
  it('does not invent splits for incomplete or nonmonotonic streams', () => {
    expect(analyzeCfop([], 0, 100)).toBeNull();
    expect(
      analyzeCfop([{ facelets: SOLVED_FACELETS, atMs: 200 }], 0, 100),
    ).toBeNull();
    expect(
      analyzeCfop(
        [{ facelets: applyAlgToFacelets(SOLVED_FACELETS, 'R'), atMs: 100 }],
        0,
        100,
      ),
    ).toBeNull();
  });
});
