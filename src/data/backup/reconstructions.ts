import { z } from 'zod';
import {
  withoutGyro,
  type Reconstruction,
} from '../../core/cube/reconstruction';
import type { Database } from '../database';
import { MAX_BYTES, MAX_SOLVES, object, parse } from './schema';
import { parseReconstruction } from './reconstruction-schema';

export const RECONSTRUCTION_FILE_FORMAT = 'cubision-reconstructions';
const date = z.iso
  .datetime({ precision: 3 })
  .refine((v) => new Date(v).toISOString() === v);

/** Records for `ids`, read one at a time so gyro streams are not all held. */
export async function readReconstructions(
  db: Database,
  ids: ReadonlySet<string>,
  gyro: boolean,
) {
  const rows: Reconstruction[] = [];
  await db.reconstructions.each((r) => {
    if (ids.has(r.solveId)) rows.push(gyro ? r : withoutGyro(r));
  });
  return rows;
}

function sameMoves(a: Reconstruction, b: Reconstruction) {
  return (
    a.startFacelets === b.startFacelets &&
    a.endMs === b.endMs &&
    a.moves.join(' ') === b.moves.join(' ') &&
    a.moveTimesMs.join() === b.moveTimesMs.join()
  );
}

export interface ReconstructionMerge {
  added: number;
  /** Local copies without gyro that gained the gyro stream. */
  upgraded: number;
  /** Already present locally (local wins) or differing from local. */
  skipped: number;
  /** No solve with this ID exists locally. */
  orphans: number;
}

/**
 * Must run inside a transaction covering `solves` and `reconstructions`.
 * Local data wins; the only overwrite is adding gyro to an identical record.
 */
export async function mergeReconstructions(
  db: Database,
  items: readonly Reconstruction[],
  dryRun = false,
): Promise<ReconstructionMerge> {
  const result = { added: 0, upgraded: 0, skipped: 0, orphans: 0 };
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.solveId)) {
      result.skipped++;
      continue;
    }
    seen.add(item.solveId);
    if (!(await db.solves.get(item.solveId))) {
      result.orphans++;
      continue;
    }
    const local = await db.reconstructions.get(item.solveId);
    if (!local) {
      result.added++;
      if (!dryRun) await db.reconstructions.add(item);
    } else if (!local.gyro && item.gyro && sameMoves(local, item)) {
      result.upgraded++;
      if (!dryRun) await db.reconstructions.put(item);
    } else result.skipped++;
  }
  return result;
}

export interface ReconstructionFile {
  format: typeof RECONSTRUCTION_FILE_FORMAT;
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  count: number;
  items: Reconstruction[];
}
const envelope = z.strictObject({
  format: z.literal(RECONSTRUCTION_FILE_FORMAT),
  schemaVersion: z.literal(1),
  appVersion: z.string().min(1).max(100),
  exportedAt: date,
  count: z.int().nonnegative(),
  items: z.array(z.unknown()).max(MAX_SOLVES),
});

export function validateReconstructionFile(data: unknown): ReconstructionFile {
  if (object(data) && data.schemaVersion !== 1) throw Error('version');
  const parsed = envelope.safeParse(data);
  if (!parsed.success)
    throw Error('schema:' + parsed.error.issues[0]?.path.join('.'));
  const f = parsed.data;
  if (f.count !== f.items.length) throw Error('counts');
  const items: Reconstruction[] = [];
  let errors = 0,
    first = '';
  for (const [i, v] of f.items.entries()) {
    const r = parseReconstruction(v);
    if (r.ok) items.push(r.value);
    else {
      errors++;
      first ||= 'items.' + i + '.' + r.path;
    }
  }
  if (errors)
    throw Error('records:' + first + ':' + errors + ':' + items.length);
  return { ...f, items };
}

export function isGzip(bytes: Uint8Array) {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

async function collect(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw Error('size');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/** Decompresses with a hard output cap (guards against gzip bombs). */
export async function gunzip(bytes: Uint8Array, limit = MAX_BYTES) {
  if (typeof DecompressionStream === 'undefined') throw Error('gzip');
  try {
    return await collect(
      new Blob([bytes as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('gzip')),
      limit,
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'size') throw error;
    throw Error('gzip', { cause: error });
  }
}

export async function gzipFile(file: ReconstructionFile): Promise<Blob> {
  if (typeof CompressionStream === 'undefined') throw Error('gzip');
  const json = new Blob([JSON.stringify(file)], { type: 'application/json' });
  if (json.size > MAX_BYTES) throw Error('size');
  const bytes = await collect(
    json.stream().pipeThrough(new CompressionStream('gzip')),
    MAX_BYTES,
  );
  return new Blob([bytes as BlobPart], { type: 'application/gzip' });
}

export function reconstructionFile(
  items: Reconstruction[],
  exportedAt = new Date().toISOString(),
): ReconstructionFile {
  return {
    format: RECONSTRUCTION_FILE_FORMAT,
    schemaVersion: 1,
    appVersion: import.meta.env.APP_VERSION,
    exportedAt,
    count: items.length,
    items,
  };
}

/**
 * Recognizes a reconstruction file (gzip or plain JSON with our format tag).
 * Returns `null` for anything else so the regular backup import can run.
 */
export async function readReconstructionImport(
  file: Blob,
): Promise<ReconstructionFile | null> {
  if (file.size > MAX_BYTES) throw Error('size');
  const head = new Uint8Array(await file.slice(0, 256).arrayBuffer());
  let bytes: Uint8Array;
  if (isGzip(head))
    bytes = await gunzip(new Uint8Array(await file.arrayBuffer()));
  else {
    const probe = new TextDecoder().decode(head).replace(/^\uFEFF/u, '');
    if (!/^\s*\{\s*"format"\s*:\s*"cubision-reconstructions"/.test(probe))
      return null;
    bytes = new Uint8Array(await file.arrayBuffer());
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw Error('encoding');
  }
  const data = parse(text.replace(/^\uFEFF/u, ''));
  if (!object(data) || data.format !== RECONSTRUCTION_FILE_FORMAT)
    throw Error('format');
  return validateReconstructionFile(data);
}
