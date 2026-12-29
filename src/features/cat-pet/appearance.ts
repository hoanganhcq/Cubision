// IDs refer to the existing upstream rig.COATS; colors and patterns stay there.
export const CAT_APPEARANCES = [
  'black',
  'orange',
  'white',
  'grey',
  'cream',
  'tuxedo',
  'kitsune',
  'mochi',
  'calico',
  'ragdoll',
  'shorthair',
  'galaxy',
] as const;
export type CatAppearance = (typeof CAT_APPEARANCES)[number];
