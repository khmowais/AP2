/**
 * Metro assets for the generated terrain layers. Kept separate from terrain.ts
 * so pure data helpers can be imported by tests without a native asset loader.
 *
 * Only one layer is mounted by the map at a time, which bounds decoded bitmap
 * memory on low-end phones.
 */
export const TERRAIN_IMAGES = {
  overview: require('../../../assets/terrain/pakistan-terrain.jpg'),
  detail: require('../../../assets/terrain/pakistan-detail-terrain.jpg'),
} as const;
