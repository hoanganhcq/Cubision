import type { Selection } from './export';
import type { Choice, Mapping } from './cstimer';
import type { ImportFormat } from './detect';
import type { commit } from './import';
import type { Decision, Prepared } from './import';
import type { ReconstructionMerge } from './reconstructions';
export type Job =
  | {
      action: 'export';
      format: 'json' | 'csv' | 'reconstructions';
      selection: Selection;
    }
  | { action: 'open'; file: File }
  | { action: 'choose' }
  | { action: 'map'; selection: Mapping[]; targetId?: string }
  | { action: 'commit'; decision: Decision }
  | { action: 'commit-reconstructions' };
export type Reply =
  | {
      kind: 'file';
      blob: Blob;
      filename: string;
      date: string;
      full: boolean;
      format: 'json' | 'csv' | 'reconstructions';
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
  | {
      kind: 'reconstruction-preview';
      appVersion: string;
      exportedAt: string;
      total: number;
      withGyro: number;
      merge: ReconstructionMerge;
    }
  | { kind: 'reconstruction-done'; merge: ReconstructionMerge }
  | { kind: 'error'; reason: string };
