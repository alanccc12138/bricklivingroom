import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createLivingRoomMcp } from '../src/mcp.js'
import { createBlankScene, SceneEngine } from '../src/engine.js'
import { renderScenePng } from '../src/renderer.js'
import type { ElementKind, RoomScene } from '../src/types.js'

type PhotoView = { camera: 'isometric' | 'top' | 'front'; fit?: 'room' | 'content' }
type ExtraElement = { kind: ElementKind; x: number; z: number; rotation?: 0 | 90 | 180 | 270; name: string; color?: string }

interface PhotoSetCase {
  id: string
  name: string
  templateId: string
  description: string
  views: PhotoView[]
  extras: ExtraElement[]
}

const cases: PhotoSetCase[] = [
  {
    id: 'living-room-a',
    name: 'Modern family room',
    templateId: 'modern-family',
    description: 'One wide reference photo with a sofa conversation group, media wall, coffee zone and a single corner plant.',
    views: [{ camera: 'isometric' }],
    extras: [
      { kind: 'book', x: 2, z: -1, name: 'Coffee-table book', color: '#513123' },
      { kind: 'photo-frame', x: -5, z: -11, name: 'Family photo', color: '#513123' },
      { kind: 'floor-lamp', x: -13, z: 8, name: 'Corner floor lamp', color: '#513123' },
      { kind: 'ottoman', x: 5, z: 5, name: 'Blue ottoman', color: '#7796a8' },
    ],
  },
  {
    id: 'living-room-b',
    name: 'Victorian reading room',
    templateId: 'victorian-reading-room',
    description: 'Three views expose the fireplace wall, reading chair, bookcase and layered coffee-table details.',
    views: [{ camera: 'isometric' }, { camera: 'top' }, { camera: 'front' }],
    extras: [
      { kind: 'book', x: 2, z: 0, name: 'Second open book', color: '#4e7294' },
      { kind: 'lamp', x: 6, z: 0, name: 'Side reading lamp', color: '#d1a34e' },
      { kind: 'floor-lamp', x: -6, z: 6, name: 'Reading floor lamp', color: '#6d432d' },
    ],
  },
  {
    id: 'living-room-c',
    name: 'Christmas gathering',
    templateId: 'christmas-gathering',
    description: 'Five views cover the seating, tree and gifts, fireplace decorations, wall lights and small accessories.',
    views: [
      { camera: 'isometric' },
      { camera: 'top' },
      { camera: 'front' },
      { camera: 'isometric', fit: 'content' },
      { camera: 'top', fit: 'content' },
    ],
    extras: [
      { kind: 'photo-frame', x: -7, z: -11, name: 'Holiday photo', color: '#513123' },
      { kind: 'book', x: 2, z: -1, name: 'Holiday story book', color: '#4e7294' },
      { kind: 'media-console', x: 10, z: -6, name: 'Holiday media console', color: '#2d1b15' },
    ],
  },
  {
    id: 'living-room-d',
    name: 'Designer lounge with piano',
    templateId: 'designer-lounge',
    description: 'Four-view fixture for an L-shaped sectional, recliner, console table and upright piano.',
    views: [{ camera: 'isometric' }, { camera: 'top' }, { camera: 'front' }, { camera: 'isometric', fit: 'content' }],
    extras: [],
  },
  {
    id: 'living-room-e',
    name: 'Eclectic salon with specialty furniture',
    templateId: 'eclectic-salon',
    description: 'Four-view fixture covering a chaise, round pouf, nesting tables, bar cart, built-in media wall, piano stool and fireplace bench.',
    views: [{ camera: 'isometric' }, { camera: 'top' }, { camera: 'front' }, { camera: 'isometric', fit: 'content' }],
    extras: [],
  },
  {
    id: 'living-room-reference',
    name: 'Photo reference living room',
    templateId: 'photo-reference',
    description: 'A visual regression fixture based on the attached sparse room reference with two sofas, an oval table and a wall shelf.',
    views: [{ camera: 'isometric' }, { camera: 'top' }],
    extras: [],
  },
]

const photoReferenceRoom = { width: 28, depth: 20, height: 14, walls: ['back', 'right'] as Array<'back' | 'right'>, floorColor: '#b9825b', wallColor: '#dfd0b8' }

function photoReferenceElements(): Array<{ kind: ElementKind; x: number; z: number; rotation?: 0 | 90 | 180 | 270; color?: string; style?: Record<string, string | number | boolean>; name: string }> {
  return [
    { kind: 'sofa', x: -7, z: -3, rotation: 90, color: '#d0a875', style: { accent: '#ad7d4e' }, name: 'Cream sofa' },
    { kind: 'sofa', x: 5, z: -7, rotation: 0, color: '#513123', style: { accent: '#2d1b15' }, name: 'Brown sofa' },
    { kind: 'coffee-table', x: 0, z: 0, color: '#2d1b15', style: { top: '#513123' }, name: 'Oval coffee table' },
    { kind: 'wall-shelf', x: 6, z: -10.2, rotation: 0, color: '#2d1b15', style: { accent: '#513123' }, name: 'Wall shelf' },
    { kind: 'book', x: -5, z: 3, color: '#2d1b15', style: { accent: '#d1a34e' }, name: 'Book on floor' },
  ]
}

function parseText(result: any) {
  const content = result.content as Array<{ type: string; text?: string }> | undefined
  const text = content?.find((block) => block.type === 'text')?.text
  if (!text) throw new Error('MCP tool did not return a text block.')
  return JSON.parse(text) as Record<string, any>
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args })
  if (result.isError) throw new Error(`MCP tool ${name} failed: ${JSON.stringify(result)}`)
  return result
}

function imageFromTool(result: any) {
  const content = result.content as Array<{ type: string; data?: string }> | undefined
  const image = content?.find((block) => block.type === 'image')?.data
  if (!image) throw new Error('MCP render_room did not return an image block.')
  return Buffer.from(image, 'base64')
}

async function startMcpEngine(initialScene = createBlankScene()) {
  const engine = new SceneEngine(initialScene)
  const server = createLivingRoomMcp(engine)
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'bricklivingroom-photo-fixture-agent', version: '0.1.0' })
  await server.connect(serverTransport)
  await client.connect(clientTransport)
  return { engine, server, client }
}

function addExtras(engine: SceneEngine, extras: ExtraElement[]) {
  for (const extra of extras) {
    const result = engine.addElement(extra.kind, extra)
    if (!result.ok) throw new Error(`Could not build reference extra ${extra.name}: ${result.message}`)
  }
}

function elementKey(element: { kind: string; position: [number, number]; rotation: number }) {
  return [element.kind, element.position[0].toFixed(2), element.position[1].toFixed(2), element.rotation].join('|')
}

function score(reference: RoomScene, reconstruction: RoomScene) {
  const referenceKeys = new Set(reference.elements.map(elementKey))
  const reconstructionKeys = new Set(reconstruction.elements.map(elementKey))
  const matched = [...referenceKeys].filter((key) => reconstructionKeys.has(key)).length
  const coverage = referenceKeys.size ? matched / referenceKeys.size : 1
  const validation = new SceneEngine(reconstruction).validate()
  const detail = Math.min(reconstruction.bricks.length / Math.max(1, reference.bricks.length), 1)
  return {
    score: Math.round(coverage * 80 + (validation.ok ? 10 : 0) + detail * 10),
    matchedElements: matched,
    referenceElements: reference.elements.length,
    reconstructedElements: reconstruction.elements.length,
    referenceBricks: reference.bricks.length,
    reconstructedBricks: reconstruction.bricks.length,
    hardCollisionFree: validation.ok,
    scoreType: 'deterministic fixture score using element coverage, collision status and brick detail',
  }
}

async function buildReference(photoCase: PhotoSetCase) {
  if (photoCase.id === 'living-room-reference') {
    const reference = new SceneEngine(createBlankScene(photoReferenceRoom))
    const items = photoReferenceElements()
    for (const item of items) {
      const placed = reference.addElement(item.kind, item)
      if (!placed.ok) throw new Error(`Could not build photo reference element ${item.name}: ${placed.message}`)
    }
    return reference
  }
  const reference = new SceneEngine(createBlankScene())
  const applied = reference.applyRoomTemplate(photoCase.templateId, { replace: true })
  if (!applied.ok) throw new Error(applied.message)
  addExtras(reference, photoCase.extras)
  return reference
}

async function reconstructWithMcp(photoCase: PhotoSetCase) {
  const isPhotoReference = photoCase.id === 'living-room-reference'
  const { engine, server, client } = await startMcpEngine(isPhotoReference ? createBlankScene(photoReferenceRoom) : createBlankScene())
  try {
    await call(client, 'list_room_templates')
    await call(client, 'list_elements')
    await call(client, 'list_parts', { query: 'round' })
    if (isPhotoReference) {
      for (const item of photoReferenceElements()) await call(client, 'place_element', item)
    } else {
      await call(client, 'apply_room_template', { templateId: photoCase.templateId, replace: true })
    }
    for (const extra of photoCase.extras) await call(client, 'place_element', extra)
    const validation = parseText(await call(client, 'inspect_collisions'))
    if (!validation.ok) throw new Error(`MCP reconstruction has hard collisions for ${photoCase.id}.`)
    const renders = []
    for (const view of photoCase.views) {
      const rendered = await call(client, 'render_room', { ...view, width: 1200, height: 760 })
      renders.push(imageFromTool(rendered))
    }
    const saved = parseText(await call(client, 'save_scene'))
    return { engine, validation, renders, saved }
  } finally {
    await client.close()
    await server.close()
  }
}

async function main() {
  const outputRoot = join(process.cwd(), 'out', 'photo-sets')
  await mkdir(outputRoot, { recursive: true })
  const reports: Array<Record<string, unknown>> = []

  for (const photoCase of cases) {
    const directory = join(outputRoot, photoCase.id)
    await mkdir(directory, { recursive: true })
    const referenceEngine = await buildReference(photoCase)
    const { engine: reconstructionEngine, renders: mcpRenders, saved: savedScene } = await reconstructWithMcp(photoCase)
    const referenceScene = referenceEngine.scene
    const reconstructionScene = reconstructionEngine.scene
    const photoManifest = []

    for (let index = 0; index < photoCase.views.length; index++) {
      const view = photoCase.views[index]
      const filename = `photo-${String(index + 1).padStart(2, '0')}.png`
      await writeFile(join(directory, `reference-${filename}`), await renderScenePng(referenceScene, { ...view, width: 1200, height: 760 }))
      await writeFile(join(directory, `reconstruction-${filename}`), mcpRenders[index])
      photoManifest.push({ filename: `reference-${filename}`, reconstruction: `reconstruction-${filename}`, ...view })
    }

    const report = {
      id: photoCase.id,
      name: photoCase.name,
      description: photoCase.description,
      templatePrior: photoCase.templateId,
      photoCount: photoCase.views.length,
      photos: photoManifest,
      reconstruction: score(referenceScene, reconstructionScene),
      mcpSequence: photoCase.id === 'living-room-reference'
        ? ['list_room_templates', 'list_elements', 'list_parts', 'place_element*', 'inspect_collisions', 'render_room', 'save_scene']
        : ['list_room_templates', 'list_elements', 'list_parts', 'apply_room_template', 'place_element*', 'inspect_collisions', 'render_room', 'save_scene'],
    }
    await writeFile(join(directory, 'manifest.json'), JSON.stringify({ ...report, observations: photoCase.extras }, null, 2))
    await writeFile(join(directory, 'reconstruction.scene.json'), JSON.stringify(savedScene, null, 2))
    await writeFile(join(directory, 'reference.scene.json'), referenceEngine.save())
    reports.push(report)
  }

  await writeFile(join(outputRoot, 'report.json'), JSON.stringify(reports, null, 2))
  console.log(JSON.stringify(reports, null, 2))
}

main().catch((error) => { console.error(error); process.exit(1) })
