import { z } from 'zod';
import {
  checkReconstruction,
  MAX_GYRO_SAMPLES,
  MAX_RECONSTRUCTION_MOVES,
  RECONSTRUCTION_VERSION,
  type Reconstruction,
} from '../../core/cube/reconstruction';

const id = z.uuid().regex(/^[0-9a-f-]+$/);
const int = z.int().min(0);
const record = z.strictObject({
  solveId: id,
  version: z.literal(RECONSTRUCTION_VERSION),
  createdAt: z.iso
    .datetime({ precision: 3 })
    .refine((v) => new Date(v).toISOString() === v),
  startFacelets: z.string().regex(/^[URFDLB]{54}$/),
  moves: z.array(z.string().max(2)).max(MAX_RECONSTRUCTION_MOVES),
  moveTimesMs: z.array(int).max(MAX_RECONSTRUCTION_MOVES),
  endMs: int,
  gyroStatus: z.enum(['RECORDED', 'OFF', 'UNSUPPORTED']),
  gyro: z
    .strictObject({
      timesMs: z.array(int).max(MAX_GYRO_SAMPLES),
      quats: z.array(z.int()).max(MAX_GYRO_SAMPLES * 4),
    })
    .nullable(),
});

/** Zod shape plus the replay-to-solved check; returns the first failing path. */
export function parseReconstruction(
  value: unknown,
): { ok: true; value: Reconstruction } | { ok: false; path: string } {
  const r = record.safeParse(value);
  if (!r.success)
    return { ok: false, path: r.error.issues[0]?.path.join('.') ?? '' };
  const problem = checkReconstruction(r.data);
  return problem ? { ok: false, path: problem } : { ok: true, value: r.data };
}
