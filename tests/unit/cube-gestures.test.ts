import { describe, expect, it } from 'vitest';
import {
  CubeGestureDetector,
  GESTURE_COOLDOWN_MS,
  GESTURE_PAIR_WINDOW_MS,
} from '../../src/core/cube/cube-gestures';

describe('CubeGestureDetector', () => {
  it('triggers mapped actions on opposite quarter-turn pairs in either order', () => {
    const detector = new CubeGestureDetector();

    expect(detector.feed('U', 1000)).toMatchObject({
      kind: 'armed',
      armed: { face: 'U', action: 'NEXT', expectedMove: "U'" },
    });
    expect(detector.feed("U'", 1300)).toEqual({
      kind: 'triggered',
      action: 'NEXT',
      face: 'U',
    });

    // Reverse order also works after cooldown.
    expect(detector.feed("D'", 2000)).toMatchObject({
      kind: 'armed',
      armed: { face: 'D', action: 'DELETE', expectedMove: 'D' },
    });
    expect(detector.feed('D', 2200)).toEqual({
      kind: 'triggered',
      action: 'DELETE',
      face: 'D',
    });

    expect(detector.feed('R', 3000)).toMatchObject({ kind: 'armed' });
    expect(detector.feed("R'", 3200)).toEqual({
      kind: 'triggered',
      action: 'PLAY_PAUSE',
      face: 'R',
    });

    expect(detector.feed('L', 4000)).toMatchObject({ kind: 'armed' });
    expect(detector.feed("L'", 4200)).toEqual({
      kind: 'triggered',
      action: 'PLUS2',
      face: 'L',
    });

    expect(detector.feed('F', 5000)).toMatchObject({ kind: 'armed' });
    expect(detector.feed("F'", 5200)).toEqual({
      kind: 'triggered',
      action: 'DNF',
      face: 'F',
    });
  });

  it('ignores expired pairs, same-direction turns, unmapped faces and moves during cooldown', () => {
    const detector = new CubeGestureDetector();

    // Same direction re-arms instead of triggering.
    expect(detector.feed('U', 1000)).toMatchObject({ kind: 'armed' });
    expect(detector.feed('U', 1200)).toMatchObject({ kind: 'armed' });

    // Expired window re-arms instead of triggering.
    expect(
      detector.feed("U'", 1200 + GESTURE_PAIR_WINDOW_MS + 1),
    ).toMatchObject({ kind: 'armed', armed: { expectedMove: 'U' } });
    expect(detector.getPending(1200 + GESTURE_PAIR_WINDOW_MS * 3)).toBeNull();

    // Unmapped face B is ignored and clears pending.
    expect(detector.feed('U', 5000)).toMatchObject({ kind: 'armed' });
    expect(detector.feed('B', 5100)).toEqual({ kind: 'ignored' });
    expect(detector.feed("U'", 5200)).toMatchObject({ kind: 'armed' });

    // Trigger then verify cooldown suppresses immediate moves.
    expect(detector.feed('U', 5300)).toEqual({
      kind: 'triggered',
      action: 'NEXT',
      face: 'U',
    });
    expect(detector.feed('D', 5300 + GESTURE_COOLDOWN_MS - 10)).toEqual({
      kind: 'ignored',
    });
    expect(detector.feed('D', 5300 + GESTURE_COOLDOWN_MS)).toMatchObject({
      kind: 'armed',
      armed: { action: 'DELETE' },
    });
  });
});
