import sharp from 'sharp'
import { getPart } from './catalog.js'
import { assemblyBounds, brickBounds } from './collision.js'
import type { Brick, RenderOptions, RenderResult, RoomScene } from './types.js'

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

function polygon(points: Array<[number, number]>, fill: string, stroke = '#4b4038', opacity = 1) {
  return '<polygon points="' + points.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ') + '" fill="' + escapeXml(fill) + '" stroke="' + stroke + '" stroke-width="0.7" opacity="' + opacity + '" />'
}

function rect(x: number, y: number, w: number, h: number, fill: string, stroke = '#4b4038', opacity = 1) {
  return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="1" fill="' + escapeXml(fill) + '" stroke="' + stroke + '" stroke-width="0.7" opacity="' + opacity + '" />'
}

type Projection = (x: number, y: number, z: number) => [number, number]

function isometricProjection(scene: RoomScene, width: number, height: number): Projection {
  const scale = Math.min((width - 100) / (scene.room.width + scene.room.depth), (height - 180) / (scene.room.height + (scene.room.width + scene.room.depth) * 0.45))
  const cx = width / 2
  const floorY = height - 90
  return (x, y, z) => [cx + (x - z) * scale * 0.86, floorY - y * scale * 0.95 + (x + z) * scale * 0.42]
}

function topProjection(scene: RoomScene, width: number, height: number): Projection {
  const scale = Math.min((width - 80) / scene.room.width, (height - 80) / scene.room.depth)
  const cx = width / 2
  const cy = height / 2
  return (x, _y, z) => [cx + x * scale, cy + z * scale]
}

function frontProjection(scene: RoomScene, width: number, height: number): Projection {
  const scale = Math.min((width - 80) / scene.room.width, (height - 80) / scene.room.height)
  const cx = width / 2
  const floorY = height - 40
  return (x, y, _z) => [cx + x * scale, floorY - y * scale]
}

function brickSvg(brick: Brick, projection: Projection, scene: RoomScene, options: RenderOptions) {
  const bounds = brickBounds(brick)
  const p000 = projection(bounds.minX, bounds.minY, bounds.minZ)
  const p100 = projection(bounds.maxX, bounds.minY, bounds.minZ)
  const p010 = projection(bounds.minX, bounds.maxY, bounds.minZ)
  const p110 = projection(bounds.maxX, bounds.maxY, bounds.minZ)
  const p001 = projection(bounds.minX, bounds.minY, bounds.maxZ)
  const p101 = projection(bounds.maxX, bounds.minY, bounds.maxZ)
  const p011 = projection(bounds.minX, bounds.maxY, bounds.maxZ)
  const p111 = projection(bounds.maxX, bounds.maxY, bounds.maxZ)
  const color = brick.color
  const isTop = options.camera === 'top'
  if (isTop) return rect(Math.min(p000[0], p111[0]), Math.min(p000[1], p111[1]), Math.abs(p111[0] - p000[0]), Math.abs(p111[1] - p000[1]), color, '#5a4b43')
  if (options.camera === 'front') return rect(Math.min(p010[0], p110[0]), Math.min(p010[1], p000[1]), Math.abs(p110[0] - p010[0]), Math.abs(p000[1] - p010[1]), color, '#5a4b43')
  let output = polygon([p010, p110, p111, p011], shade(color, 1.08))
  output += polygon([p010, p011, p001, p000], shade(color, 0.72))
  output += polygon([p110, p111, p101, p100], shade(color, 0.86))
  const part = getPart(brick.partId)
  if (part.studded) {
    const width = Math.max(1, Math.floor(bounds.maxX - bounds.minX))
    const depth = Math.max(1, Math.floor(bounds.maxZ - bounds.minZ))
    for (let x = 0; x < width; x += 1) for (let z = 0; z < depth; z += 1) {
      const point = projection(bounds.minX + x + 0.5, bounds.maxY + 0.03, bounds.minZ + z + 0.5)
      output += '<circle cx="' + point[0].toFixed(1) + '" cy="' + point[1].toFixed(1) + '" r="1.1" fill="' + shade(color, 0.72) + '" opacity="0.8" />'
    }
  }
  return output
}

function roomShell(scene: RoomScene, projection: Projection, options: RenderOptions) {
  if (options.camera === 'top') {
    const a = projection(-scene.room.width / 2, 0, -scene.room.depth / 2)
    const b = projection(scene.room.width / 2, 0, scene.room.depth / 2)
    let output = rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), scene.room.floorColor, '#513d2e')
    if (options.showGrid) for (let x = -scene.room.width / 2; x <= scene.room.width / 2; x += 2) {
      const p1 = projection(x, 0, -scene.room.depth / 2), p2 = projection(x, 0, scene.room.depth / 2)
      output += '<line x1="' + p1[0] + '" y1="' + p1[1] + '" x2="' + p2[0] + '" y2="' + p2[1] + '" stroke="#ffffff" stroke-opacity="0.25" />'
    }
    return output
  }
  const floor = [projection(-scene.room.width / 2, 0, -scene.room.depth / 2), projection(scene.room.width / 2, 0, -scene.room.depth / 2), projection(scene.room.width / 2, 0, scene.room.depth / 2), projection(-scene.room.width / 2, 0, scene.room.depth / 2)]
  let output = polygon(floor, scene.room.floorColor, '#513d2e')
  const wallColor = scene.room.wallColor
  if (scene.room.walls.includes('back')) {
    output += polygon([projection(-scene.room.width / 2, 0, -scene.room.depth / 2), projection(scene.room.width / 2, 0, -scene.room.depth / 2), projection(scene.room.width / 2, scene.room.height, -scene.room.depth / 2), projection(-scene.room.width / 2, scene.room.height, -scene.room.depth / 2)], wallColor, '#9b8873', 0.92)
  }
  if (scene.room.walls.includes('left')) {
    output += polygon([projection(-scene.room.width / 2, 0, -scene.room.depth / 2), projection(-scene.room.width / 2, 0, scene.room.depth / 2), projection(-scene.room.width / 2, scene.room.height, scene.room.depth / 2), projection(-scene.room.width / 2, scene.room.height, -scene.room.depth / 2)], shade(wallColor, 0.92), '#9b8873', 0.86)
  }
  if (scene.room.walls.includes('right')) {
    output += polygon([projection(scene.room.width / 2, 0, -scene.room.depth / 2), projection(scene.room.width / 2, 0, scene.room.depth / 2), projection(scene.room.width / 2, scene.room.height, scene.room.depth / 2), projection(scene.room.width / 2, scene.room.height, -scene.room.depth / 2)], shade(wallColor, 0.82), '#9b8873', 0.56)
  }
  return output
}

export function renderSceneSvg(scene: RoomScene, options: RenderOptions = {}): RenderResult {
  const width = options.width || 1200
  const height = options.height || 800
  const camera = options.camera || 'isometric'
  const normalized = { ...options, camera }
  const projection = camera === 'top' ? topProjection(scene, width, height) : camera === 'front' ? frontProjection(scene, width, height) : isometricProjection(scene, width, height)
  let output = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">'
  output += '<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dff1fb"/><stop offset="1" stop-color="#f6f8f7"/></linearGradient></defs>'
  output += rect(0, 0, width, height, options.background || 'url(#bg)', 'none')
  output += roomShell(scene, projection, normalized)
  const bricks = [...scene.bricks].sort((a, b) => {
    const ba = brickBounds(a), bb = brickBounds(b)
    return (ba.minX + ba.minZ + ba.minY) - (bb.minX + bb.minZ + bb.minY)
  })
  for (const brick of bricks) {
    const outputBrick = brickSvg(brick, projection, scene, normalized)
    const highlighted = options.highlightIds?.includes(brick.id)
    output += highlighted ? '<g stroke="#f5c542" stroke-width="2">' + outputBrick + '</g>' : outputBrick
  }
  if (options.showLabels) {
    for (const element of scene.elements) {
      const bounds = assemblyBounds(scene, element.id)
      if (!bounds) continue
      const point = projection((bounds.minX + bounds.maxX) / 2, bounds.maxY + 0.5, (bounds.minZ + bounds.maxZ) / 2)
      output += '<text x="' + point[0].toFixed(1) + '" y="' + point[1].toFixed(1) + '" font-family="sans-serif" font-size="12" text-anchor="middle" fill="#302820">' + escapeXml(element.name) + '</text>'
    }
  }
  output += '<text x="24" y="34" font-family="sans-serif" font-size="18" fill="#302820">' + escapeXml(scene.metadata.name) + '</text>'
  output += '</svg>'
  return { svg: output, width, height }
}

export async function renderScenePng(scene: RoomScene, options: RenderOptions = {}) {
  const rendered = renderSceneSvg(scene, options)
  return sharp(Buffer.from(rendered.svg)).png().toBuffer()
}
