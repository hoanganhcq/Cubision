import { z } from 'zod';
import Dexie, { liveQuery, type Table } from 'dexie';
import {
  appearanceSchema,
  defaults,
  MAX_BACKGROUNDS,
  MAX_BYTES,
  type Appearance,
  type Background,
} from './types';
import type { Message } from '../../ui/i18n.svelte';

const key = 'cubision.background';
const db = new Dexie('cubision-backgrounds');
db.version(1).stores({ media: 'id' });
const media: Table<Background, string> = db.table('media');

export class BackgroundLibrary {
  entries = $state.raw<Background[]>([]);
  id = $state<string | null>(null);
  appearance = $state.raw<Appearance>(defaults);
  error = $state<Message | null>(null);
  busy = $state(false);
  active = $derived(this.entries.find((entry) => entry.id === this.id));
  bytes = $derived(
    this.entries.reduce(
      (sum, entry) => sum + entry.blob.size + entry.thumbnail.size,
      0,
    ),
  );
  private loaded = $state(false);
  missing = $derived(this.loaded && this.id !== null && !this.active);

  connect() {
    const read = () => {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
        const parsed = appearanceSchema
          .extend({
            id: z.string().nullable().default(null),
          })
          .safeParse(saved);
        if (parsed.success) {
          const { id, ...appearance } = parsed.data;
          this.id = id;
          this.appearance = appearance;
        }
      } catch {
        this.error = 'Background storage is unavailable.';
      }
    };
    read();
    const subscription = liveQuery(() => media.toArray()).subscribe({
      next: (entries) => {
        this.entries = entries;
        this.loaded = true;
      },
      error: () => (this.error = 'Background storage is unavailable.'),
    });
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) read();
    };
    window.addEventListener('storage', sync);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener('storage', sync);
    };
  }

  save(id: string | null, appearance = this.appearance) {
    this.id = id;
    this.appearance = appearance;
    try {
      localStorage.setItem(key, JSON.stringify({ id, ...appearance }));
      this.error = null;
    } catch {
      this.error = 'Background settings could not be saved.';
    }
  }

  async add(entry: Background) {
    await db.transaction('rw', media, async () => {
      const entries = await media.toArray();
      const bytes = entries.reduce(
        (sum, item) => sum + item.blob.size + item.thumbnail.size,
        0,
      );
      if (
        entries.length >= MAX_BACKGROUNDS ||
        bytes + entry.blob.size + entry.thumbnail.size > MAX_BYTES
      )
        throw new Error('Background library is full (10 files or 200 MB).');
      await media.add(entry);
    });
    this.save(entry.id);
  }

  async remove(id: string) {
    try {
      await media.delete(id);
      if (this.id === id) this.save(null);
    } catch {
      this.error = 'Background storage is unavailable.';
    }
  }
}
