#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import * as z from 'zod/v4'
import { createBlankScene, SceneEngine } from './engine.js'
import { listElementTemplates } from './templates.js'
import { listRoomTemplates } from './room-templates.js'
import { listParts, PART_LIBRARY } from './catalog.js'
import { renderScenePng } from './renderer.js'
import type { AxisRotation, ElementKind, RoomScene } from './types.js'

const elementKinds = [
  'sofa', 'armchair', 'coffee-table', 'side-table', 'bookcase', 'sideboard', 'fireplace', 'window', 'curtain', 'rug', 'lamp', 'plant', 'piano', 'television', 'cabinet', 'custom',
  'christmas-tree', 'wreath', 'lights', 'gifts', 'stocking', 'cushion', 'book', 'vase', 'photo-frame', 'clock', 'wall-art',
] as const

function textResult(value: unknown, isError = false) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }], isError }
}

function operationResult(value: ReturnType<SceneEngine['addElement']>) {
  return textResult(value, !value.ok)
}

export function createLivingRoomMcp(engine: SceneEngine) {
  const server = new McpServer({ name: 'bricklivingroom', version: '0.1.0' })

  server.registerTool('get_room', {
    description: 'Read the current living room summary, element ids, brick counts, and validation status before making a change.',
  }, async () => textResult(engine.summary()))

  server.registerTool('list_elements', {
    description: 'List living-room elements and reusable templates. Furniture, architecture, decoration, and seasonal items are all elements.',
  }, async () => textResult({ templates: listElementTemplates(), current: engine.summary().elements }))

  server.registerTool('list_room_templates', {
    description: 'List complete living-room presets. Use a template when the user asks for a coherent starting layout, then refine its elements.',
  }, async () => textResult(listRoomTemplates()))

  server.registerTool('apply_room_template', {
    description: 'Apply a complete living-room template. This replaces the current scene only when replace=true is supplied.',
    inputSchema: { templateId: z.string(), replace: z.boolean().optional() },
  }, async ({ templateId, replace }) => operationResult(engine.applyRoomTemplate(templateId, { replace })))

  server.registerTool('list_parts', {
    description: 'Search the primitive brick palette. Use this when a template is insufficient and you need to edit individual bricks.',
    inputSchema: { query: z.string().optional().describe('Part id, name, or category filter') },
  }, async ({ query }) => textResult(listParts(query || '')))

  server.registerTool('get_part_library', {
    description: 'Read the provenance, license and procedural-geometry metadata for the built-in original part library.',
  }, async () => textResult(PART_LIBRARY))

  server.registerTool('place_element', {
    description: 'Place one complete living-room element from a template. Prefer this tool for sofas, tables, decorations, and holiday items because it creates a coherent editable brick assembly.',
    inputSchema: {
      kind: z.enum(elementKinds),
      x: z.number().describe('Room X position in studs'),
      z: z.number().describe('Room Z position in studs'),
      rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
      color: z.string().optional(),
      name: z.string().optional(),
      setId: z.string().optional(),
      style: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    },
  }, async ({ kind, x, z: depth, rotation, color, name, setId, style }) => operationResult(engine.addElement(kind as ElementKind, { x, z: depth, rotation: rotation as AxisRotation | undefined, color, name, setId, style })))

  server.registerTool('move_element', {
    description: 'Move or rotate an existing element by id. The engine rejects a change that creates a hard collision or leaves the room.',
    inputSchema: {
      elementId: z.string(),
      x: z.number(),
      z: z.number(),
      rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
    },
  }, async ({ elementId, x, z: depth, rotation }) => operationResult(engine.moveElement(elementId, x, depth, rotation as AxisRotation | undefined)))

  server.registerTool('place_element_set', {
    description: 'Place several coherent elements as one undoable set. Use this for seating groups, coffee zones, or holiday decorations.',
    inputSchema: {
      name: z.string(),
      templateId: z.string().optional(),
      items: z.array(z.object({
        kind: z.enum(elementKinds), x: z.number(), z: z.number(),
        rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
        color: z.string().optional(), style: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      })).min(1),
    },
  }, async ({ name, templateId, items }) => operationResult(engine.addElementSet(name, items as Array<{ kind: ElementKind; x: number; z: number; rotation?: AxisRotation; color?: string; style?: Record<string, string | number | boolean> }>, templateId)))

  server.registerTool('remove_element', {
    description: 'Remove an element and all bricks that belong to it. Use get_room first when the scene has many elements.',
    inputSchema: { elementId: z.string() },
  }, async ({ elementId }) => operationResult(engine.removeElement(elementId)))

  server.registerTool('nudge_element', {
    description: 'Move an element by a small grid delta during composition refinement.',
    inputSchema: { elementId: z.string(), dx: z.number(), dz: z.number() },
  }, async ({ elementId, dx, dz }) => operationResult(engine.nudgeElement(elementId, dx, dz)))

  server.registerTool('duplicate_element', {
    description: 'Duplicate an element with a small offset, useful for matching repeated chairs, lamps or decorations.',
    inputSchema: { elementId: z.string(), offset: z.tuple([z.number(), z.number()]).optional() },
  }, async ({ elementId, offset }) => operationResult(engine.duplicateElement(elementId, offset)))

  server.registerTool('repair_element', {
    description: 'Search nearby grid positions for a clear location when an element is blocked by a hard collision.',
    inputSchema: { elementId: z.string(), maxRadius: z.number().int().min(1).max(16).optional() },
  }, async ({ elementId, maxRadius }) => operationResult(engine.repairElement(elementId, maxRadius)))

  server.registerTool('inspect_element', {
    description: 'Inspect one element, its bounds and its brick-level geometry before making a precise edit.',
    inputSchema: { elementId: z.string() },
  }, async ({ elementId }) => textResult(engine.inspectElement(elementId)))

  server.registerTool('move_brick', {
    description: 'Make a precise brick-level adjustment after an element template has been placed.',
    inputSchema: {
      brickId: z.string(),
      position: z.tuple([z.number(), z.number(), z.number()]),
      rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
    },
  }, async ({ brickId, position, rotation }) => operationResult(engine.moveBrick(brickId, position, rotation as AxisRotation | undefined)))

  server.registerTool('paint_bricks', {
    description: 'Paint a selected group of bricks with a palette colour.',
    inputSchema: { brickIds: z.array(z.string()).min(1), color: z.string() },
  }, async ({ brickIds, color }) => operationResult(engine.paintBricks(brickIds, color)))

  server.registerTool('inspect_collisions', {
    description: 'Run deterministic collision, boundary, support, and orphan checks. Fix every error before declaring a build complete.',
  }, async () => textResult(engine.validate(), !engine.validate().ok))

  server.registerTool('render_room', {
    description: 'Render the current room so the agent can inspect composition and detail. Use isometric for general review and top for placement review.',
    inputSchema: {
      camera: z.enum(['isometric', 'top', 'front']).optional(),
      width: z.number().int().min(320).max(1600).optional(),
      height: z.number().int().min(240).max(1200).optional(),
      showLabels: z.boolean().optional(),
    },
  }, async ({ camera, width, height, showLabels }) => {
    const png = await renderScenePng(engine.scene, { camera, width, height, showLabels })
    return {
      content: [
        { type: 'image' as const, data: png.toString('base64'), mimeType: 'image/png' },
        { type: 'text' as const, text: JSON.stringify(engine.summary(), null, 2) },
      ],
    }
  })

  server.registerTool('undo', {
    description: 'Undo the last accepted scene change. One complete agent request should map to one undoable change when possible.',
  }, async () => operationResult(engine.undo()))

  server.registerTool('save_scene', {
    description: 'Return the complete canonical RoomScene JSON for saving or handing back to the host application.',
  }, async () => ({ content: [{ type: 'text' as const, text: engine.save() }] }))

  return server
}

async function loadInitialScene() {
  const path = process.env.BRICKLIVINGROOM_SCENE
  if (!path) return createBlankScene()
  const raw = await readFile(path, 'utf8')
  return JSON.parse(raw) as RoomScene
}

async function main() {
  const engine = new SceneEngine(await loadInitialScene())
  const server = createLivingRoomMcp(engine)
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('bricklivingroom MCP server is running')
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(error); process.exit(1) })
