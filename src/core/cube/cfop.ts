import { SOLVED_FACELETS, type Face } from './smart-cube';

export interface CfopFrame {
  readonly facelets: string;
  readonly atMs: number;
}
export interface CfopResult {
  readonly crossFace: Face;
  readonly durationsMs: readonly number[];
  readonly recognitionMs: readonly (number | null)[];
  readonly steps: readonly CfopStep[];
}
export interface CfopStep {
  readonly turns: number;
  readonly label: string;
  readonly durationMs: number;
  readonly recognitionMs: number | null;
  readonly executionMs: number;
}
const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
const OPPOSITE = [3, 4, 5, 0, 1, 2] as const;
const EDGES = [
  [7, 19],
  [5, 10],
  [1, 46],
  [3, 37],
  [28, 25],
  [32, 16],
  [34, 52],
  [30, 43],
  [23, 12],
  [21, 41],
  [48, 14],
  [50, 39],
];
const CORNERS = [
  [8, 9, 20],
  [2, 45, 11],
  [0, 36, 47],
  [6, 18, 38],
  [29, 26, 15],
  [27, 44, 24],
  [33, 53, 42],
  [35, 17, 51],
];

/** Ordered state milestones, allowing algorithms to temporarily disturb earlier phases. */
export function analyzeCfop(
  frames: readonly CfopFrame[],
  startMs: number,
  stopMs: number,
): CfopResult | null {
  if (!frames.length || frames.at(-1)?.facelets !== SOLVED_FACELETS)
    return null;
  if (
    frames.some(
      (f, i) =>
        f.atMs < startMs ||
        f.atMs > stopMs ||
        (i > 0 && f.atMs < frames[i - 1]!.atMs),
    )
  )
    return null;
  let best: { face: Face; ends: number[] } | null = null;
  for (const [faceIndex, face] of FACES.entries()) {
    const lastFace = OPPOSITE[faceIndex]!;
    const cross = EDGES.filter((piece) =>
      piece.some((i) => Math.floor(i / 9) === faceIndex),
    ).flat();
    const firstTwo = [...EDGES, ...CORNERS]
      .filter((piece) => !piece.some((i) => Math.floor(i / 9) === lastFace))
      .flat();
    const predicates = [
      (s: string) => cross.every((i) => s[i] === SOLVED_FACELETS[i]),
      (s: string) => firstTwo.every((i) => s[i] === SOLVED_FACELETS[i]),
      (s: string) =>
        firstTwo.every((i) => s[i] === SOLVED_FACELETS[i]) &&
        Array.from({ length: 9 }, (_, i) => lastFace * 9 + i).every(
          (i) => s[i] === FACES[lastFace],
        ),
    ];
    let index = 0;
    const ends = predicates.map((predicate) => {
      while (index < frames.length - 1 && !predicate(frames[index]!.facelets))
        index++;
      return frames[index]!.atMs;
    });
    if (
      !best ||
      ends[0]! < best.ends[0]! ||
      (ends[0] === best.ends[0] && ends[1]! < best.ends[1]!) ||
      (ends[0] === best.ends[0] &&
        ends[1] === best.ends[1] &&
        ends[2]! < best.ends[2]!)
    )
      best = { face, ends };
  }
  if (!best) return null;
  const boundaries = [startMs, ...best.ends, stopMs];
  const crossIndex = FACES.indexOf(best.face);
  const crossEndIndex = frames.findIndex((f) => f.atMs === best.ends[0]);
  const f2lEndIndex = frames.findIndex((f) => f.atMs === best.ends[1]);
  const pairs = CORNERS.filter((corner) =>
    corner.some((i) => Math.floor(i / 9) === crossIndex),
  )
    .map((corner) => {
      const sides = corner
        .map((i) => Math.floor(i / 9))
        .filter((face) => face !== crossIndex);
      const edge = EDGES.find((piece) =>
        sides.every((face) => piece.some((i) => Math.floor(i / 9) === face)),
      )!;
      const stickers = [...corner, ...edge];
      let index = crossEndIndex;
      while (
        index < f2lEndIndex &&
        !stickers.every(
          (i) => frames[index]!.facelets[i] === SOLVED_FACELETS[i],
        )
      )
        index++;
      return { index, slot: sides.map((i) => FACES[i]).join('') };
    })
    .sort((a, b) => a.index - b.index);
  const steps: CfopStep[] = [];
  const addStep = (
    label: string,
    start: number,
    end: number,
    cross = false,
  ) => {
    const durationMs = Math.max(0, end - start);
    // First gap after a milestone is only a pause proxy, not cognitive measurement.
    const nextMove = frames.find((f) => f.atMs > start && f.atMs <= end);
    const recognitionMs = cross
      ? null
      : durationMs === 0
        ? 0
        : nextMove
          ? nextMove.atMs - start
          : null;
    steps.push({
      turns: frames
        .slice(1)
        .filter(
          (frame) =>
            (frame.atMs > start || (cross && frame.atMs === start)) &&
            frame.atMs <= end,
        ).length,
      label,
      durationMs,
      recognitionMs,
      executionMs: durationMs - (recognitionMs ?? 0),
    });
  };
  addStep('Cross', startMs, best.ends[0]!, true);
  let pairStart = best.ends[0]!;
  pairs.forEach((pair, i) => {
    const end = frames[pair.index]!.atMs;
    addStep(`F2L ${i + 1} · ${pair.slot}`, pairStart, end);
    pairStart = end;
  });
  addStep('OLL', best.ends[1]!, best.ends[2]!);
  addStep('PLL', best.ends[2]!, stopMs);
  return {
    crossFace: best.face,
    durationsMs: boundaries.slice(1).map((end, i) => end - boundaries[i]!),
    recognitionMs: [
      null,
      steps
        .slice(1, 5)
        .reduce((sum, step) => sum + (step.recognitionMs ?? 0), 0),
      steps[5]!.recognitionMs,
      steps[6]!.recognitionMs,
    ],
    steps,
  };
}
