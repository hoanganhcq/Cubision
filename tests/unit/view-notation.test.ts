import { describe, expect, it } from 'vitest';
import {
  applyRotations,
  rotationBetween,
  snapOrientation,
  STANDARD_ORIENTATION,
  toColorMove,
  toViewMove,
  viewNotation,
} from '../../src/core/cube/view-notation';
import {
  encodeQuaternion,
  type Reconstruction,
} from '../../src/core/cube/reconstruction';
import {
  applyAlgToFacelets,
  SOLVED_FACELETS,
  type CubeQuaternion,
} from '../../src/core/cube/smart-cube';

const axisAngle = (
  [x, y, z]: [number, number, number],
  deg: number,
): CubeQuaternion => {
  const h = (deg * Math.PI) / 360;
  return {
    x: x * Math.sin(h),
    y: y * Math.sin(h),
    z: z * Math.sin(h),
    w: Math.cos(h),
  };
};
const ID: CubeQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const Z2 = axisAngle([0, 0, 1], 180); // yellow up, green still in front
const Y_CCW = axisAngle([0, 1, 0], 90); // green turned to the right: a y' grip

function record(
  moves: string[],
  samples: [number, CubeQuaternion][],
): Reconstruction {
  const inverse = [...moves]
    .reverse()
    .map((m) => (m.endsWith("'") ? m[0]! : m.endsWith('2') ? m : m + "'"))
    .join(' ');
  return {
    solveId: 's',
    version: 1,
    createdAt: '2026-12-30T10:00:00.000Z',
    startFacelets: applyAlgToFacelets(SOLVED_FACELETS, inverse),
    moves,
    moveTimesMs: moves.map((_, i) => 100 + i * 200),
    endMs: 100 + moves.length * 200,
    gyroStatus: 'RECORDED',
    gyro: {
      timesMs: samples.map(([t]) => t),
      quats: samples.flatMap(([, q]) => encodeQuaternion(q)),
    },
  };
}

describe('grip snapping', () => {
  it('identity is the standard grip and keeps colour notation', () => {
    const o = snapOrientation(ID);
    expect(o).toEqual(STANDARD_ORIENTATION);
    expect(toViewMove("R'", o)).toBe("R'");
  });

  it('yellow-up grip renames D turns to U and R to L', () => {
    const o = snapOrientation(Z2);
    expect(toViewMove("D'", o)).toBe("U'");
    expect(toViewMove('R', o)).toBe('L');
    expect(toViewMove('F2', o)).toBe('F2');
    expect(toColorMove("U'", o)).toBe("D'");
    expect(rotationBetween(STANDARD_ORIENTATION, o)).toEqual(['z2']);
  });

  it('turning the cube with green to the right is a y rotation', () => {
    const o = snapOrientation(Y_CCW);
    const tokens = rotationBetween(STANDARD_ORIENTATION, o);
    expect(tokens).toEqual(["y'"]);
    expect(applyRotations(STANDARD_ORIENTATION, tokens)).toEqual(o);
    // Green (F) now sits on the right.
    expect(toViewMove('F', o)).toBe('R');
  });

  it('holds the grip near 45° instead of flickering', () => {
    const start = snapOrientation(ID);
    expect(snapOrientation(axisAngle([0, 1, 0], 50), start)).toBe(start);
    expect(snapOrientation(axisAngle([0, 1, 0], 75), start)).not.toBe(start);
  });

  it('round-trips every one of the 24 grips', () => {
    const grips = new Set<string>();
    for (const x of [0, 90, 180, 270])
      for (const y of [0, 90, 180, 270])
        for (const z of [0, 90, 180, 270]) {
          const qx = axisAngle([1, 0, 0], x);
          const qy = axisAngle([0, 1, 0], y);
          const qz = axisAngle([0, 0, 1], z);
          const mul = (a: CubeQuaternion, b: CubeQuaternion) => ({
            x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
            y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
            z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
            w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
          });
          const o = snapOrientation(mul(mul(qz, qy), qx));
          grips.add(JSON.stringify(o));
          const tokens = rotationBetween(STANDARD_ORIENTATION, o);
          expect(tokens.length).toBeLessThanOrEqual(2);
          expect(applyRotations(STANDARD_ORIENTATION, tokens)).toEqual(o);
          for (const m of ['U', "R'", 'F2', 'D', "L'", 'B'])
            expect(toColorMove(toViewMove(m, o), o)).toBe(m);
        }
    expect(grips.size).toBe(24);
  });
});

describe('viewNotation', () => {
  it('returns null without gyro so colour notation is kept', () => {
    expect(
      viewNotation({ ...record(['R'], [[0, ID]]), gyro: null }),
    ).toBeNull();
  });

  it('adds the initial grip and rotations between moves', () => {
    // Yellow up for the first two moves, then the player turns the cube (y').
    const r = record(
      ['D', "D'", 'F', 'R'],
      [
        [0, Z2],
        [300, Z2],
        [400, { ...multiply(Y_CCW, Z2) }],
        [900, { ...multiply(Y_CCW, Z2) }],
      ],
    );
    const v = viewNotation(r)!;
    expect(v.rotationsBefore[0]).toEqual(['z2']);
    expect(v.moves.slice(0, 2)).toEqual(['U', "U'"]);
    expect(v.rotationsBefore[1]).toEqual([]);
    expect(v.rotationsBefore[2]).toEqual(["y'"]);
    expect(v.rotationCount).toBe(1);
    // Inverse: colour moves are recovered from what the player saw.
    v.moves.forEach((m, i) =>
      expect(toColorMove(m, v.orientations[i]!)).toBe(r.moves[i]),
    );
  });
});

function multiply(a: CubeQuaternion, b: CubeQuaternion): CubeQuaternion {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}
