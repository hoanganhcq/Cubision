import Dexie, { type Table } from 'dexie';
import type { Solve } from '../features/solves/practice-solve';
import type { Reconstruction } from '../core/cube/reconstruction';
export interface Session {
  importRank?: number | undefined;
  id: string;
  name: string;
  puzzleType: '333';
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  revision: number;
}
export const holds = [0, 150, 300, 500, 750, 1000] as const;
export const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
export interface Preferences {
  reminderDays: 0 | 7 | 30;
  theme: 'dark' | 'light' | 'system';
  language: 'vi' | 'en';
  hints: boolean;
  pb: boolean;
  reduced: boolean;
  keepAwake: boolean;
  inspectionEnabled: boolean;
  smartInspectionEnabled: boolean;
  inspectionSoundEnabled: boolean;
  volume: number;
  visual: boolean;
  countdown: boolean;
  holdDurationMs: (typeof holds)[number];
  precision: 2 | 3;
  scale: number;
  font: 'mono' | 'sans';
  timerColor: string | null;
  mode: 'full' | 'tenths' | 'seconds' | 'hidden';
  autoFocus: boolean;
  quick: boolean;
  scrambleSize: number;
  scrambleColor: string | null;
  scrambleSound: boolean;
  reconstruction: boolean;
  reconstructionGyro: boolean;
  preview: boolean;
  focusScramble: boolean;
  metrics: (3 | 5 | 12 | 50 | 100)[];
  accent: 'lavender' | 'mint' | 'blue';
  panelTransparency: number | null;
  compact: boolean;
  left: boolean;
  right: boolean;
}
export const initial: Preferences = {
  reminderDays: 0,
  theme: 'dark',
  language: 'vi',
  hints: true,
  pb: true,
  reduced: false,
  keepAwake: false,
  inspectionEnabled: false,
  smartInspectionEnabled: false,
  inspectionSoundEnabled: false,
  volume: 70,
  visual: true,
  countdown: true,
  holdDurationMs: 300,
  precision: 2,
  scale: 100,
  font: 'mono',
  timerColor: null,
  mode: 'full',
  autoFocus: true,
  quick: true,
  scrambleSize: 23,
  scrambleColor: null,
  scrambleSound: true,
  reconstruction: true,
  reconstructionGyro: false,
  preview: true,
  focusScramble: true,
  metrics: [5, 12, 100],
  accent: 'lavender',
  panelTransparency: null,
  compact: false,
  left: true,
  right: true,
};
export interface Settings extends Preferences {
  key: 'global';
  activeSessionId: string;
  selectedPuzzleType: '333';

  revision: number;
}
export class Database extends Dexie {
  sessions!: Table<Session, string>;
  solves!: Table<Solve, string>;
  settings!: Table<Settings, string>;
  reconstructions!: Table<Reconstruction, string>;
  constructor(name = 'cubision') {
    super(name);
    // Keep v1 intact; append version(n).stores(...).upgrade(...) for transactional migrations.
    this.version(1).stores({
      sessions: 'id,name,createdAt',
      solves:
        'id,sessionId,[sessionId+solvedAt+id],[sessionId+deletedAt],[puzzleType+solvedAt],solvedAt',
      settings: 'key',
    });
    // v2 only adds the reconstruction table; v1 stores and rows are untouched.
    this.version(2).stores({ reconstructions: 'solveId' });
  }
}
