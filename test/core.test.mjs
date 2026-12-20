import test from 'node:test'
import assert from 'node:assert/strict'
import { createBlankScene, SceneEngine } from '../dist/src/engine.js'
import { renderScenePng } from '../dist/src/renderer.js'
import { editorHtml } from '../dist/src/editor.js'
import { AgentSession } from '../dist/src/agent.js'
import { listParts, PART_LIBRARY } from '../dist/src/catalog.js'
import { listElementTemplates } from '../dist/src/templates.js'

test('blank scene has an explicit editable hierarchy', () => {
  const engine = new SceneEngine()
  const summary = engine.summary()
  assert.equal(summary.elementCount, 0)
  assert.equal(summary.validation.ok, true)
  assert.equal(summary.validation.elementCount, 0)
})

test('place, move, duplicate, remove and undo are coherent', () => {
  const engine = new SceneEngine(createBlankScene({ width: 32, depth: 24, height: 16 }))
  const placed = engine.addElement('sofa', { x: 0, z: 0 })
  assert.equal(placed.ok, true)
  const id = engine.scene.elements[0].id
  assert.equal(engine.moveElement(id, 3, -2, 90).ok, true)
  assert.equal(engine.duplicateElement(id, [8, 0]).ok, true)
  assert.equal(engine.scene.elements.length, 2)
  assert.equal(engine.removeElement(id).ok, true)
  assert.equal(engine.scene.elements.length, 1)
  assert.equal(engine.undo().ok, true)
  assert.equal(engine.scene.elements.length, 2)
})

test('hard overlap is rejected while the previous scene remains intact', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('sofa', { x: 0, z: 0 }).ok, true)
  const rejected = engine.addElement('sofa', { x: 0, z: 0 })
  assert.equal(rejected.ok, false)
  assert.ok(rejected.validation.issues.some((issue) => issue.code === 'overlap' && issue.severity === 'error'))
  assert.equal(engine.scene.elements.length, 1)
})

test('templates produce detailed collision-aware scenes', () => {
  for (const id of ['modern-family', 'victorian-reading-room', 'christmas-gathering']) {
    const engine = new SceneEngine()
    const result = engine.applyRoomTemplate(id)
    assert.equal(result.ok, true, result.message)
    assert.ok(engine.scene.elements.length >= 12)
    assert.equal(engine.validate().ok, true)
    assert.equal(engine.validate().issues.some((issue) => issue.severity === 'error'), false)
  }
  const reference = new SceneEngine()
  assert.equal(reference.applyRoomTemplate('photo-reference').ok, true)
  assert.equal(reference.scene.elements.length, 5)
  assert.equal(reference.validate().ok, true)
})

test('surface decorations and rugs are intentional overlap cases', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('rug', { x: 0, z: 0 }).ok, true)
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  assert.equal(engine.addElement('vase', { x: 0, z: 0 }).ok, true)
  assert.equal(engine.validate().issues.some((issue) => issue.code === 'overlap' && issue.severity === 'error'), false)
})

test('renderer and editor deliver usable local artifacts', async () => {
  const engine = new SceneEngine()
  engine.addElement('plant', { x: 2, z: 2 })
  const rendered = await renderScenePng(engine.scene, { camera: 'top', width: 640, height: 480 })
  assert.ok(rendered.length > 1000)
  assert.match(editorHtml(), /Manual editor/)
  assert.match(editorHtml(), /Download JSON/)
  assert.match(editorHtml(), /Paint element/)
  assert.match(editorHtml(), /id="webgl"/)
  assert.match(editorHtml(), /brickWebgl/)
  assert.match(editorHtml(), /src="\/webgl\.js"/)
})

test('part library is original, searchable and shape-aware', () => {
  assert.equal(PART_LIBRARY.id, 'bricklivingroom-original')
  assert.equal(PART_LIBRARY.license, 'MIT')
  assert.ok(listParts('wedge').some((part) => part.shape === 'wedge'))
  assert.ok(listParts('round').some((part) => part.shape === 'cylinder'))
  assert.ok(listParts('leaf').some((part) => part.shape === 'leaf'))
  assert.ok(listParts('oval').some((part) => part.shape === 'oval'))
})

test('living-room furniture catalog includes high-signal seating and lighting elements', () => {
  const ids = new Set(listElementTemplates().map((template) => template.id))
  for (const id of ['floor-lamp', 'ottoman', 'media-console', 'door']) assert.ok(ids.has(id), id)
  const engine = new SceneEngine()
  assert.equal(engine.addElement('floor-lamp', { x: -10, z: 4 }).ok, true)
  assert.equal(engine.addElement('ottoman', { x: 6, z: 6 }).ok, true)
  assert.equal(engine.addElement('media-console', { x: 10, z: -8 }).ok, true)
  assert.equal(engine.addElement('door', { x: 15.8, z: 0, rotation: 90 }).ok, true)
  assert.equal(engine.validate().ok, true)
})

test('agent loop is bounded and emits every round', async () => {
  const calls = []
  const rounds = []
  const session = new AgentSession(async (name, args) => { calls.push([name, args]); return { ok: true, name } }, async ({ round }) => ({ message: 'round ' + round, done: round === 2, toolCalls: [{ name: 'get_room', arguments: {} }] }), { maxRounds: 4, maxToolCallsPerRound: 3, onRound: (snapshot) => rounds.push(snapshot.round) })
  const result = await session.run('Build a calm living room')
  assert.equal(result.completed, true)
  assert.deepEqual(rounds, [1, 2])
  assert.ok(calls.length >= 5)
})
