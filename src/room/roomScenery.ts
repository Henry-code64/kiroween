import { ROOM_SIZE } from '../core/room'
import { LOW_WALL_H, ORIGIN, ROOM_VIEW, TILE_H, TILE_W, WALL_H, toGrid } from '../core/roomLayout'

/**
 * Walls and floors, drawn pixel by pixel in code: the Cozy Interiors pack has no wall or floor
 * tiles. Colours follow the pack's Sage, Rose and Blue palettes and its warm wood. Art colours,
 * not UI tokens.
 */
type Rgb = readonly [number, number, number]

interface WallPalette {
  lit: Rgb // right back wall (faces the light)
  shade: Rgb // left back wall
  trim: Rgb // top cap and skirting
}

interface FloorPalette {
  a: Rgb
  b: Rgb
  seam: Rgb
}

const WALLS: Record<string, WallPalette> = {
  sage: { lit: [214, 222, 196], shade: [190, 202, 172], trim: [139, 104, 72] },
  rose: { lit: [236, 214, 208], shade: [214, 190, 186], trim: [139, 104, 72] },
  blue: { lit: [206, 220, 228], shade: [182, 200, 212], trim: [139, 104, 72] },
}

const FLOORS: Record<string, FloorPalette> = {
  oak: { a: [196, 152, 104], b: [184, 140, 94], seam: [150, 108, 70] },
  walnut: { a: [140, 98, 70], b: [128, 88, 62], seam: [98, 66, 46] },
  checker: { a: [232, 226, 212], b: [112, 120, 130], seam: [92, 98, 108] },
}

const FLOOR_EDGE: Rgb = [120, 86, 58]
const LOW_WALL_TOP: Rgb = [236, 228, 210]

export const WALL_STYLES = Object.keys(WALLS)
export const FLOOR_STYLES = Object.keys(FLOORS)

function floorColour(style: FloorPalette, kind: string, u: number, v: number): Rgb {
  if (kind === 'checker') {
    // Half-tile squares with a 1 px grout line.
    const cu = Math.floor(u * 2)
    const cv = Math.floor(v * 2)
    const fu = u * 2 - cu
    const fv = v * 2 - cv
    if (fu < 0.08 || fv < 0.08) return style.seam
    return (cu + cv) % 2 === 0 ? style.a : style.b
  }
  // Planks run along x: four boards per tile, staggered ends.
  const board = Math.floor(v * 4)
  const fv = v * 4 - board
  if (fv < 0.14) return style.seam
  const along = u + (board % 3) * 0.37
  if (along - Math.floor(along) < 0.04) return style.seam
  return board % 2 === 0 ? style.a : style.b
}

/** Pixel buffer helpers on an ImageData of the room view. */
function painter(img: ImageData) {
  const put = (x: number, y: number, c: Rgb) => {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return
    const i = (y * img.width + x) * 4
    img.data[i] = c[0]
    img.data[i + 1] = c[1]
    img.data[i + 2] = c[2]
    img.data[i + 3] = 255
  }
  return put
}

/** Screen y of the back floor edge at column x (the line the back walls stand on). */
function backEdgeY(x: number): number {
  return ORIGIN.y + Math.abs(x + 0.5 - ORIGIN.x) / 2
}

const HALF_W = (ROOM_SIZE * TILE_W) / 2

/** Back walls and floor: everything that is behind the furniture. */
export function drawBackScenery(ctx: CanvasRenderingContext2D, wallStyle: string, floorStyle: string): void {
  const wall = WALLS[wallStyle] ?? WALLS.sage
  const floor = FLOORS[floorStyle] ?? FLOORS.oak
  const img = ctx.createImageData(ROOM_VIEW.w, ROOM_VIEW.h)
  const put = painter(img)
  const x0 = ORIGIN.x - HALF_W
  const x1 = ORIGIN.x + HALF_W
  for (let x = x0; x < x1; x++) {
    const base = Math.floor(backEdgeY(x))
    const left = x < ORIGIN.x
    const face = left ? wall.shade : wall.lit
    // Wall body, with a 2 px cap on top and a 2 px skirting at the floor.
    for (let y = base - WALL_H; y <= base; y++) {
      const fromTop = y - (base - WALL_H)
      const c = fromTop < 2 || base - y < 2 ? wall.trim : face
      put(x, y, c)
    }
    // Corner post line where the two walls meet.
    if (x === ORIGIN.x - 1 || x === ORIGIN.x) for (let y = base - WALL_H; y <= base; y++) put(x, y, wall.trim)
  }
  // Floor: test every pixel centre against the 8x8 grid.
  const top = ORIGIN.y
  const bottom = ORIGIN.y + ROOM_SIZE * TILE_H
  for (let y = top; y < bottom; y++)
    for (let x = x0; x < x1; x++) {
      const [u, v] = toGrid(x + 0.5, y + 0.5)
      if (u < 0 || v < 0 || u >= ROOM_SIZE || v >= ROOM_SIZE) continue
      put(x, y, floorColour(floor, floorStyle, u, v))
    }
  // Floor thickness under the two front edges.
  for (let x = x0; x < x1; x++) {
    const front = Math.floor(ORIGIN.y + ROOM_SIZE * TILE_H - Math.abs(x + 0.5 - ORIGIN.x) / 2)
    for (let y = front; y < front + 3; y++) put(x, y, FLOOR_EDGE)
  }
  ctx.putImageData(img, 0, 0)
}

/** Low cutaway walls along the two front edges, drawn over the furniture. */
export function drawFrontWalls(ctx: CanvasRenderingContext2D, wallStyle: string): void {
  const wall = WALLS[wallStyle] ?? WALLS.sage
  const x0 = ORIGIN.x - HALF_W
  const x1 = ORIGIN.x + HALF_W
  const rgb = (c: Rgb) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`
  for (let x = x0; x < x1; x++) {
    const front = Math.floor(ORIGIN.y + ROOM_SIZE * TILE_H - Math.abs(x + 0.5 - ORIGIN.x) / 2)
    const left = x < ORIGIN.x
    ctx.fillStyle = rgb(left ? wall.lit : wall.shade)
    ctx.fillRect(x, front - LOW_WALL_H + 2, 1, LOW_WALL_H)
    ctx.fillStyle = rgb(LOW_WALL_TOP)
    ctx.fillRect(x, front - LOW_WALL_H, 1, 2)
  }
}
