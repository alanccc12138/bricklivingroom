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
    assert.equal(saved.elements.length, 12)
  } finally {
    await client.close()
    await server.close()
  }
})
