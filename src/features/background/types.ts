import { z } from 'zod';

export const MB = 1_000_000;
export const MAX_BYTES = 200 * MB;
export const MAX_BACKGROUNDS = 10;

export const appearanceSchema = z.object({
  brightness: z.number().min(0).max(100).default(85),
  blur: z.number().min(0).max(30).default(0),
  overlay: z.number().min(0).max(90).default(15),
  saturation: z.number().min(0).max(200).default(100),
  speed: z.number().min(0.25).max(2).default(1),
  fit: z.enum(['cover', 'contain', 'fill']).default('cover'),
  x: z.number().min(0).max(100).default(50),
  y: z.number().min(0).max(100).default(50),
  pause: z.boolean().default(false),
  dim: z.boolean().default(true),
});

export type Appearance = z.infer<typeof appearanceSchema>;
export const defaults = appearanceSchema.parse({});
export type Background = {
  id: string;
  name: string;
  kind: 'image' | 'video';
  blob: Blob;
  thumbnail: Blob;
};
