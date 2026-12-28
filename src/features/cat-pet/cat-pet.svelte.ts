import type { Message } from '../../ui/i18n.svelte';
import {
  CAT_PET_STORAGE_KEY,
  catPetDefaults,
  parseCatPetSettings,
  type CatPetSettings,
} from './settings';

/**
 * Cat Pet preferences. Like Custom Background, they are device-local UI
 * preferences saved immediately in localStorage, kept out of IndexedDB v1 and
 * of the solves/sessions backup.
 */
export class CatPetPreferences {
  settings = $state.raw<CatPetSettings>(catPetDefaults);
  error = $state<Message | null>(null);
  /** Incremented to ask the running engine to recentre the cat. */
  resetRequest = $state(0);
  finePointer = $state(false);
  mobile = $state(false);
  active = $derived(this.settings.enabled);

  connect() {
    const pointer = matchMedia('(any-pointer: fine)');
    const coarse = matchMedia('(pointer: coarse)');
    const read = () => {
      try {
        this.settings = parseCatPetSettings(
          localStorage.getItem(CAT_PET_STORAGE_KEY),
          this.mobile,
        );
      } catch {
        this.error = 'Cat Pet settings could not be saved.';
      }
    };
    const detect = () => {
      this.finePointer = pointer.matches;
      this.mobile =
        coarse.matches || (!pointer.matches && navigator.maxTouchPoints > 0);
      read();
    };
    detect();
    pointer.addEventListener('change', detect);
    coarse.addEventListener('change', detect);
    const sync = (event: StorageEvent) => {
      if (event.key === CAT_PET_STORAGE_KEY || event.key === null) read();
    };
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('storage', sync);
      pointer.removeEventListener('change', detect);
      coarse.removeEventListener('change', detect);
    };
  }

  /** How Cubision's own cursor should behave outside modal dialogs. */
  get cursorOverride(): 'hidden' | 'native' | undefined {
    if (!this.active || !this.finePointer) return undefined;
    switch (this.settings.cursorStyle) {
      case 'cubision':
        return undefined;
      case 'laser':
      case 'hidden':
        return 'hidden';
      case 'system':
        return 'native';
    }
  }

  save(patch: Partial<CatPetSettings>) {
    const next = parseCatPetSettings(
      JSON.stringify({ ...this.settings, ...patch }),
      this.mobile,
    );
    this.settings = next;
    try {
      localStorage.setItem(CAT_PET_STORAGE_KEY, JSON.stringify(next));
      this.error = null;
    } catch {
      this.error = 'Cat Pet settings could not be saved.';
    }
  }

  resetPosition() {
    this.resetRequest++;
  }
}
