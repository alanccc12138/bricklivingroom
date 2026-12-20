import { buildElement } from './templates.js'
import { listParts } from './catalog.js'
import { elementBounds, brickElementId, validateScene } from './collision.js'
import { getRoomTemplate, listRoomTemplates } from './room-templates.js'
import type { AxisRotation, Brick, BrickColor, ElementKind, ElementRole, ElementSet, LivingRoomElement, Id, RoomScene, ToolResult } from './types.js'

function clone<T>(value: T): T { return structuredClone(value) }

export function createBlankScene(options: Partial<RoomScene['room']> = {}): RoomScene {
  return {
    schemaVersion: 1,
    metadata: { name: 'Living room', source: 'manual' },
    room: {
      width: options.width || 32, depth: options.depth || 24, height: options.height || 16,
      walls: options.walls || ['back', 'left', 'right'], floorColor: options.floorColor || '#a87955', wallColor: options.wallColor || '#eadfce',
    },
    bricks: [], elements: [], sets: [], templates: [],
  }
}

function normalizeScene(scene: RoomScene): RoomScene {
  const normalized = clone(scene)
  normalized.schemaVersion = 1
  normalized.metadata ||= { name: 'Living room', source: 'import' }
  normalized.elements ||= []
  normalized.sets ||= []
  normalized.templates ||= []
  for (const brick of normalized.bricks) if (!brick.elementId && brick.assemblyId) brick.elementId = brick.assemblyId
  for (const set of normalized.sets) {
    if (!set.elementIds && set.assemblyIds) set.elementIds = [...set.assemblyIds]
    if (!set.elementIds) set.elementIds = []
  }
  return normalized
}

function rotateXZ(x: number, z: number, rotation: AxisRotation): [number, number] {
  if (rotation === 90) return [-z, x]
  if (rotation === 180) return [-x, -z]
  if (rotation === 270) return [z, -x]
  return [x, z]
}

function nextId(scene: RoomScene, prefix: string) {
  const used = new Set([...scene.bricks.map((brick) => brick.id), ...scene.elements.map((element) => element.id), ...scene.sets.map((set) => set.id), ...scene.templates.map((template) => template.id)])
  let index = 1
  while (used.has(prefix + '-' + String(index).padStart(3, '0'))) index++
  return prefix + '-' + String(index).padStart(3, '0')
}

function failed(engine: SceneEngine, message: string, validation = engine.validate()): ToolResult {
  return { ok: false, message, sceneVersion: engine.version, changedIds: [], validation }
}

function roleForKind(kind: ElementKind): ElementRole {
  if (['window', 'curtain', 'fireplace', 'television'].includes(kind)) return 'architecture'
  if (['sofa', 'armchair', 'coffee-table', 'side-table', 'bookcase', 'sideboard', 'lamp', 'plant', 'piano', 'cabinet', 'rug'].includes(kind)) return 'furniture'
  if (['christmas-tree', 'wreath', 'lights', 'gifts', 'stocking'].includes(kind)) return 'seasonal'
  return 'decoration'
}

function normalizeRotation(value: AxisRotation | undefined): AxisRotation { return value === undefined ? 0 : value }

export class SceneEngine {
  private current: RoomScene
  private history: RoomScene[] = []
  version = 0

  constructor(scene = createBlankScene()) {
    this.current = normalizeScene(scene)
    const validation = validateScene(this.current)
    if (!validation.ok) throw new Error('Cannot load invalid scene: ' + validation.issues.map((entry) => entry.message).join(' '))
  }

  get scene() { return clone(this.current) }
  get parts() { return listParts() }
  validate() { return validateScene(this.current) }
  listRoomTemplates() { return listRoomTemplates() }

  private commit(next: RoomScene, message: string, changedIds: Id[] = [], data?: unknown): ToolResult {
    const validation = validateScene(next)
    if (!validation.ok) return failed(this, message + ' ' + validation.issues.filter((entry) => entry.severity === 'error').map((entry) => entry.message).join(' '), validation)
    this.history.push(clone(this.current))
    this.current = normalizeScene(next)
    this.version++
    return { ok: true, message, sceneVersion: this.version, changedIds, validation, data }
  }

  addElement(kind: ElementKind, options: { x: number; z: number; rotation?: AxisRotation; color?: BrickColor; name?: string; setId?: string; parentElementId?: string; notes?: string; style?: Record<string, string | number | boolean> }): ToolResult {
    const rotation = normalizeRotation(options.rotation)
    let template
    try { template = buildElement(kind, { ...(options.style || {}), color: options.color, name: options.name }) } catch (error) { return failed(this, error instanceof Error ? error.message : 'Unknown element template.') }
    const elementId = nextId(this.current, 'element')
    const brickIds: string[] = []
    const bricks: Brick[] = template.bricks.map((source, index) => {
      const [localX, localZ] = rotateXZ(source.position[0], source.position[2], rotation)
      const id = elementId + '-brick-' + String(index + 1).padStart(3, '0')
      brickIds.push(id)
      const normalizedSource = { ...source, elementId, assemblyId: elementId }
      return { ...normalizedSource, id, position: [options.x + localX, source.position[1], options.z + localZ] as [number, number, number], rotation: ((source.rotation + rotation) % 360) as AxisRotation }
    })
    const element: LivingRoomElement = { id: elementId, kind, role: template.role || roleForKind(kind), name: options.name || template.name, brickIds, position: [options.x, options.z], rotation, style: options.style, setId: options.setId, templateId: kind, parentElementId: options.parentElementId, notes: options.notes }
    const next = clone(this.current)
    next.bricks.push(...bricks)
    next.elements.push(element)
    return this.commit(next, 'Placed ' + element.name + '.', [elementId, ...brickIds], { element })
  }

  addFurniture(kind: ElementKind, options: Parameters<SceneEngine['addElement']>[1]) { return this.addElement(kind, options) }

  addElementSet(name: string, items: Array<{ kind: ElementKind; x: number; z: number; rotation?: AxisRotation; color?: string; style?: Record<string, string | number | boolean>; parentElementId?: string }>, templateId?: string): ToolResult {
    const setId = nextId(this.current, 'set')
    let working = this.current
    const elementIds: string[] = []
    for (const item of items) {
      const temp = new SceneEngine(working)
      const placed = temp.addElement(item.kind, { ...item, setId })
      if (!placed.ok) return failed(this, 'Could not place set item ' + item.kind + '.', placed.validation)
      working = temp.scene
      const elementId = (placed.data as { element?: LivingRoomElement } | undefined)?.element?.id
      if (elementId) elementIds.push(elementId)
    }
    const set: ElementSet = { id: setId, name, elementIds, templateId }
    working.sets.push(set)
    return this.commit(working, 'Placed element set ' + name + '.', [setId, ...elementIds], { set })
  }

  applyRoomTemplate(templateId: string, options: { replace?: boolean } = {}): ToolResult {
    const template = getRoomTemplate(templateId)
    if (!template) return failed(this, 'Room template ' + templateId + ' was not found.')
    if (!options.replace && (this.current.bricks.length || this.current.elements.length)) return failed(this, 'The scene is not empty. Pass replace=true to apply a room template.')
    let working = createBlankScene(template.room)
    working.metadata = { ...working.metadata, name: template.name, description: template.description, style: template.style, source: 'template' }
    const grouped = new Map<string, typeof template.items>()
    for (const item of template.items) if (item.set) grouped.set(item.set, [...(grouped.get(item.set) || []), item])
    const groupedIndexes = new Set(template.items.filter((item) => item.set).map((item) => item))
    const addToWorking = (items: typeof template.items, setName?: string, templateSetId?: string) => {
      if (!items.length) return true
      const temp = new SceneEngine(working)
      const result = setName ? temp.addElementSet(setName, items.map(({ set: _set, ...item }) => item), templateSetId) : items.reduce((acc, item) => {
        if (!acc) return acc
        const placed = temp.addElement(item.kind, item)
        return placed.ok ? true : false
      }, true)
      if (typeof result === 'boolean' ? !result : !result.ok) return false
      working = temp.scene
      return true
    }
    for (const [setName, items] of grouped) {
      const definition = template.sets.find((set) => set.name === setName)
      if (!addToWorking(items, setName, template.id)) return failed(this, 'Could not place room template set ' + setName + '.')
    }
    const ungrouped = template.items.filter((item) => !groupedIndexes.has(item))
    if (!addToWorking(ungrouped)) return failed(this, 'Could not place ungrouped room template elements.')
    working.templates.push({ id: nextId(working, 'template'), templateId: template.id, name: template.name, setIds: working.sets.filter((set) => set.templateId === template.id).map((set) => set.id) })
    return this.commit(working, 'Applied room template ' + template.name + '.', working.elements.map((element) => element.id), { template: template.id })
  }

  moveElement(elementId: string, x: number, z: number, rotation?: AxisRotation): ToolResult {
    const element = this.current.elements.find((candidate) => candidate.id === elementId)
    if (!element) return failed(this, 'Element ' + elementId + ' was not found.')
    if (element.locked) return failed(this, 'Element ' + elementId + ' is locked.')
    const next = clone(this.current)
    const nextElement = next.elements.find((candidate) => candidate.id === elementId)!
    const targetRotation = normalizeRotation(rotation)
    const deltaRotation = ((targetRotation - element.rotation + 360) % 360) as AxisRotation
    for (const brick of next.bricks.filter((candidate) => brickElementId(candidate) === elementId)) {
      const [rotX, rotZ] = rotateXZ(brick.position[0] - element.position[0], brick.position[2] - element.position[1], deltaRotation)
      brick.position = [x + rotX, brick.position[1], z + rotZ]
      brick.rotation = ((brick.rotation + deltaRotation) % 360) as AxisRotation
    }
    nextElement.position = [x, z]
    nextElement.rotation = targetRotation
    return this.commit(next, 'Moved ' + element.name + '.', [elementId, ...element.brickIds])
  }

  nudgeElement(elementId: string, dx: number, dz: number): ToolResult {
    const element = this.current.elements.find((candidate) => candidate.id === elementId)
    if (!element) return failed(this, 'Element ' + elementId + ' was not found.')
    return this.moveElement(elementId, element.position[0] + dx, element.position[1] + dz, element.rotation)
  }

  duplicateElement(elementId: string, offset: [number, number] = [2, 2]): ToolResult {
    const element = this.current.elements.find((candidate) => candidate.id === elementId)
    if (!element) return failed(this, 'Element ' + elementId + ' was not found.')
    const result = this.addElement(element.kind, { x: element.position[0] + offset[0], z: element.position[1] + offset[1], rotation: element.rotation, name: element.name + ' copy', style: element.style, setId: element.setId, notes: element.notes })
    return result
  }

  moveBrick(brickId: string, position: [number, number, number], rotation?: AxisRotation): ToolResult {
    const next = clone(this.current)
    const brick = next.bricks.find((candidate) => candidate.id === brickId)
    if (!brick) return failed(this, 'Brick ' + brickId + ' was not found.')
    if (brick.locked) return failed(this, 'Brick ' + brickId + ' is locked.')
    brick.position = position
    if (rotation !== undefined) brick.rotation = rotation
    return this.commit(next, 'Moved brick ' + brickId + '.', [brickId])
  }

  paintBricks(brickIds: string[], color: BrickColor): ToolResult {
    const next = clone(this.current), changed: string[] = []
    for (const brick of next.bricks) if (brickIds.includes(brick.id) && !brick.locked) { brick.color = color; changed.push(brick.id) }
    if (!changed.length) return failed(this, 'No editable bricks matched.')
    return this.commit(next, 'Painted ' + changed.length + ' bricks.', changed)
  }

  removeElement(elementId: string): ToolResult {
    const element = this.current.elements.find((candidate) => candidate.id === elementId)
    if (!element) return failed(this, 'Element ' + elementId + ' was not found.')
    const next = clone(this.current), ids = new Set(element.brickIds)
    next.bricks = next.bricks.filter((brick) => !ids.has(brick.id))
    next.elements = next.elements.filter((candidate) => candidate.id !== elementId).map((candidate) => candidate.parentElementId === elementId ? { ...candidate, parentElementId: undefined } : candidate)
    for (const set of next.sets) set.elementIds = set.elementIds.filter((id) => id !== elementId)
    for (const brick of next.bricks) if (brick.supportBrickId && ids.has(brick.supportBrickId)) brick.supportBrickId = undefined
    return this.commit(next, 'Removed ' + element.name + '.', [elementId, ...element.brickIds])
  }

  /** Try nearby grid positions and return the first hard-collision-free repair. */
  repairElement(elementId: string, maxRadius = 6): ToolResult {
    const element = this.current.elements.find((candidate) => candidate.id === elementId)
    if (!element) return failed(this, 'Element ' + elementId + ' was not found.')
    const original = this.current
    for (let radius = 1; radius <= maxRadius; radius++) {
      for (const [dx, dz] of [[radius, 0], [-radius, 0], [0, radius], [0, -radius], [radius, radius], [-radius, radius], [radius, -radius], [-radius, -radius]] as Array<[number, number]>) {
        const temp = new SceneEngine(original)
        const result = temp.moveElement(elementId, element.position[0] + dx, element.position[1] + dz, element.rotation)
        if (result.ok) return this.commit(temp.scene, 'Repaired ' + element.name + ' by moving it to a clear position.', [elementId], { offset: [dx, dz] })
      }
    }
    return failed(this, 'No clear nearby position was found for ' + element.name + '.')
  }

  undo(): ToolResult {
    const previous = this.history.pop()
    if (!previous) return failed(this, 'There is nothing to undo.')
    this.current = previous
    this.version++
    return { ok: true, message: 'Undid the last change.', sceneVersion: this.version, changedIds: [], validation: validateScene(this.current) }
  }

  addTemplate(templateId: string, name = templateId): ToolResult {
    const id = nextId(this.current, 'template'), next = clone(this.current)
    next.templates.push({ id, templateId, name, setIds: [] })
    return this.commit(next, 'Registered room template ' + name + '.', [id])
  }

  save() { return JSON.stringify(this.current, null, 2) }

  load(scene: RoomScene) {
    const normalized = normalizeScene(scene), validation = validateScene(normalized)
    if (!validation.ok) return failed(this, 'The scene is invalid and was not loaded.', validation)
    this.history.push(clone(this.current)); this.current = normalized; this.version++
    return { ok: true, message: 'Loaded scene.', sceneVersion: this.version, changedIds: [], validation }
  }

  inspectElement(elementId: string) {
    const element = this.current.elements.find((candidate) => candidate.id === elementId)
    if (!element) return null
    return { ...element, bounds: elementBounds(this.current, elementId), bricks: this.current.bricks.filter((brick) => brickElementId(brick) === elementId) }
  }

  summary() {
    return {
      sceneVersion: this.version, metadata: this.current.metadata, room: this.current.room,
      brickCount: this.current.bricks.length, elementCount: this.current.elements.length,
      elements: this.current.elements.map((element) => ({ id: element.id, kind: element.kind, role: element.role, name: element.name, position: element.position, rotation: element.rotation, brickCount: element.brickIds.length, bounds: elementBounds(this.current, element.id), setId: element.setId })),
      sets: this.current.sets.map((set) => ({ id: set.id, name: set.name, elementIds: set.elementIds })),
      validation: this.validate(),
    }
  }
}
