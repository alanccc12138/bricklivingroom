import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createLivingRoomMcp } from '../dist/src/mcp.js'
import { SceneEngine } from '../dist/src/engine.js'

function textBlock(result) {
  return result.content.find((block) => block.type === 'text').text
}

test('MCP exposes the canonical part library and rendered room views', async () => {
  const engine = new SceneEngine()
  const server = createLivingRoomMcp(engine)
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'bricklivingroom-test', version: '0.1.0' })
  await server.connect(serverTransport)
  await client.connect(clientTransport)
  try {
    const parts = JSON.parse(textBlock(await client.callTool({ name: 'list_parts', arguments: { query: 'round' } })))
    assert.equal(parts.library.id, 'bricklivingroom-original')
    assert.ok(parts.parts.some((part) => part.shape === 'cylinder'))
    const applied = await client.callTool({ name: 'apply_room_template', arguments: { templateId: 'modern-family', replace: true } })
    assert.equal(JSON.parse(textBlock(applied)).ok, true)
    const rendered = await client.callTool({ name: 'render_room', arguments: { camera: 'isometric', fit: 'content', width: 320, height: 240 } })
    assert.ok(rendered.content.some((block) => block.type === 'image' && block.mimeType === 'image/png'))
    const saved = JSON.parse(textBlock(await client.callTool({ name: 'save_scene', arguments: {} })))
    assert.equal(saved.elements.length, 18)
  } finally {
    await client.close()
    await server.close()
  }
})

test('MCP exposes room configuration, surface elevation and custom elements', async () => {
  const engine = new SceneEngine()
  const server = createLivingRoomMcp(engine)
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'bricklivingroom-custom-test', version: '0.1.0' })
  await server.connect(serverTransport)
  await client.connect(clientTransport)
  try {
    const room = await client.callTool({ name: 'configure_room', arguments: { width: 36, depth: 28, height: 18 } })
    assert.equal(JSON.parse(textBlock(room)).ok, true)
    const table = JSON.parse(textBlock(await client.callTool({ name: 'place_element', arguments: { kind: 'coffee-table', x: 0, z: 0 } })))
    const tableId = table.data.element.id
    const cloth = await client.callTool({ name: 'place_element', arguments: { kind: 'tablecloth', x: 0, z: 0, y: 2.5, parentElementId: tableId } })
    assert.equal(JSON.parse(textBlock(cloth)).ok, true)
    const custom = await client.callTool({ name: 'create_custom_element', arguments: { name: 'Custom plate', x: 0, z: 0, y: 2.65, parentElementId: tableId, bricks: [{ partId: 'round_2x2', offset: [0, 0, 0], mount: 'surface' }] } })
    assert.equal(JSON.parse(textBlock(custom)).ok, true)
    const tools = await client.listTools()
    assert.ok(tools.tools.some((tool) => tool.name === 'snap_element_to_wall'))
    assert.ok(tools.tools.some((tool) => tool.name === 'inspect_support'))
    const surfaces = JSON.parse(textBlock(await client.callTool({ name: 'inspect_surfaces', arguments: { hostElementId: tableId } })))
    assert.ok(surfaces.some((surface) => surface.partId === 'oval_table_top_8x4'))
    assert.ok(tools.tools.some((tool) => tool.name === 'snap_element_to_surface'))
    assert.ok(tools.tools.some((tool) => tool.name === 'frame_elements'))
    assert.ok(tools.tools.some((tool) => tool.name === 'paint_element'))
    const templates = JSON.parse(textBlock(await client.callTool({ name: 'list_room_templates', arguments: {} })))
    assert.ok(templates.some((template) => template.id === 'designer-lounge'))
    assert.ok(templates.some((template) => template.id === 'eclectic-salon'))
    const elements = JSON.parse(textBlock(await client.callTool({ name: 'list_elements', arguments: {} })))
    assert.ok(elements.templates.some((template) => template.id === 'window-seat'))
  } finally {
    await client.close()
    await server.close()
  }
})

test('MCP can populate a host surface and transform the resulting set', async () => {
  const engine = new SceneEngine()
  const server = createLivingRoomMcp(engine)
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'bricklivingroom-surface-test', version: '0.1.0' })
  await server.connect(serverTransport)
  await client.connect(clientTransport)
  try {
    const placed = await client.callTool({ name: 'place_element', arguments: { kind: 'coffee-table', x: 0, z: 0 } })
    const placedValue = JSON.parse(textBlock(placed))
    const hostElementId = placedValue.data.element.id
    const populated = await client.callTool({ name: 'populate_surface', arguments: {
      hostElementId,
      name: 'Tea service',
      items: [{ kind: 'vase', dx: 0, dz: 0 }, { kind: 'book', dx: -2, dz: 0 }],
    } })
    assert.equal(JSON.parse(textBlock(populated)).ok, true)
    const setId = engine.scene.sets[0].id
    const transformed = await client.callTool({ name: 'transform_set', arguments: { setId, dx: 2, dz: 0, rotationDelta: 0 } })
    assert.equal(JSON.parse(textBlock(transformed)).ok, true)
    assert.equal(engine.validate().ok, true)
    assert.equal(engine.scene.elements.filter((element) => element.parentElementId === hostElementId).length, 2)
  } finally {
    await client.close()
    await server.close()
  }
})

test('MCP exposes saved camera and spatial quality review tools', async () => {
  const engine = new SceneEngine()
  const server = createLivingRoomMcp(engine)
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'bricklivingroom-camera-test', version: '0.1.0' })
  await server.connect(serverTransport)
  await client.connect(clientTransport)
  try {
    const pose = await client.callTool({ name: 'set_camera_pose', arguments: { theta: 1.15, phi: 1.05, radius: 44, target: [0, 3, -2], name: 'photo review' } })
    assert.equal(JSON.parse(textBlock(pose)).ok, true)
    const quality = JSON.parse(textBlock(await client.callTool({ name: 'inspect_spatial_quality', arguments: {} })))
    assert.equal(quality.savedCamera.name, 'photo review')
  } finally {
    await client.close()
    await server.close()
  }
})
