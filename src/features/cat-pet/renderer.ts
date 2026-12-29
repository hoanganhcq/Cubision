import rig from './vendor/rig.js';
import type { CatAppearance } from './appearance';

// The original declaration exposes only black; the unchanged JS supports 12 coats.
type Options = Omit<Parameters<typeof rig.draw>[2], 'coat'> & {
  coat: CatAppearance;
};
export const drawCat = rig.draw as (
  context: CanvasRenderingContext2D,
  pose: object,
  options: Options,
) => void;
