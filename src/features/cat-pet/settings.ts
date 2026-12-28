import { z } from 'zod';

export const CAT_PET_STORAGE_KEY = 'cubision.catPet';
export const CURSOR_STYLES = ['cubision', 'laser', 'system', 'hidden'] as const;
export type CatCursorStyle = (typeof CURSOR_STYLES)[number];

const hex = /^#[0-9a-f]{6}$/i;

// Ranges and defaults mirror the CatCursor Studio controls.
export const catPetSchema = z.object({
  enabled: z.boolean().default(false),
  follow: z.boolean().default(true),
  size: z.number().int().min(38).max(140).default(82),
  speed: z.number().min(0.5).max(1.75).default(1),
  cursorStyle: z.enum(CURSOR_STYLES).default('laser'),
  laserSize: z.number().int().min(3).max(12).default(6),
  laserGlow: z.number().int().min(0).max(100).default(75),
  laserColor: z
    .string()
    .regex(hex)
    .transform((value) => value.toUpperCase())
    .default('#FF1515'),
  hideDuringSolve: z.boolean().default(true),
  hideDuringInspection: z.boolean().default(true),
});

export type CatPetSettings = z.output<typeof catPetSchema>;
export const catPetDefaults: CatPetSettings = catPetSchema.parse({});

/** Reads stored settings; drops invalid fields one by one instead of all. */
export function parseCatPetSettings(raw: string | null): CatPetSettings {
  let value: unknown;
  try {
    value = JSON.parse(raw ?? '{}');
  } catch {
    return catPetDefaults;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return catPetDefaults;
  const result: Record<string, unknown> = {};
  const shape = catPetSchema.shape;
  for (const key of Object.keys(shape) as (keyof typeof shape)[]) {
    const parsed = shape[key].safeParse(
      (value as Record<string, unknown>)[key],
    );
    result[key] = parsed.success ? parsed.data : catPetDefaults[key];
  }
  return catPetSchema.parse(result);
}

export type CatActivity = 'idle' | 'inspecting' | 'solving';

/** Whether the cat should be drawn for the current timer/battle activity. */
export function catVisible(
  settings: Pick<CatPetSettings, 'hideDuringSolve' | 'hideDuringInspection'>,
  activity: CatActivity,
) {
  switch (activity) {
    case 'idle':
      return true;
    case 'inspecting':
      return !settings.hideDuringInspection;
    case 'solving':
      return !settings.hideDuringSolve;
  }
}
