import { MAX_BYTES, object, parse, validate } from './schema';
import { catalog } from './cstimer';
import { csvBackup, looksLikeCsv } from './csv';
export type ImportFormat =
  'CUBISION_JSON' | 'CSTIMER_JSON' | 'CUBISION_CSV' | 'UNKNOWN';
export function detect(text: string) {
  const content = text.replace(/^\s*\uFEFF/u, '');
  const probe = content.trim();
  if (!probe) return { format: 'UNKNOWN' as const };
  if (probe.startsWith('{') || probe.startsWith('[')) {
    const data = parse(probe); // A damaged JSON document must never fall through to CSV.
    if (object(data) && ('format' in data || 'schemaVersion' in data))
      return { format: 'CUBISION_JSON' as const, backup: validate(data) };
    if (
      object(data) &&
      Object.keys(data).some((k) => /^session[1-9]\d*$/.test(k))
    )
      return { format: 'CSTIMER_JSON' as const, choices: catalog(data) };
    return { format: 'UNKNOWN' as const };
  }
  if (looksLikeCsv(content))
    return { format: 'CUBISION_CSV' as const, ...csvBackup(content) };
  return { format: 'UNKNOWN' as const };
}
export async function readImport(file: File) {
  if (file.size > MAX_BYTES) throw Error('size');
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw Error('encoding');
  }
  const result = detect(text);
  if (result.format === 'UNKNOWN')
    throw Error(/\.txt$/i.test(file.name) ? 'txt-format' : 'format');
  return result;
}
