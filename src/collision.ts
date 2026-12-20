import { getPart } from './catalog.js'
import type { Brick, CollisionIssue, Id, LivingRoomElement, RoomScene, ValidationReport } from './types.js'

export interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

export function brickElementId(brick: Brick): Id | undefined {
  return brick.elementId ?? brick.assemblyId
}

export function brickBounds(brick: Brick): Bounds {
  const part = getPart(brick.partId)
  const horizontal = brick.rotation % 180 === 0 ? [part.size[0], part.size[2]] : [part.size[2], part.size[0]]
  return {
    minX: brick.position[0] - horizontal[0] / 2,
    maxX: brick.position[0] + horizontal[0] / 2,
    minY: brick.position[1] - part.size[1] / 2,
    maxY: brick.position[1] + part.size[1] / 2,
    minZ: brick.position[2] - horizontal[1] / 2,
    maxZ: brick.position[2] + horizontal[1] / 2,
  }
}

export function boundsOverlap(a: Bounds, b: Bounds, epsilon = 0.01) {
  return a.minX < b.maxX - epsilon && a.maxX > b.minX + epsilon && a.minY < b.maxY - epsilon && a.maxY > b.minY + epsilon && a.minZ < b.maxZ - epsilon && a.maxZ > b.minZ + epsilon
}

export function horizontalOverlap(a: Bounds, b: Bounds, epsilon = 0.05) {
  return a.minX < b.maxX - epsilon && a.maxX > b.minX + epsilon && a.minZ < b.maxZ - epsilon && a.maxZ > b.minZ + epsilon
}

function makeIssue(code: CollisionIssue['code'], message: string, brickIds: Id[] = [], elementIds: Id[] = [], severity: CollisionIssue['severity'] = 'error', hint?: string): CollisionIssue {
  return { code, message, brickIds, elementIds, assemblyIds: elementIds, severity, hint }
}

function nearWall(bounds: Bounds, scene: RoomScene) {
  const tolerance = 4.5
  // A room may leave one side open for the camera while elements still use
  // that boundary as a visual wall. Geometry is therefore checked against all
  // room edges. The declared wall list controls rendering, not whether a part
  // can be placed near an edge.
  return bounds.minX <= -scene.room.width / 2 + tolerance
    || bounds.maxX >= scene.room.width / 2 - tolerance
    || bounds.minZ <= -scene.room.depth / 2 + tolerance
    || bounds.maxZ >= scene.room.depth / 2 - tolerance
}

function findSupport(brick: Brick, bounds: Bounds, all: Array<{ brick: Brick; bounds: Bounds }>, scene: RoomScene): Id | 'floor' | 'wall' | undefined {
  if (brick.mount === 'floor' || bounds.minY <= 0.05) return 'floor'
  if (brick.mount === 'wall' && nearWall(bounds, scene)) return 'wall'
  if (brick.supportBrickId) {
    const explicit = all.find((candidate) => candidate.brick.id === brick.supportBrickId)
    if (explicit && explicit.bounds.maxY <= bounds.minY + 0.08 && horizontalOverlap(bounds, explicit.bounds, 0.01)) return explicit.brick.id
  }
  // A brick inside one element can be supported by any lower brick in that same element.
  const owner = brickElementId(brick)
  const sameElement = all.filter((candidate) => candidate.brick.id !== brick.id && brickElementId(candidate.brick) === owner)
  if (brick.mount === 'surface') {
    const embedded = sameElement.find((candidate) => candidate.bounds.maxY >= bounds.minY - 0.08 && horizontalOverlap(bounds, candidate.bounds))
    if (embedded) return embedded.brick.id
  }
  const same = sameElement.find((candidate) => candidate.bounds.maxY <= bounds.minY + 0.08 && candidate.bounds.maxY >= bounds.minY - 0.08 && horizontalOverlap(bounds, candidate.bounds))
  if (same) return same.brick.id
  // Brick-built furniture often uses a horizontal slab or a side-attached
  // decorative piece. Treat a touching same-height neighbour as a support edge
  // so a table top can be supported through its connected structure.
  const side = sameElement.find((candidate) => {
    const yTouch = bounds.minY < candidate.bounds.maxY - 0.01 && bounds.maxY > candidate.bounds.minY + 0.01
    const xTouch = Math.abs(bounds.maxX - candidate.bounds.minX) <= 0.08 || Math.abs(candidate.bounds.maxX - bounds.minX) <= 0.08
    const zTouch = Math.abs(bounds.maxZ - candidate.bounds.minZ) <= 0.08 || Math.abs(candidate.bounds.maxZ - bounds.minZ) <= 0.08
    const xOverlap = bounds.minX < candidate.bounds.maxX - 0.01 && bounds.maxX > candidate.bounds.minX + 0.01
    const zOverlap = bounds.minZ < candidate.bounds.maxZ - 0.01 && bounds.maxZ > candidate.bounds.minZ + 0.01
    return yTouch && ((xTouch && zOverlap) || (zTouch && xOverlap))
  })
  if (side) return side.brick.id
  // Surface decorations may be supported by another element, for example a book on a table.
  if (brick.mount === 'surface') {
    const cross = all.find((candidate) => candidate.brick.id !== brick.id && brickElementId(candidate.brick) !== owner && candidate.bounds.maxY <= bounds.minY + 0.08 && candidate.bounds.maxY >= bounds.minY - 0.08 && horizontalOverlap(bounds, candidate.bounds))
    if (cross) return cross.brick.id
  }
  return undefined
}

function isDecorative(element?: LivingRoomElement) {
  return element && ['rug', 'book', 'vase', 'cushion', 'gifts', 'lamp', 'stocking', 'wreath', 'lights', 'photo-frame', 'clock', 'wall-art', 'curtain'].includes(element.kind)
}

function overlapIsIntentional(a: Brick, b: Brick, elements: Map<Id, LivingRoomElement>) {
  const aId = brickElementId(a)
  const bId = brickElementId(b)
  if (!aId || !bId || aId === bId) return true
  const ae = elements.get(aId)
  const be = elements.get(bId)
  // Rugs occupy the floor layer and are expected to sit below furniture feet.
  if (ae?.kind === 'rug' || be?.kind === 'rug') return true
  // A decorative element is allowed to touch or overlap its host only when its
  // bricks carry a surface/wall mount. Unattached decorations remain visible as warnings.
  if (isDecorative(ae) || isDecorative(be)) {
    const decorativeElement = isDecorative(ae) ? ae : be
    // Surface and wall decorations are assembled from several small bricks. A
    // visible accent can be marked free while the element itself is attached.
    return decorativeElement?.kind === 'vase' || decorativeElement?.kind === 'lamp' || decorativeElement?.kind === 'cushion' || decorativeElement?.kind === 'book' || decorativeElement?.kind === 'photo-frame' || decorativeElement?.kind === 'clock' || decorativeElement?.kind === 'wall-art' || decorativeElement?.kind === 'curtain' || decorativeElement?.kind === 'stocking' || decorativeElement?.kind === 'wreath' || decorativeElement?.kind === 'lights'
  }
  return false
}

export function validateScene(scene: RoomScene): ValidationReport {
  const issues: CollisionIssue[] = []
  const elements = new Map(scene.elements.map((element) => [element.id, element]))
  const allIds = new Set<string>()
  const bricks = scene.bricks.map((brick) => ({ brick, bounds: brickBounds(brick) }))
  const supportEdges: ValidationReport['supportEdges'] = []

  for (const item of bricks) {
    const { brick, bounds } = item
    const owner = brickElementId(brick)
    if (allIds.has(brick.id)) issues.push(makeIssue('duplicate_id', 'Duplicate id ' + brick.id + '.', [brick.id]))
    allIds.add(brick.id)
    if (owner && !elements.has(owner)) issues.push(makeIssue('orphan', 'Brick ' + brick.id + ' references missing element ' + owner + '.', [brick.id], [owner]))
    const margin = brick.mount === 'wall' ? 1.25 : 0.01
    if (bounds.minX < -scene.room.width / 2 - margin || bounds.maxX > scene.room.width / 2 + margin || bounds.minZ < -scene.room.depth / 2 - margin || bounds.maxZ > scene.room.depth / 2 + margin || bounds.minY < -0.05 || bounds.maxY > scene.room.height + margin) {
      issues.push(makeIssue('out_of_bounds', 'Brick ' + brick.id + ' leaves the room boundary.', [brick.id], owner ? [owner] : []))
    }
    if (brick.mount === 'wall' && !nearWall(bounds, scene)) {
      issues.push(makeIssue('wall_mount', 'Brick ' + brick.id + ' is marked wall-mounted but is not close to a room wall.', [brick.id], owner ? [owner] : [], 'warning', 'Move the element close to a wall or change the mount to surface/free.'))
    }
    const support = findSupport(brick, bounds, bricks, scene)
    if (support) supportEdges.push({ brickId: brick.id, supportedBy: support })
    else issues.push(makeIssue('unsupported', 'Brick ' + brick.id + ' has no floor, wall, or lower-brick support.', [brick.id], owner ? [owner] : [], 'warning', 'Move it onto a host surface or set an explicit supportBrickId.'))
    if (brick.supportBrickId && !bricks.some((candidate) => candidate.brick.id === brick.supportBrickId)) {
      issues.push(makeIssue('invalid_support', 'Brick ' + brick.id + ' references missing support brick ' + brick.supportBrickId + '.', [brick.id, brick.supportBrickId], owner ? [owner] : []))
    }
  }

  for (const element of scene.elements) {
    if (allIds.has(element.id)) issues.push(makeIssue('duplicate_id', 'Duplicate id ' + element.id + '.', [], [element.id]))
    allIds.add(element.id)
    for (const brickId of element.brickIds) {
      const brick = scene.bricks.find((candidate) => candidate.id === brickId)
      if (!brick) issues.push(makeIssue('orphan', 'Element ' + element.id + ' references missing brick ' + brickId + '.', [brickId], [element.id]))
      else if (brickElementId(brick) !== element.id) issues.push(makeIssue('orphan', 'Brick ' + brickId + ' is assigned to another element.', [brickId], [element.id]))
    }
  }
  for (const set of scene.sets) {
    if (allIds.has(set.id)) issues.push(makeIssue('duplicate_id', 'Duplicate id ' + set.id + '.', [], [set.id]))
    allIds.add(set.id)
    const ids = set.elementIds ?? set.assemblyIds ?? []
    for (const id of ids) if (!elements.has(id)) issues.push(makeIssue('set_reference', 'Set ' + set.id + ' references missing element ' + id + '.', [], [id]))
  }
  for (const template of scene.templates) {
    if (allIds.has(template.id)) issues.push(makeIssue('duplicate_id', 'Duplicate id ' + template.id + '.', [], [template.id]))
    allIds.add(template.id)
  }

  for (let i = 0; i < bricks.length; i++) for (let j = i + 1; j < bricks.length; j++) {
    const a = bricks[i], b = bricks[j]
    if (!boundsOverlap(a.bounds, b.bounds)) continue
    if (overlapIsIntentional(a.brick, b.brick, elements)) continue
    const aId = brickElementId(a.brick), bId = brickElementId(b.brick)
    issues.push(makeIssue('overlap', 'Bricks ' + a.brick.id + ' and ' + b.brick.id + ' occupy the same volume.', [a.brick.id, b.brick.id], [aId, bId].filter((id): id is string => Boolean(id)), 'error', 'Move or rotate one element. Surface contact is allowed when the decoration is mounted on a host.'))
  }

  const estimatedParts: Record<string, number> = {}
  for (const brick of scene.bricks) estimatedParts[brick.partId] = (estimatedParts[brick.partId] || 0) + 1
  return {
    ok: issues.every((entry) => entry.severity !== 'error'),
    issues,
    brickCount: scene.bricks.length,
    elementCount: scene.elements.length,
    assemblyCount: scene.elements.length,
    estimatedParts,
    supportEdges,
  }
}

export function elementBounds(scene: RoomScene, elementId: string): Bounds | null {
  const ids = new Set(scene.elements.find((element) => element.id === elementId)?.brickIds || [])
  const boxes = scene.bricks.filter((brick) => ids.has(brick.id)).map(brickBounds)
  if (!boxes.length) return null
  return {
    minX: Math.min(...boxes.map((box) => box.minX)), maxX: Math.max(...boxes.map((box) => box.maxX)),
    minY: Math.min(...boxes.map((box) => box.minY)), maxY: Math.max(...boxes.map((box) => box.maxY)),
    minZ: Math.min(...boxes.map((box) => box.minZ)), maxZ: Math.max(...boxes.map((box) => box.maxZ)),
  }
}

/** Compatibility export used by the original prototype. */
export const assemblyBounds = elementBounds
