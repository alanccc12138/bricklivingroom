import sharp from 'sharp'
import { getPart } from './catalog.js'
import { elementBounds, brickBounds } from './collision.js'
import type { Brick, RenderOptions, RoomScene } from './types.js'

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function shade(color: string, factor: number) {
  const match = /^#([0-9a-f]{6})$/i.exec(color)
  if (!match) return color
  const value = Number.parseInt(match[1], 16)
  const r = Math.max(0, Math.min(255, Math.round(((value >> 16) & 255) * factor)))
  const g = Math.max(0, Math.min(255, Math.round(((value >> 8) & 255) * factor)))
  const b = Math.max(0, Math.min(255, Math.round((value & 255) * factor)))
  return '#' + [r, g, b].map((part) => part.toString(16).padStart(2, '0')).join('')
}

function polygon(points: Array<[number, number]>, fill: string, stroke = '#4b4038', opacity = 1, strokeWidth = 0.7) {
  return '<polygon points="' + points.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ') + '" fill="' + escapeXml(fill) + '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" opacity="' + opacity + '" />'
}

function rect(x: number, y: number, w: number, h: number, fill: string, stroke = '#4b4038', opacity = 1, strokeWidth = 0.7) {
  return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="1" fill="' + escapeXml(fill) + '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" opacity="' + opacity + '" />'
}

function ellipse(cx: number, cy: number, rx: number, ry: number, fill: string, stroke = '#4b4038', opacity = 1, strokeWidth = 0.7) {
  return '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + Math.max(0, rx).toFixed(1) + '" ry="' + Math.max(0, ry).toFixed(1) + '" fill="' + escapeXml(fill) + '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" opacity="' + opacity + '" />'
}

function circle(cx: number, cy: number, radius: number, fill: string, opacity = 0.66) {
  return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + radius.toFixed(1) + '" fill="' + escapeXml(fill) + '" opacity="' + opacity + '" />'
}

type Projection = (x: number, y: number, z: number) => [number, number]
type CameraName = 'isometric' | 'top' | 'front'

interface CameraContext {
  camera: CameraName
  project: Projection
  depth: (x: number, y: number, z: number) => number
  shellHeight: number
}

interface RenderBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

function contentBounds(scene: RoomScene): RenderBounds {
  const boxes = scene.bricks.map(brickBounds)
  if (!boxes.length) return { minX: -scene.room.width / 2, maxX: scene.room.width / 2, minY: 0, maxY: 8, minZ: -scene.room.depth / 2, maxZ: scene.room.depth / 2 }
  return {
    minX: Math.min(...boxes.map((box) => box.minX)),
    maxX: Math.max(...boxes.map((box) => box.maxX)),
    minY: Math.min(0, ...boxes.map((box) => box.minY)),
    maxY: Math.max(...boxes.map((box) => box.maxY)),
    minZ: Math.min(...boxes.map((box) => box.minZ)),
    maxZ: Math.max(...boxes.map((box) => box.maxZ)),
  }
}

function makeIsoContext(scene: RoomScene, width: number, height: number, fit: 'room' | 'content'): CameraContext {
  const content = contentBounds(scene)
  const margin = 54
  const maxVisibleHeight = Math.min(scene.room.height, Math.max(10, content.maxY + 4))
  const bounds: RenderBounds = fit === 'content'
    ? { minX: content.minX - 3, maxX: content.maxX + 3, minY: 0, maxY: Math.min(scene.room.height, content.maxY + 4), minZ: content.minZ - 3, maxZ: content.maxZ + 3 }
    : { minX: -scene.room.width / 2, maxX: scene.room.width / 2, minY: 0, maxY: maxVisibleHeight, minZ: -scene.room.depth / 2, maxZ: scene.room.depth / 2 }
  const raw = (x: number, y: number, z: number): [number, number] => [(x - z) * 0.86, -y * 0.95 + (x + z) * 0.42]
  const points: Array<[number, number]> = []
  for (const x of [bounds.minX, bounds.maxX]) for (const y of [bounds.minY, bounds.maxY]) for (const z of [bounds.minZ, bounds.maxZ]) points.push(raw(x, y, z))
  const minRawX = Math.min(...points.map((point) => point[0]))
  const maxRawX = Math.max(...points.map((point) => point[0]))
  const minRawY = Math.min(...points.map((point) => point[1]))
  const maxRawY = Math.max(...points.map((point) => point[1]))
  const scale = Math.min((width - margin * 2) / Math.max(1, maxRawX - minRawX), (height - margin * 2 - 28) / Math.max(1, maxRawY - minRawY))
  const offsetX = (width - (maxRawX - minRawX) * scale) / 2 - minRawX * scale
  const offsetY = 42 + (height - 42 - margin - (maxRawY - minRawY) * scale) / 2 - minRawY * scale
  return {
    camera: 'isometric',
    project: (x, y, z) => {
      const point = raw(x, y, z)
      return [offsetX + point[0] * scale, offsetY + point[1] * scale]
    },
    // Larger x+z is closer to the viewer. Height is a smaller tie-breaker so
    // top surfaces are laid over the lower structure.
    depth: (x, y, z) => x + z + y * 0.55,
    shellHeight: maxVisibleHeight,
  }
}

function makeTopContext(scene: RoomScene, width: number, height: number, fit: 'room' | 'content'): CameraContext {
  const content = contentBounds(scene)
  const bounds = fit === 'content'
    ? { minX: content.minX - 2, maxX: content.maxX + 2, minZ: content.minZ - 2, maxZ: content.maxZ + 2 }
    : { minX: -scene.room.width / 2, maxX: scene.room.width / 2, minZ: -scene.room.depth / 2, maxZ: scene.room.depth / 2 }
  const margin = 42
  const scale = Math.min((width - margin * 2) / Math.max(1, bounds.maxX - bounds.minX), (height - margin * 2 - 26) / Math.max(1, bounds.maxZ - bounds.minZ))
  const offsetX = (width - (bounds.maxX - bounds.minX) * scale) / 2 - bounds.minX * scale
  const offsetY = 42 + (height - 42 - margin - (bounds.maxZ - bounds.minZ) * scale) / 2 - bounds.minZ * scale
  return {
    camera: 'top',
    project: (x, _y, z) => [offsetX + x * scale, offsetY + z * scale],
    depth: (x, y, z) => x + z + y * 0.01,
    shellHeight: scene.room.height,
  }
}

function makeFrontContext(scene: RoomScene, width: number, height: number, fit: 'room' | 'content'): CameraContext {
  const content = contentBounds(scene)
  const bounds = fit === 'content'
    ? { minX: content.minX - 2, maxX: content.maxX + 2, minY: 0, maxY: Math.min(scene.room.height, content.maxY + 3) }
    : { minX: -scene.room.width / 2, maxX: scene.room.width / 2, minY: 0, maxY: Math.min(scene.room.height, Math.max(10, content.maxY + 4)) }
  const margin = 48
  const scale = Math.min((width - margin * 2) / Math.max(1, bounds.maxX - bounds.minX), (height - margin * 2 - 26) / Math.max(1, bounds.maxY - bounds.minY))
  const offsetX = (width - (bounds.maxX - bounds.minX) * scale) / 2 - bounds.minX * scale
  const offsetY = 42 + (height - 42 - margin - (bounds.maxY - bounds.minY) * scale) / 2 + bounds.maxY * scale
  return {
    camera: 'front',
    project: (x, y, _z) => [offsetX + x * scale, offsetY - y * scale],
    depth: (x, y, z) => z + y * 0.01 + x * 0.001,
    shellHeight: bounds.maxY,
  }
}

function makeCameraContext(scene: RoomScene, width: number, height: number, camera: CameraName, fit: 'room' | 'content'): CameraContext {
  if (camera === 'top') return makeTopContext(scene, width, height, fit)
  if (camera === 'front') return makeFrontContext(scene, width, height, fit)
  return makeIsoContext(scene, width, height, fit)
}

function brickSvg(brick: Brick, context: CameraContext, options: RenderOptions) {
  const bounds = brickBounds(brick)
  const part = getPart(brick.partId)
  const p000 = context.project(bounds.minX, bounds.minY, bounds.minZ)
  const p100 = context.project(bounds.maxX, bounds.minY, bounds.minZ)
  const p010 = context.project(bounds.minX, bounds.maxY, bounds.minZ)
  const p110 = context.project(bounds.maxX, bounds.maxY, bounds.minZ)
  const p001 = context.project(bounds.minX, bounds.minY, bounds.maxZ)
  const p101 = context.project(bounds.maxX, bounds.minY, bounds.maxZ)
  const p011 = context.project(bounds.minX, bounds.maxY, bounds.maxZ)
  const p111 = context.project(bounds.maxX, bounds.maxY, bounds.maxZ)
  const color = brick.color
  if (part.shape === 'cylinder' || part.shape === 'shade' || part.shape === 'leaf') {
    const centerX = (bounds.minX + bounds.maxX) / 2
    const centerZ = (bounds.minZ + bounds.maxZ) / 2
    const top = context.project(centerX, bounds.maxY, centerZ)
    const bottom = context.project(centerX, bounds.minY, centerZ)
    const xRadiusPoint = context.project(bounds.maxX, bounds.maxY, centerZ)
    const zRadiusPoint = context.project(centerX, bounds.maxY, bounds.maxZ)
    const rx = Math.max(1, Math.abs(xRadiusPoint[0] - top[0]))
    const ry = Math.max(1, Math.abs(zRadiusPoint[1] - top[1]))
    const topShape = ellipse(top[0], top[1], rx, ry, color, '#56483f', 1, 0.55)
    const stud = part.studded && options.showStuds ? circle(top[0], top[1], Math.max(0.8, Math.min(rx, ry) * 0.38), shade(color, 0.62)) : ''
    if (context.camera === 'top') return topShape + stud
    if (context.camera === 'front') return rect(Math.min(p010[0], p110[0]), Math.min(p010[1], p000[1]), Math.abs(p110[0] - p010[0]), Math.abs(p000[1] - p010[1]), color, '#56483f', 1, 0.55)
    const side = polygon([p010, p110, p100, p000], shade(color, 0.78), '#4b4038', 1, 0.55)
    return side + ellipse(top[0], top[1], rx, ry, shade(color, 1.08), '#4b4038', 1, 0.55) + stud
  }
  if (part.shape === 'cone') {
    const centerX = (bounds.minX + bounds.maxX) / 2
    const centerZ = (bounds.minZ + bounds.maxZ) / 2
    const apex = context.project(centerX, bounds.maxY, centerZ)
    if (context.camera === 'top') return ellipse(context.project(centerX, bounds.minY, centerZ)[0], context.project(centerX, bounds.minY, centerZ)[1], Math.abs(p111[0] - p000[0]) / 2, Math.abs(p111[1] - p000[1]) / 2, color, '#56483f', 1, 0.55)
    return polygon([p000, p100, apex], color, '#4b4038', 1, 0.55) + polygon([p001, p101, apex], shade(color, 0.78), '#4b4038', 1, 0.55)
  }
  if (context.camera === 'top') {
    const minX = Math.min(p000[0], p111[0]), minY = Math.min(p000[1], p111[1])
    return rect(minX, minY, Math.abs(p111[0] - p000[0]), Math.abs(p111[1] - p000[1]), color, '#56483f', 1, 0.55)
  }
  if (context.camera === 'front') {
    const minX = Math.min(p010[0], p110[0]), minY = Math.min(p010[1], p000[1])
    return rect(minX, minY, Math.abs(p110[0] - p010[0]), Math.abs(p000[1] - p010[1]), color, '#56483f', 1, 0.55)
  }
  let output = polygon([p010, p110, p111, p011], shade(color, 1.1), '#4b4038', 1, 0.55)
  output += polygon([p010, p011, p001, p000], shade(color, 0.7), '#4b4038', 1, 0.55)
  output += polygon([p110, p111, p101, p100], shade(color, 0.84), '#4b4038', 1, 0.55)
  // The z-facing face is essential for thin wall-mounted parts such as screens,
  // frames and artwork. It also gives ordinary bricks a readable front face.
  output += polygon([p001, p101, p111, p011], shade(color, 0.92), '#4b4038', 1, 0.55)
  if (part.studded && options.showStuds) {
    const partWidth = Math.max(1, Math.floor(bounds.maxX - bounds.minX))
    const partDepth = Math.max(1, Math.floor(bounds.maxZ - bounds.minZ))
    for (let x = 0; x < partWidth; x += 1) for (let z = 0; z < partDepth; z += 1) {
      const point = context.project(bounds.minX + x + 0.5, bounds.maxY + 0.03, bounds.minZ + z + 0.5)
      output += '<circle cx="' + point[0].toFixed(1) + '" cy="' + point[1].toFixed(1) + '" r="1.0" fill="' + shade(color, 0.62) + '" opacity="0.6" />'
    }
  }
  return output
}

function roomShell(scene: RoomScene, context: CameraContext, options: RenderOptions) {
  if (context.camera === 'top') {
    const a = context.project(-scene.room.width / 2, 0, -scene.room.depth / 2)
    const b = context.project(scene.room.width / 2, 0, scene.room.depth / 2)
    let output = rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), scene.room.floorColor, '#6c5140', 1, 0.8)
    if (options.showGrid) for (let x = -scene.room.width / 2; x <= scene.room.width / 2; x += 2) {
      const p1 = context.project(x, 0, -scene.room.depth / 2), p2 = context.project(x, 0, scene.room.depth / 2)
      output += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '" stroke="#ffffff" stroke-opacity="0.18" />'
    }
    return output
  }
  const floor = [context.project(-scene.room.width / 2, 0, -scene.room.depth / 2), context.project(scene.room.width / 2, 0, -scene.room.depth / 2), context.project(scene.room.width / 2, 0, scene.room.depth / 2), context.project(-scene.room.width / 2, 0, scene.room.depth / 2)]
  let output = polygon(floor, scene.room.floorColor, '#6c5140', 1, 0.8)
  const wallColor = scene.room.wallColor
  const wallOpacity = 0.78
  const h = context.shellHeight
  if (scene.room.walls.includes('back')) output += polygon([context.project(-scene.room.width / 2, 0, -scene.room.depth / 2), context.project(scene.room.width / 2, 0, -scene.room.depth / 2), context.project(scene.room.width / 2, h, -scene.room.depth / 2), context.project(-scene.room.width / 2, h, -scene.room.depth / 2)], wallColor, '#9b8873', wallOpacity, 0.6)
  if (scene.room.walls.includes('left')) output += polygon([context.project(-scene.room.width / 2, 0, -scene.room.depth / 2), context.project(-scene.room.width / 2, 0, scene.room.depth / 2), context.project(-scene.room.width / 2, h, scene.room.depth / 2), context.project(-scene.room.width / 2, h, -scene.room.depth / 2)], shade(wallColor, 0.92), '#9b8873', wallOpacity, 0.6)
  if (scene.room.walls.includes('right')) output += polygon([context.project(scene.room.width / 2, 0, -scene.room.depth / 2), context.project(scene.room.width / 2, 0, scene.room.depth / 2), context.project(scene.room.width / 2, h, scene.room.depth / 2), context.project(scene.room.width / 2, h, -scene.room.depth / 2)], shade(wallColor, 0.82), '#9b8873', wallOpacity * 0.85, 0.6)
  return output
}

function elementShadow(scene: RoomScene, context: CameraContext) {
  let output = ''
  for (const element of scene.elements) {
    const bounds = elementBounds(scene, element.id)
    if (!bounds || bounds.minY > 1.2 || ['window', 'curtain', 'photo-frame', 'clock', 'wreath', 'lights', 'stocking', 'wall-art', 'television'].includes(element.kind)) continue
    const pad = 0.35
    const points = [
      context.project(bounds.minX - pad, 0.02, bounds.minZ - pad),
      context.project(bounds.maxX + pad, 0.02, bounds.minZ - pad),
      context.project(bounds.maxX + pad, 0.02, bounds.maxZ + pad),
      context.project(bounds.minX - pad, 0.02, bounds.maxZ + pad),
    ]
    output += polygon(points, '#3c2e27', 'none', 0.14, 0)
  }
  return output
}

function renderPreviewMarkup(scene: RoomScene, options: RenderOptions = {}) {
  const width = options.width || 1200
  const height = options.height || 800
  const camera = options.camera || 'isometric'
  const fit = options.fit || 'room'
  const context = makeCameraContext(scene, width, height, camera, fit)
  const normalized = { showStuds: true, showShadows: true, ...options, camera }
  let output = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">'
  output += '<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4f2f8"/><stop offset="1" stop-color="#f8f4ee"/></linearGradient></defs>'
  output += rect(0, 0, width, height, options.background || 'url(#bg)', 'none', 1, 0)
  output += roomShell(scene, context, normalized)
  if (options.showShadows !== false && camera !== 'front') output += elementShadow(scene, context)
  const bricks = [...scene.bricks].sort((a, b) => {
    const ba = brickBounds(a), bb = brickBounds(b)
    const da = context.depth(ba.minX, ba.minY, ba.minZ)
    const db = context.depth(bb.minX, bb.minY, bb.minZ)
    if (da !== db) return da - db
    return ba.minY - bb.minY
  })
  for (const brick of bricks) {
    const outputBrick = brickSvg(brick, context, normalized)
    const highlighted = options.highlightIds?.includes(brick.id)
    output += highlighted ? '<g stroke="#f5c542" stroke-width="2.2" stroke-linejoin="round">' + outputBrick + '</g>' : outputBrick
  }
  if (options.showLabels) {
    for (const element of scene.elements) {
      const bounds = elementBounds(scene, element.id)
      if (!bounds) continue
      const point = context.project((bounds.minX + bounds.maxX) / 2, bounds.maxY + 0.5, (bounds.minZ + bounds.maxZ) / 2)
      output += '<text x="' + point[0].toFixed(1) + '" y="' + point[1].toFixed(1) + '" font-family="sans-serif" font-size="12" text-anchor="middle" fill="#302820" paint-order="stroke" stroke="#fffaf4" stroke-width="3">' + escapeXml(element.name) + '</text>'
    }
  }
  output += '<text x="24" y="34" font-family="sans-serif" font-size="18" fill="#302820">' + escapeXml(scene.metadata.name) + '</text>'
  output += '</svg>'
  return { markup: output, width, height }
}

export async function renderScenePng(scene: RoomScene, options: RenderOptions = {}) {
  const rendered = renderPreviewMarkup(scene, options)
  return sharp(Buffer.from(rendered.markup)).png().toBuffer()
}
