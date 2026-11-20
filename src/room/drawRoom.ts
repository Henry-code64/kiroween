export const ROOM_W = 320
export const ROOM_H = 180

// Room geometry. The floor is an S x S square in (u, v) floor coordinates,
// projected 2:1 isometrically. Plane u=0 is the left wall, plane v=0 the right wall.
const CX = 160
const TOP = 80 // screen y of the back floor corner
const S = 80 // floor side, also half its screen width
const WALL_H = 64
const RIM = 4 // floor thickness

const C = {
  rim: '#3a3a8a',
  rimLight: '#5a5ab0',
  stripeBlue: '#3f6fd0',
  stripeMid: '#8fb0e8',
  stripeCream: '#eef2fa',
  stripeBlueL: '#365fb8',
  stripeMidL: '#7c9cd6',
  stripeCreamL: '#d9e1f2',
  baseboard: '#7a4a2a',
  ring: '#2f4fb0',
  white: '#f4f7fc',
  flower: '#2f4fb0',
  floors: ['#c47a40', '#b86f38', '#cc8246'],
  seam: '#8f5226',
}

type Rgb = string

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: Rgb) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, 1, 1)
}

/** Screen position of floor point (u, v) at height z. */
function project(u: number, v: number, z = 0): [number, number] {
  return [CX + u - v, TOP + (u + v) / 2 - z]
}

function stripeColor(x: number, shaded: boolean): Rgb {
  const m = ((x % 10) + 10) % 10
  if (m < 3) return shaded ? C.stripeBlueL : C.stripeBlue
  if (m === 3) return shaded ? C.stripeMidL : C.stripeMid
  return shaded ? C.stripeCreamL : C.stripeCream
}

function drawWalls(ctx: CanvasRenderingContext2D) {
  for (let x = CX - S; x < CX + S; x++) {
    const left = x < CX
    const dist = left ? CX - x : x - CX
    const yTop = Math.round(TOP - WALL_H + dist / 2)
    ctx.fillStyle = stripeColor(x, left)
    ctx.fillRect(x, yTop, 1, WALL_H)
    // baseboard
    ctx.fillStyle = C.baseboard
    ctx.fillRect(x, yTop + WALL_H - 3, 1, 3)
    // top rim highlight
    px(ctx, x, yTop, C.rimLight)
  }
  // outer edge rims
  for (let i = 0; i < 2; i++) {
    const yl = Math.round(TOP - WALL_H + S / 2)
    ctx.fillStyle = C.rim
    ctx.fillRect(CX - S + i, yl, 1, WALL_H + RIM)
    ctx.fillRect(CX + S - 1 - i, yl, 1, WALL_H + RIM)
  }
}

function medallion(ctx: CanvasRenderingContext2D, x0: number, y0: number, slope: 1 | -1) {
  const rx = 7
  const ry = 10
  for (let dx = -rx; dx <= rx; dx++) {
    const h = Math.floor(ry * Math.sqrt(1 - (dx / rx) ** 2))
    const yc = Math.round(y0 + (slope * dx) / 2)
    for (let dy = -h; dy <= h; dy++) {
      const d = (dx / rx) ** 2 + (dy / ry) ** 2
      let color: Rgb = d > 0.62 ? C.ring : C.white
      if (d <= 0.62) {
        const leaf = (dx / 3.2) ** 2 + (dy / 5.5) ** 2 < 1
        if (leaf && dx !== 0) color = C.flower
        if (dx === 0 && dy > 2 && dy < 8 && d < 0.5) color = C.flower
      }
      px(ctx, x0 + dx, yc + dy, color)
    }
  }
}

function drawMedallions(ctx: CanvasRenderingContext2D) {
  const wallY = (x: number) => TOP - WALL_H + Math.abs(x - CX) / 2
  // left wall: y rises as x grows
  for (const [x, f] of [[CX - 62, 0.5], [CX - 38, 0.62], [CX - 14, 0.42]] as const) {
    medallion(ctx, x, Math.round(wallY(x) + WALL_H * f), -1)
  }
  // right wall
  for (const [x, f] of [[CX + 14, 0.35], [CX + 38, 0.55], [CX + 62, 0.4]] as const) {
    medallion(ctx, x, Math.round(wallY(x) + WALL_H * f), 1)
  }
}

function drawFloor(ctx: CanvasRenderingContext2D) {
  for (let x = CX - S; x < CX + S; x++) {
    const dist = Math.abs(x - CX)
    const yTop = Math.ceil(TOP + dist / 2)
    const yBot = Math.floor(TOP + 2 * (S / 2) - dist / 2)
    for (let y = yTop; y < yBot; y++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - TOP
      const u = dy + dx / 2
      const v = dy - dx / 2
      if (u < 0 || v < 0 || u >= S || v >= S) continue
      const band = Math.floor(v / 13)
      let color = C.floors[band % 3]
      if (Math.floor(v) % 13 === 0) color = C.seam
      else if (Math.floor((u + band * 29) % 44) === 0) color = C.seam
      px(ctx, x, y, color)
    }
    // floor edge thickness
    ctx.fillStyle = C.rim
    ctx.fillRect(x, yBot, 1, RIM)
  }
}

interface BoxColors {
  top: Rgb
  left: Rgb // face toward +v (screen left-front)
  right: Rgb // face toward +u (screen right-front)
}

/** Pixel-exact isometric box. Footprint [u0,u1]x[v0,v1], from height z0 up by h. */
function isoBox(
  ctx: CanvasRenderingContext2D,
  u0: number, v0: number, u1: number, v1: number,
  h: number, colors: BoxColors, z0 = 0,
) {
  const [xa] = project(u0, v1)
  const [xb] = project(u1, v0)
  const [, ya] = project(u0, v0, z0 + h)
  const [, yb] = project(u1, v1, z0)
  for (let x = Math.floor(xa); x <= Math.ceil(xb); x++) {
    for (let y = Math.floor(ya); y <= Math.ceil(yb); y++) {
      const dx = x + 0.5 - CX
      const py = y + 0.5 - TOP
      // top face
      {
        const dy = py + z0 + h
        const u = dy + dx / 2
        const v = dy - dx / 2
        if (u >= u0 && u < u1 && v >= v0 && v < v1) { px(ctx, x, y, colors.top); continue }
      }
      // left-front face (plane v = v1)
      {
        const u = dx + v1
        const z = (u + v1) / 2 - py
        if (u >= u0 && u < u1 && z >= z0 && z < z0 + h) { px(ctx, x, y, colors.left); continue }
      }
      // right-front face (plane u = u1)
      {
        const v = u1 - dx
        const z = (u1 + v) / 2 - py
        if (v >= v0 && v < v1 && z >= z0 && z < z0 + h) px(ctx, x, y, colors.right)
      }
    }
  }
}

const TEAL: BoxColors = { top: '#4fb79a', left: '#3a9a82', right: '#2f806c' }
const TEAL_SEAT: BoxColors = { top: '#5cc7a8', left: '#3f9f86', right: '#33856f' }

function drawCouch(ctx: CanvasRenderingContext2D) {
  const u0 = 26, u1 = 60, v0 = 2, v1 = 20
  isoBox(ctx, u0, v0, u1, v1, 7, TEAL) // base
  isoBox(ctx, u0, v0, u1, v0 + 5, 14, TEAL, 7) // backrest
  isoBox(ctx, u0 + 5, v0 + 5, u1 - 5, v1 - 1, 3, TEAL_SEAT, 7) // cushions
  isoBox(ctx, u0, v0 + 5, u0 + 5, v1, 8, TEAL, 7) // arm
  isoBox(ctx, u1 - 5, v0 + 5, u1, v1, 8, TEAL, 7) // arm
  // legs
  const leg: BoxColors = { top: '#8a5a30', left: '#8a5a30', right: '#6a4220' }
  isoBox(ctx, u0 + 1, v1 - 3, u0 + 3, v1 - 1, 3, leg, -3)
  isoBox(ctx, u1 - 3, v1 - 3, u1 - 1, v1 - 1, 3, leg, -3)
}

function drawLamp(ctx: CanvasRenderingContext2D) {
  const wood: BoxColors = { top: '#9a6a3a', left: '#8a5a30', right: '#6a4220' }
  const shade: BoxColors = { top: '#f6e8c4', left: '#ecd9a8', right: '#d6c08c' }
  isoBox(ctx, 66, 6, 74, 14, 2, wood)
  isoBox(ctx, 69, 9, 71, 11, 40, wood, 2)
  isoBox(ctx, 64, 4, 76, 16, 12, shade, 40)
}

/** A doorway cut into the left wall, near the left edge, where the desktop slime walks in. */
function drawDoorway(ctx: CanvasRenderingContext2D) {
  const x0 = 84
  const x1 = 100
  const height = 28
  for (let x = x0; x < x1; x++) {
    const base = Math.round(TOP + (S / 2 - (x - (CX - S)) / 2)) // wall bottom at this column
    const top = base - height
    const frame = x === x0 || x === x1 - 1
    ctx.fillStyle = frame ? C.baseboard : '#1b1230'
    ctx.fillRect(x, top, 1, height)
    ctx.fillStyle = C.baseboard
    ctx.fillRect(x, top, 1, 2) // lintel
  }
  px(ctx, x1 - 3, Math.round(TOP + (S / 2 - (x1 - 3 - (CX - S)) / 2)) - 12, '#c9a24a') // knob
}

function drawRestCorner(ctx: CanvasRenderingContext2D) {
  isoBox(ctx, 6, 40, 24, 60, 3, { top: '#d9812f', left: '#a8551a', right: '#8a4414' })
}

/** Placeholder pixel-art isometric corner room (the slime is a DOM element, see RoomCanvas). Draws only whole pixels. */
export function drawRoom(ctx: CanvasRenderingContext2D, options: { doorway?: boolean } = {}) {
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, ROOM_W, ROOM_H)
  drawWalls(ctx)
  drawMedallions(ctx)
  if (options.doorway) drawDoorway(ctx)
  drawFloor(ctx)
  drawRestCorner(ctx)
  drawCouch(ctx)
  drawLamp(ctx)
}
