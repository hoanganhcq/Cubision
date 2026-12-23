import type { Selection } from './export';
import type { Choice, Mapping } from './cstimer';
import type { ImportFormat } from './detect';
import type { commit } from './import';
import type { Decision, Prepared } from './import';
export type Job =
  | { action: 'export'; format: 'json' | 'csv'; selection: Selection }
  | { action: 'open'; file: File }
  | { action: 'choose' }
  | { action: 'map'; selection: Mapping[]; targetId?: string }
  | { action: 'commit'; decision: Decision };
export type Reply =
  | {
      kind: 'file';
      blob: Blob;
      filename: string;
      date: string;
      full: boolean;
      format: 'json' | 'csv';
    }
  | {
      kind: 'catalog';
      choices: Choice[];
      format: ImportFormat;
      legacyEscapes: boolean;
    }
  | {
      kind: 'preview';
      summary: Prepared['summary'];
      cs: boolean;
      format: ImportFormat;
      unsupported: number;
      legacyEscapes: boolean;
    }
  | ({ kind: 'done'; unsupported: number } & Awaited<ReturnType<typeof commit>>)
  | { kind: 'error'; reason: string };
