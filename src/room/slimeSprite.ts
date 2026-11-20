/**
 * Placeholder slime sprite, as data. The website's SVG slime and the desktop overlay's canvas
 * slime both read this, so there is one drawing. Real 32x32 art replaces it later.
 * Coordinates are sprite pixels on a 22x9 grid.
 */
export const SLIME_W = 22
export const SLIME_H = 9

/** Body rows: [start x, width]. The first two rows are the highlight. */
export const SLIME_ROWS: readonly (readonly [number, number])[] = [
  [7, 8], [4, 14], [3, 16], [2, 18], [1, 20], [1, 20], [0, 22], [0, 22], [1, 20],
]
export const HIGHLIGHT_ROWS = 2

export type Face = 'default' | 'happy' | 'angry' | 'sad' | 'dizzy' | 'sleep'
type Px = readonly [number, number]

export interface FacePixels {
  eye: readonly Px[]
  mouth: readonly Px[]
  tear: readonly Px[]
}

export const FACES: Record<Face, FacePixels> = {
  default: { eye: [[6, 4], [6, 5], [15, 4], [15, 5]], mouth: [], tear: [] },
  happy: { eye: [[5, 5], [6, 4], [7, 5], [14, 5], [15, 4], [16, 5]], mouth: [[9, 6], [10, 7], [11, 7], [12, 6]], tear: [] },
  angry: { eye: [[5, 4], [6, 4], [5, 5], [6, 5], [15, 4], [16, 4], [15, 5], [16, 5]], mouth: [[9, 7], [10, 6], [11, 6], [12, 7]], tear: [] },
  sad: { eye: [[6, 5], [6, 6], [15, 5], [15, 6]], mouth: [[10, 7], [11, 7]], tear: [[7, 7], [7, 8]] },
  dizzy: {
    eye: [[5, 4], [7, 4], [6, 5], [5, 6], [7, 6], [14, 4], [16, 4], [15, 5], [14, 6], [16, 6]],
    mouth: [[10, 7], [11, 7]],
    tear: [],
  },
  sleep: { eye: [[5, 5], [6, 5], [7, 5], [14, 5], [15, 5], [16, 5]], mouth: [], tear: [] },
}
