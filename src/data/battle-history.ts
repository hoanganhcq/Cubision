import Dexie from 'dexie';
import type { Row } from '../core/timer/scoring';
const db = new Dexie('cubision-battle');
db.version(1).stores({ rounds: 'id,created,matchId' });
export const rounds = db.table<Row, string>('rounds');
