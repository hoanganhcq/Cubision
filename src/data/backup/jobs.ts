import type { Selection } from './export';
import type { Choice, Mapping } from './cstimer';
import type { Decision, Prepared } from './import';
export type Job =
  | { action: 'export'; format: 'json' | 'csv'; selection: Selection }
  | { action: 'open'; file: File }
  | { action: 'map'; selection: Mapping[] }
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
  | { kind: 'catalog'; choices: Choice[] }
  | { kind: 'preview'; summary: Prepared['summary']; cs: boolean }
  | { kind: 'done'; sessions: number; solves: number; skipped: number }
  | { kind: 'error'; reason: string };
