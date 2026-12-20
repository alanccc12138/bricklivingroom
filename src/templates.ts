import { COLORS, getPart } from './catalog.js'
import type { Brick, BrickColor, ElementKind, ElementTemplateContext, ElementTemplateResult, MountKind } from './types.js'

class Builder implements ElementTemplateContext {
  private counter = 0
  readonly bricks: Brick[] = []
  constructor(readonly color: BrickColor) {}
  nextId(prefix: string) { return `${prefix}-${++this.counter}` }
  addBrick(input: Omit<Brick, 'id'> & { id?: string }): Brick {
    const brick = { ...input, id: input.id || this.nextId('brick') }
    this.bricks.push(brick)
    return brick
  }
  add(partId: string, x: number, y: number, z: number, color = this.color, mount: MountKind = 'free', rotation: Brick['rotation'] = 0) {
    const part = getPart(partId)
    return this.addBrick({ partId, color, position: [x, y + part.size[1] / 2, z], rotation, mount })
  }
  private fillWithOffset(offsetX: number, offsetZ: number, width: number, depth: number, layers: number, partId: string, color: BrickColor, mount: MountKind, yStart: number) {
    const part = getPart(partId)
    const axisCenters = (extent: number, step: number) => {
      // A narrow element still gets one centred brick instead of silently
      // losing its geometry when the chosen part is wider than the footprint.
      const count = Math.max(1, Math.floor((extent + 1e-6) / step))
      if (count === 1) return [0]
      return Array.from({ length: count }, (_, index) => -((count - 1) * step) / 2 + index * step)
    }
    const xs = axisCenters(width, part.size[0])
    const zs = axisCenters(depth, part.size[2])
    for (let y = 0; y < layers; y++) for (const x of xs) for (const z of zs) {
      this.add(partId, offsetX + x, yStart + y * part.size[1], offsetZ + z, color, mount)
    }
  }
  fill(width: number, depth: number, layers: number, partId: string, color = this.color, mount: MountKind = 'free', yStart = 0) {
    this.fillWithOffset(0, 0, width, depth, layers, partId, color, mount, yStart)
  }
  fillAt(offsetX: number, offsetZ: number, width: number, depth: number, layers: number, partId: string, color = this.color, mount: MountKind = 'free', yStart = 0) {
    this.fillWithOffset(offsetX, offsetZ, width, depth, layers, partId, color, mount, yStart)
  }
}

function result(builder: Builder, kind: ElementKind, name: string, width: number, depth: number, height: number): ElementTemplateResult {
  return { kind, name, bricks: builder.bricks, footprint: { width, depth, height } }
}

function sofa(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.tan)
  const accent = String(options.accent || COLORS.darkTan)
  const b = new Builder(color)
  b.fill(10, 4, 2, 'rounded_brick_2x2', color)
  b.fill(8, 3, 1, 'tile_2x2', accent, 'surface', 2)
  for (const x of [-4.5, 4.5]) b.add('sofa_arm_1x4', x, 1, 0, accent, 'free')
  b.fillAt(0, -0.5, 10, 1, 2, 'brick_2x2', accent, 'free', 2)
  for (const x of [-3, 0, 3]) {
    b.add('sofa_cushion_2x2', x, 2.33, 0.5, accent, 'surface')
    b.add('sofa_back_2x2', x, 2.33, -1.45, color, 'free')
  }
  for (const x of [-3.5, 3.5]) b.add('round_2x2', x, 0, 1.5, COLORS.brown, 'floor')
  return result(b, 'sofa', String(options.name || 'Sofa'), 10, 4, 7)
}

function armchair(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.tan)
  const accent = String(options.accent || COLORS.reddishBrown)
  const b = new Builder(color)
  b.fill(5, 4, 2, 'rounded_brick_1x2', color)
  b.fill(3, 3, 1, 'tile_2x2', accent, 'surface', 2)
  for (const x of [-2, 2]) b.add('armrest_1x3', x, 1, 0, accent, 'free')
  b.fillAt(0, -0.5, 5, 1, 2, 'brick_1x2', accent, 'free', 2)
  b.add('sofa_cushion_2x2', 0, 2.33, 0.5, accent, 'surface')
  b.add('sofa_back_2x2', 0, 2.33, -1.45, color, 'free')
  for (const x of [-1.8, 1.8]) b.add('round_2x2', x, 0, 1.5, COLORS.brown, 'floor')
  return result(b, 'armchair', String(options.name || 'Armchair'), 5, 4, 7)
}

function coffeeTable(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.reddishBrown)
  const top = String(options.top || COLORS.brown)
  const b = new Builder(color)
  b.add('table_pedestal_2x2', 0, 0, 0, color, 'floor')
  b.add('oval_table_top_8x4', 0, 2, 0, top, 'surface')
  return result(b, 'coffee-table', String(options.name || 'Coffee table'), 8, 5, 4)
}

function sideTable(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.brown)
  const b = new Builder(color)
  b.fill(3, 3, 1, 'rounded_brick_2x2', color, 'free', 1)
  b.fill(3, 3, 1, 'tile_2x2', COLORS.tan, 'surface', 2)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add('table_leg_1x1', x, 0, z, color, 'floor')
  return result(b, 'side-table', String(options.name || 'Side table'), 3, 3, 4)
}

function bookcase(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.darkBrown)
  const b = new Builder(color)
  b.fill(6, 2, 1, 'brick_2x2', color, 'wall', 0)
  for (const x of [-2.5, 2.5]) b.fill(1, 2, 8, 'brick_1x2', color, 'wall')
  for (const y of [1, 3, 5, 7]) b.fill(5, 1, 1, 'brick_1x4', color, 'wall', y)
  for (const y of [1.4, 3.4, 5.4]) {
    b.add('brick_1x1', -1.5, y, 0, COLORS.gold, 'wall')
    b.add('brick_1x2', 0, y, 0, COLORS.red, 'wall')
    b.add('brick_1x1', 1.5, y, 0, COLORS.blue, 'wall')
  }
  b.fill(7, 2, 1, 'plate_2x4', color, 'wall', 8)
  return result(b, 'bookcase', String(options.name || 'Bookcase'), 6, 2, 9)
}

function sideboard(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.darkBrown)
  const b = new Builder(color)
  b.fill(8, 2, 3, 'rounded_brick_2x2', color, 'floor')
  b.fill(8, 2, 1, 'tile_2x4', COLORS.brown, 'surface', 3)
  for (const x of [-2.5, 0, 2.5]) b.add('tile_1x2', x, 1.5, -1.05, COLORS.gold, 'surface')
  return result(b, 'sideboard', String(options.name || 'Sideboard'), 8, 2, 4)
}

function fireplace(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.reddishBrown)
  const dark = String(options.dark || COLORS.darkBrown)
  const mantle = String(options.mantle || COLORS.brown)
  const b = new Builder(color)
  b.fill(8, 2, 1, 'brick_2x2', color, 'wall', 0)
  for (const x of [-3, 3]) b.fill(2, 2, 6, 'brick_2x2', color, 'wall')
  b.fill(4, 2, 2, 'brick_2x2', dark, 'wall', 2)
  b.fill(8, 2, 1, 'brick_2x4', mantle, 'wall', 6)
  b.fill(10, 3, 1, 'plate_2x4', mantle, 'wall', 7)
  b.fill(4, 3, 1, 'brick_2x2', COLORS.black, 'wall', 1)
  return result(b, 'fireplace', String(options.name || 'Fireplace'), 10, 3, 8)
}

function window(options: Record<string, unknown> = {}) {
  const frame = String(options.frame || COLORS.white)
  const glass = String(options.glass || COLORS.glassBlue)
  const b = new Builder(frame)
  b.fill(8, 0.33, 1, 'window_glass_2x4', glass, 'wall', 2)
  for (const x of [-3.5, 3.5]) b.add('window_frame_1x5', x, 2, 0, frame, 'wall')
  b.add('window_mullion_1x5', 0, 2, 0, frame, 'wall')
  b.fill(8, 0.33, 1, 'window_bar_2x5', frame, 'wall', 1.67)
  b.fill(8, 0.33, 1, 'window_bar_2x5', frame, 'wall', 6.67)
  b.add('window_sill_9x1', 0, 1.33, 0, frame, 'wall')
  return result(b, 'window', String(options.name || 'Window'), 9, 1, 8)
}

function door(options: Record<string, unknown> = {}) {
  const panel = String(options.panel || COLORS.darkBrown)
  const frame = String(options.frame || COLORS.brown)
  const handle = String(options.handle || COLORS.gold)
  const b = new Builder(panel)
  b.add('door_panel_4x6', 0, 1, 0, panel, 'wall')
  b.add('door_frame_1x6', -2, 1, 0, frame, 'wall')
  b.add('door_frame_1x6', 2, 1, 0, frame, 'wall')
  b.add('door_header_4x1', 0, 7, 0, frame, 'wall')
  b.add('door_handle_1x1', 1.1, 2.7, 0.33, handle, 'wall')
  return result(b, 'door', String(options.name || 'Door'), 5, 1, 8)
}

function wallShelf(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.darkBrown)
  const accent = String(options.accent || COLORS.brown)
  const b = new Builder(color)
  b.add('shelf_panel_8x2', 0, 5, 0, color, 'wall')
  for (const x of [-3, 3]) b.add('shelf_bracket_1x2', x, 3.5, 0, accent, 'wall')
  return result(b, 'wall-shelf', String(options.name || 'Wall shelf'), 8, 2, 6)
}

function curtain(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.cream)
  const b = new Builder(color)
  b.fill(2, 0.33, 1, 'curtain_panel_2x6', color, 'wall', 1)
  b.fill(3, 0.33, 1, 'curtain_rod_2x4', COLORS.gold, 'wall', 7)
  return result(b, 'curtain', String(options.name || 'Curtain'), 3, 1, 8)
}

function rug(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.red)
  const accent = String(options.accent || COLORS.gold)
  const b = new Builder(color)
  for (let x = -6; x < 6; x += 2) for (let z = -4; z < 4; z += 2) {
    const edge = Math.abs(x) === 4 || Math.abs(z) === 2
    b.add('tile_2x2', x, 0, z, edge ? accent : color, 'floor')
  }
  return result(b, 'rug', String(options.name || 'Rug'), 14, 10, 0.33)
}

function lamp(options: Record<string, unknown> = {}) {
  const base = String(options.base || COLORS.gold)
  const shade = String(options.shade || COLORS.cream)
  const b = new Builder(base)
  b.add('round_2x2', 0, 0, 0, base, 'surface')
  b.add('brick_1x1', 0, 1, 0, COLORS.gold, 'surface')
  b.add('brick_1x1', 0, 2, 0, COLORS.gold, 'surface')
  b.add('lamp_shade', 0, 3, 0, shade, 'surface')
  return result(b, 'lamp', String(options.name || 'Lamp'), 3, 3, 6)
}

function floorLamp(options: Record<string, unknown> = {}) {
  const base = String(options.base || COLORS.brown)
  const shade = String(options.shade || COLORS.cream)
  const b = new Builder(base)
  b.add('round_2x2', 0, 0, 0, base, 'floor')
  for (const y of [1, 2, 3]) b.add('brick_1x1', 0, y, 0, COLORS.gold, 'free')
  b.add('lamp_shade', 0, 4, 0, shade, 'surface')
  return result(b, 'floor-lamp', String(options.name || 'Floor lamp'), 3, 3, 7)
}

function ottoman(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.tan)
  const top = String(options.top || COLORS.darkTan)
  const b = new Builder(color)
  b.fill(3, 3, 2, 'rounded_brick_1x2', color, 'floor')
  b.fill(3, 3, 1, 'tile_2x2', top, 'surface', 2)
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) b.add('round_1x1', x, 0, z, COLORS.brown, 'floor')
  return result(b, 'ottoman', String(options.name || 'Ottoman'), 3, 3, 4)
}

function mediaConsole(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.darkBrown)
  const accent = String(options.accent || COLORS.brown)
  const b = new Builder(color)
  b.fill(10, 2, 2, 'rounded_brick_2x2', color, 'floor')
  b.fill(10, 2, 1, 'tile_2x4', accent, 'surface', 2)
  for (const x of [-3, 0, 3]) b.add('tile_1x2', x, 2.33, -1.05, COLORS.gold, 'surface')
  return result(b, 'media-console', String(options.name || 'Media console'), 10, 2, 4)
}

function plant(options: Record<string, unknown> = {}) {
  const pot = String(options.pot || COLORS.olive)
  const leaf = String(options.leaf || COLORS.green)
  const b = new Builder(pot)
  b.fill(2, 2, 2, 'round_2x2', pot, 'floor')
  for (const [x, z] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) b.add('plant_leaf', x, 2, z, leaf, 'free')
  return result(b, 'plant', String(options.name || 'Plant'), 4, 4, 5)
}

function television(options: Record<string, unknown> = {}) {
  const frame = String(options.frame || COLORS.charcoal)
  const screen = String(options.screen || COLORS.black)
  const b = new Builder(frame)
  b.fill(10, 0.33, 1, 'screen_panel_2x4', screen, 'wall', 3)
  for (const x of [-4.5, 4.5]) b.add('screen_frame_1x4', x, 3, 0, frame, 'wall')
  b.fill(10, 0.33, 1, 'screen_bar_2x4', frame, 'wall', 2.67)
  b.fill(10, 0.33, 1, 'screen_bar_2x4', frame, 'wall', 7)
  b.add('brick_2x2', 0, 0, 0, frame, 'wall')
  return result(b, 'television', String(options.name || 'Television'), 10, 1, 7)
}

function christmasTree(options: Record<string, unknown> = {}) {
  const green = String(options.green || COLORS.darkGreen)
  const red = String(options.red || COLORS.red)
  const gold = String(options.gold || COLORS.gold)
  const b = new Builder(green)
  b.fill(4, 4, 1, 'round_4x4', COLORS.brown, 'floor')
  b.fill(4, 4, 1, 'round_4x4', green, 'floor', 1)
  b.fill(3, 3, 1, 'round_2x2', green, 'free', 2)
  b.fill(2, 2, 1, 'round_2x2', green, 'free', 3)
  b.add('round_2x2', 0, 4, 0, green, 'free')
  for (const [x, y, z, color] of [[-2, 2, 0, red], [2, 2, 0, gold], [0, 3, -2, red], [0, 3, 2, gold], [-1, 4, 0, red], [1, 4, 0, gold]] as const) b.add('round_1x1', x, y, z, color, 'surface')
  return result(b, 'christmas-tree', String(options.name || 'Christmas tree'), 7, 7, 6)
}

function wreath(options: Record<string, unknown> = {}) {
  const green = String(options.green || COLORS.darkGreen)
  const red = String(options.red || COLORS.red)
  const b = new Builder(green)
  for (const [x, y] of [[-1, 1], [0, 2], [1, 1], [1, 0], [0, -1], [-1, 0]] as const) b.add('round_1x1', x, 2, y, green, 'wall')
  b.add('round_1x1', 0, 2, 0, red, 'wall')
  return result(b, 'wreath', String(options.name || 'Wreath'), 4, 1, 4)
}

function lights(options: Record<string, unknown> = {}) {
  const wire = String(options.wire || COLORS.gold)
  const bulb = String(options.bulb || COLORS.cream)
  const b = new Builder(wire)
  for (let x = -5; x <= 5; x += 2) {
    b.add('plate_1x2', x, 8, 0, wire, 'wall')
    b.add('round_1x1', x, 7, 0, bulb, 'wall')
  }
  return result(b, 'lights', String(options.name || 'String lights'), 12, 1, 9)
}

function gifts(options: Record<string, unknown> = {}) {
  const red = String(options.red || COLORS.red)
  const gold = String(options.gold || COLORS.gold)
  const b = new Builder(red)
  b.fill(2, 2, 2, 'brick_2x2', red, 'floor')
  b.add('plate_2x2', 0, 2, 0, gold, 'free')
  b.fill(3, 2, 1, 'brick_1x2', gold, 'floor', 0)
  return result(b, 'gifts', String(options.name || 'Gifts'), 3, 3, 3)
}

function stocking(options: Record<string, unknown> = {}) {
  const red = String(options.red || COLORS.red)
  const white = String(options.white || COLORS.white)
  const b = new Builder(red)
  b.fill(2, 1, 3, 'brick_1x2', red, 'wall', 1)
  b.add('plate_2x2', 0, 4, 0, white, 'wall')
  return result(b, 'stocking', String(options.name || 'Stocking'), 2, 1, 5)
}

function cushion(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.red)
  const b = new Builder(color)
  b.fill(2, 2, 1, 'round_2x2', color, 'surface')
  return result(b, 'cushion', String(options.name || 'Cushion'), 2, 2, 1)
}

function book(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.brown)
  const accent = String(options.accent || COLORS.gold)
  const b = new Builder(color)
  b.fill(2, 3, 1, 'brick_2x2', color, 'surface')
  b.add('tile_1x2', 0, 1, 0, accent, 'surface')
  return result(b, 'book', String(options.name || 'Book'), 2, 3, 2)
}

function vase(options: Record<string, unknown> = {}) {
  const color = String(options.color || COLORS.white)
  const flower = String(options.flower || COLORS.red)
  const b = new Builder(color)
  b.add('round_2x2', 0, 0, 0, color, 'surface')
  b.add('round_2x2', 0, 1, 0, color, 'surface')
  b.add('plant_leaf', 0, 2, 0, flower, 'free')
  return result(b, 'vase', String(options.name || 'Vase'), 2, 2, 4)
}

function photoFrame(options: Record<string, unknown> = {}) {
  const frame = String(options.frame || COLORS.brown)
  const picture = String(options.picture || COLORS.cream)
  const b = new Builder(frame)
  b.fill(4, 1, 1, 'panel_2x4', picture, 'wall', 1)
  b.fill(1, 1, 3, 'brick_1x1', frame, 'wall', 1)
  b.fill(5, 1, 1, 'plate_2x4', frame, 'wall', 4)
  return result(b, 'photo-frame', String(options.name || 'Photo frame'), 5, 1, 5)
}

function clock(options: Record<string, unknown> = {}) {
  const frame = String(options.frame || COLORS.darkBrown)
  const face = String(options.face || COLORS.white)
  const b = new Builder(frame)
  b.add('round_4x4', 0, 3, 0, frame, 'wall')
  b.add('round_2x2', 0, 3.1, 0, face, 'wall')
  b.add('tile_1x2', 0, 4, 0, COLORS.black, 'wall')
  return result(b, 'clock', String(options.name || 'Clock'), 4, 1, 5)
}

export const ELEMENT_TEMPLATES: Record<ElementKind, (options?: Record<string, unknown>) => ElementTemplateResult> = {
  sofa,
  armchair,
  'coffee-table': coffeeTable,
  'side-table': sideTable,
  bookcase,
  sideboard,
  fireplace,
  window,
  door,
  'wall-shelf': wallShelf,
  curtain,
  rug,
  lamp,
  'floor-lamp': floorLamp,
  ottoman,
  'media-console': mediaConsole,
  plant,
  television,
  'christmas-tree': christmasTree,
  wreath,
  lights,
  gifts,
  stocking,
  cushion,
  book,
  vase,
  'photo-frame': photoFrame,
  clock,
  'wall-art': photoFrame,
  piano: mediaConsole,
  cabinet: sideboard,
  custom: sideboard,
}

export function listElementTemplates() {
  return Object.keys(ELEMENT_TEMPLATES).map((id) => {
    const preview = ELEMENT_TEMPLATES[id as ElementKind]({})
    return { id, name: preview.name, footprint: preview.footprint, brickCount: preview.bricks.length }
  })
}

export function buildElement(kind: ElementKind, options: Record<string, unknown> = {}): ElementTemplateResult {
  const template = ELEMENT_TEMPLATES[kind]
  if (!template) throw new Error(`Unknown furniture template ${kind}`)
  return template(options)
}
