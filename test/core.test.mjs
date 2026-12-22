import test from 'node:test'
import assert from 'node:assert/strict'
import { createBlankScene, SceneEngine } from '../dist/src/engine.js'
import { renderScenePng } from '../dist/src/renderer.js'
import { editorHtml } from '../dist/src/editor.js'
import { AgentSession, isMutationTool } from '../dist/src/agent.js'
import { listParts, PART_LIBRARY, resolveColor } from '../dist/src/catalog.js'
import { listElementTemplates } from '../dist/src/templates.js'
import { brickBounds } from '../dist/src/collision.js'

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

test('moving without a rotation keeps the existing orientation', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('armchair', { x: 0, z: 0, rotation: 90 }).ok, true)
  const id = engine.scene.elements[0].id
  assert.equal(engine.moveElement(id, 4, 2).ok, true)
  assert.equal(engine.scene.elements[0].rotation, 90)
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
  for (const id of ['modern-family', 'victorian-reading-room', 'christmas-gathering', 'designer-lounge', 'eclectic-salon']) {
    const engine = new SceneEngine()
    const result = engine.applyRoomTemplate(id)
    assert.equal(result.ok, true, result.message)
    assert.ok(engine.scene.elements.length >= 12)
    assert.equal(engine.validate().ok, true)
    assert.equal(engine.validate().issues.some((issue) => issue.severity === 'error'), false)
    assert.equal(engine.validate().issues.length, 0)
  }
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
  assert.match(editorHtml(), /添加元素/)
  assert.match(editorHtml(), /保存 JSON/)
  assert.match(editorHtml(), /应用颜色/)
  assert.match(editorHtml(), /data-kind="chaise-lounge"/)
  assert.match(editorHtml(), /data-kind="window-seat"/)
  assert.match(editorHtml(), /class="canvas"/)
  assert.doesNotMatch(editorHtml(), /dashboard|AI card|assistant card/i)
  assert.match(editorHtml(), /id="webgl"/)
  assert.match(editorHtml(), /brickWebgl/)
  assert.match(editorHtml(), /src="\/webgl\.js"/)
  assert.match(editorHtml(), /canvasHint/)
  assert.match(editorHtml(), /moreElements/)
  assert.match(editorHtml(), /mobile-open/)
  assert.match(editorHtml(), /btn\.icon\.open-library/)
  assert.match(editorHtml(), /bricklivingroom-drag/)
  assert.match(editorHtml(), /templateMenu/)
  assert.match(editorHtml(), /template-menu-open/)
  assert.match(editorHtml(), /canvas-hint\{visibility:hidden\}/)
  assert.match(editorHtml(), /syncTemplateMenuLayer/)
  assert.match(editorHtml(), /inspector-open/)
  assert.match(editorHtml(), /inspector-open #library/)
  assert.match(editorHtml(), /compact-menu \.menu-popover\{left:auto;right:0\}/)
  assert.match(editorHtml(), /dialogConfirm/)
  assert.match(editorHtml(), /aria-label="起始模板"/)
  assert.match(editorHtml(), /空白房间/)
  assert.match(editorHtml(), /复古沙龙客厅（媒体墙）/)
  assert.match(editorHtml(), /要用这个模板替换当前房间吗？/)
  assert.match(editorHtml(), /要开始一个空白房间吗？/)
  assert.match(editorHtml(), /选择一个客厅开始/)
  assert.match(editorHtml(), /roomTitle/)
  assert.match(editorHtml(), /modern-family/)
  assert.doesNotMatch(editorHtml(), /<select|confirm\(|alert\(/)
  assert.match(editorHtml(), /未选择元素/)
  assert.match(editorHtml(), /后墙/)
  const inlineEditorScript = editorHtml().match(/<script>([\s\S]*?)<\/script>/)?.[1]
  assert.ok(inlineEditorScript)
  assert.doesNotThrow(() => new Function(inlineEditorScript))
})

test('part library is original, searchable and shape-aware', () => {
  assert.equal(PART_LIBRARY.id, 'bricklivingroom-original')
  assert.equal(PART_LIBRARY.license, 'MIT')
  assert.ok(listParts('wedge').some((part) => part.shape === 'wedge'))
  assert.ok(listParts('round').some((part) => part.shape === 'cylinder'))
  assert.ok(listParts('leaf').some((part) => part.shape === 'leaf'))
  assert.ok(listParts('oval').some((part) => part.shape === 'oval'))
  assert.ok(listParts('upholstery').some((part) => part.shape === 'capsule'))
  assert.ok(listParts('back roll').some((part) => part.id === 'sofa_back_roll_8x1'))
  assert.ok(listParts('pillow').some((part) => part.id === 'sofa_pillow_2x2'))
  assert.ok(listParts('apron').some((part) => part.id === 'sofa_front_apron_8x1'))
  assert.ok(listParts('spindle').some((part) => part.shape === 'spindle'))
  assert.ok(listParts('bar cart').some((part) => part.id === 'bar_cart_wheel_1x1'))
  assert.ok(listParts('media wall').some((part) => part.id === 'media_wall_panel_12x8'))
  assert.ok(listParts('nesting table').some((part) => part.id === 'nesting_table_top_2x2'))
})

test('palette names resolve to canonical colors for Agent-friendly edits', () => {
  assert.equal(resolveColor('cream'), '#eadfce')
  assert.equal(resolveColor('dark brown'), '#2d1b15')
  assert.equal(resolveColor('#123456'), '#123456')
  const engine = new SceneEngine()
  assert.equal(engine.addElement('sofa', { x: 0, z: 0, color: 'cream' }).ok, true)
  assert.equal(engine.scene.bricks[0].color, '#eadfce')
  assert.equal(engine.paintElement(engine.scene.elements[0].id, 'dark brown').ok, true)
  assert.equal(engine.scene.bricks[0].color, '#2d1b15')
})

test('living-room furniture catalog includes high-signal seating and lighting elements', () => {
  const ids = new Set(listElementTemplates().map((template) => template.id))
  for (const id of ['floor-lamp', 'ottoman', 'media-console', 'door', 'urn', 'plate', 'figurine', 'tea-cup']) assert.ok(ids.has(id), id)
  const engine = new SceneEngine()
  assert.equal(engine.addElement('floor-lamp', { x: -10, z: 4 }).ok, true)
  assert.equal(engine.addElement('ottoman', { x: 6, z: 6 }).ok, true)
  assert.equal(engine.addElement('media-console', { x: 10, z: -8 }).ok, true)
  assert.equal(engine.addElement('door', { x: 15.8, z: 0, rotation: 90 }).ok, true)
  assert.equal(engine.validate().ok, true)
})

test('special furniture templates add recognizable silhouettes and remain collision-safe', () => {
  const engine = new SceneEngine(createBlankScene({ width: 40, depth: 32, height: 18 }))
  for (const [kind, x, z] of [['sectional-sofa', -8, -6], ['recliner', 10, 5], ['console-table', -14, 8], ['piano', 10, -11]]) {
    const placed = engine.addElement(kind, { x, z } )
    assert.equal(placed.ok, true, `${kind}: ${placed.message}`)
  }
  assert.equal(engine.validate().ok, true)
  assert.ok(engine.scene.elements.find((element) => element.kind === 'sectional-sofa').brickIds.length >= 20)
  assert.ok(engine.scene.bricks.some((brick) => brick.partId === 'piano_keyboard_6x1'))
})

test('complex-photo furniture catalog includes distinctive specialty silhouettes', () => {
  const ids = new Set(listElementTemplates().map((template) => template.id))
  for (const id of ['chaise-lounge', 'round-pouf', 'nesting-tables', 'bar-cart', 'built-in-media-wall', 'fireplace-bench', 'window-seat', 'piano-stool']) assert.ok(ids.has(id), id)
  const engine = new SceneEngine(createBlankScene({ width: 44, depth: 32, height: 18 }))
  const placements = [
    ['chaise-lounge', -12, -6], ['round-pouf', 8, 8], ['nesting-tables', 0, 4],
    ['bar-cart', -17, 9], ['built-in-media-wall', 0, -14.65], ['fireplace-bench', 16, 8], ['piano-stool', -10, 8],
  ]
  for (const [kind, x, z] of placements) assert.equal(engine.addElement(kind, { x, z }).ok, true, kind)
  assert.equal(engine.validate().ok, true)
  assert.ok(engine.scene.bricks.some((brick) => brick.partId === 'media_wall_panel_12x8'))
  assert.ok(engine.scene.bricks.some((brick) => brick.partId === 'bar_cart_wheel_1x1'))
})

test('eclectic salon template assembles specialty furniture with clean support and circulation', () => {
  const engine = new SceneEngine()
  assert.equal(engine.applyRoomTemplate('eclectic-salon', { replace: true }).ok, true)
  assert.equal(engine.validate().ok, true)
  assert.equal(engine.validate().issues.length, 0)
  assert.equal(engine.inspectSpatialQuality().ok, true)
  assert.ok(engine.scene.elements.some((element) => element.kind === 'built-in-media-wall'))
  assert.ok(engine.scene.elements.some((element) => element.kind === 'bar-cart'))
})

test('surface elevation, wall anchoring and custom elements stay editable', () => {
  const engine = new SceneEngine()
  assert.equal(engine.configureRoom({ width: 36, depth: 28, height: 18 }).ok, true)
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  const tableId = engine.scene.elements[0].id
  assert.equal(engine.addElement('tablecloth', { x: 0, z: 0, y: 2.5, parentElementId: tableId }).ok, true)
  assert.equal(engine.addCustomElement('Table plate', { x: 0, z: 0, y: 2.65, parentElementId: tableId, bricks: [
    { partId: 'round_2x2', offset: [0, 0, 0], mount: 'surface' },
    { partId: 'tile_2x2', offset: [0, 0.5, 0], mount: 'surface' },
  ] }).ok, true)
  const wallArt = engine.addElement('wall-mirror', { x: 8, z: 0 })
  assert.equal(wallArt.ok, true)
  assert.equal(engine.snapElementToWall(engine.scene.elements.at(-1).id, 'back').ok, true)
  assert.equal(engine.validate().issues.some((issue) => issue.severity === 'error'), false)
})

test('moving a host carries its attached child elements', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  const tableId = engine.scene.elements[0].id
  assert.equal(engine.populateSurface(tableId, 'Table props', [{ kind: 'vase', dx: 0, dz: 0 }]).ok, true)
  const childBefore = engine.scene.elements.find((element) => element.parentElementId === tableId)
  assert.ok(childBefore)
  assert.equal(engine.moveElement(tableId, 6, 4, 90).ok, true)
  const childAfter = engine.scene.elements.find((element) => element.id === childBefore.id)
  assert.deepEqual(childAfter.position, [6, 4])
  assert.equal(engine.validate().ok, true)
  assert.equal(engine.validate().issues.some((issue) => issue.code === 'unsupported'), false)
})

test('removing a host removes attached child details without leaving floating props', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  const hostId = engine.scene.elements[0].id
  assert.equal(engine.addElement('vase', { x: 0, z: 0, y: 2.65, parentElementId: hostId }).ok, true)
  assert.equal(engine.removeElement(hostId).ok, true)
  assert.equal(engine.scene.elements.length, 0)
  assert.equal(engine.scene.bricks.length, 0)
  assert.equal(engine.validate().ok, true)
})

test('duplicating a host keeps its child hierarchy and support paths', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  const hostId = engine.scene.elements[0].id
  assert.equal(engine.populateSurface(hostId, 'Props', [{ kind: 'vase', dx: 0, dz: 0 }]).ok, true)
  assert.equal(engine.duplicateElement(hostId, [10, 0]).ok, true)
  const copies = engine.scene.elements.filter((element) => element.name.endsWith('copy'))
  assert.equal(copies.length, 2)
  const copiedHost = copies.find((element) => element.kind === 'coffee-table')
  assert.ok(copiedHost)
  assert.equal(copies.find((element) => element.kind === 'vase')?.parentElementId, copiedHost.id)
  assert.equal(engine.validate().ok, true)
})

test('snapping an element to a host surface computes elevation and parentage', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  const tableId = engine.scene.elements[0].id
  assert.equal(engine.addElement('vase', { x: 10, z: 8 }).ok, true)
  const vaseId = engine.scene.elements[1].id
  const snapped = engine.snapElementToSurface(vaseId, tableId)
  assert.equal(snapped.ok, true, snapped.message)
  const vase = engine.scene.elements.find((element) => element.id === vaseId)
  assert.equal(vase.parentElementId, tableId)
  assert.equal(vase.position[0], 0)
  assert.equal(vase.position[1], 0)
  assert.equal(engine.validate().ok, true)
})

test('surface population can target an exact cabinet shelf', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('display-cabinet', { x: 0, z: 0 }).ok, true)
  const cabinet = engine.scene.elements[0]
  const shelf = engine.scene.bricks.find((brick) => brick.elementId === cabinet.id && brick.partId === 'cabinet_shelf_6x2')
  assert.ok(shelf)
  assert.equal(engine.populateSurface(cabinet.id, 'Shelf props', [{ kind: 'urn', dx: 0, dz: 0, supportBrickId: shelf.id }]).ok, true)
  const child = engine.scene.elements.find((element) => element.parentElementId === cabinet.id)
  assert.ok(child)
  const childBounds = engine.inspectElement(child.id).bounds
  assert.equal(childBounds.minY, brickBounds(shelf).maxY)
  assert.equal(engine.validate().ok, true)
})

test('surface population ignores vertical wall panels when choosing a host plane', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('fireplace', { x: 0, z: -11 }).ok, true)
  const fireplace = engine.scene.elements[0]
  const placed = engine.populateSurface(fireplace.id, 'Mantel props', [{ kind: 'urn', dx: -2.1, dz: 1.5 }])
  assert.equal(placed.ok, true, placed.message)
  const child = engine.scene.elements.find((element) => element.parentElementId === fireplace.id)
  assert.ok(child)
  assert.ok(engine.inspectElement(child.id).bounds.minY < 8)
  assert.equal(engine.validate().ok, true)
})

test('surface inspection exposes thin horizontal host planes', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('fireplace', { x: 0, z: -11 }).ok, true)
  const surfaces = engine.inspectSurfaces(engine.scene.elements[0].id)
  assert.ok(surfaces.some((surface) => surface.partId === 'fireplace_mantel_10x2'))
  assert.equal(surfaces.some((surface) => surface.partId === 'mirror_panel_4x4'), false)
})

test('static support solver rejects a floating custom element', () => {
  const engine = new SceneEngine()
  const rejected = engine.addCustomElement('Floating plate', { x: 0, z: 0, y: 6, bricks: [
    { partId: 'round_2x2', offset: [0, 0, 0], mount: 'free' },
  ] })
  assert.equal(rejected.ok, false)
  assert.ok(rejected.validation.issues.some((issue) => issue.code === 'unsupported' && issue.severity === 'error'))
  assert.equal(engine.scene.elements.length, 0)
})

test('mount intent cannot fake floor, wall or ceiling contact', () => {
  const engine = new SceneEngine()
  const floor = engine.addCustomElement('Elevated floor brick', { x: 0, z: 0, y: 4, bricks: [
    { partId: 'brick_2x2', offset: [0, 0, 0], mount: 'floor' },
  ] })
  assert.equal(floor.ok, false)
  const wall = engine.addCustomElement('Middle wall brick', { x: 0, z: 0, y: 4, bricks: [
    { partId: 'panel_1x2', offset: [0, 0, 0], mount: 'wall' },
  ] })
  assert.equal(wall.ok, false)
  const ceiling = engine.addCustomElement('Low ceiling brick', { x: 0, z: 0, y: 4, bricks: [
    { partId: 'brick_1x1', offset: [0, 0, 0], mount: 'ceiling' },
  ] })
  assert.equal(ceiling.ok, false)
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

test('agent mutation guard covers surface, wall and camera edits', () => {
  for (const name of ['create_custom_element', 'populate_surface', 'snap_element_to_surface', 'snap_element_to_wall', 'transform_set', 'frame_elements', 'set_camera_pose']) {
    assert.equal(isMutationTool(name), true, name)
  }
  assert.equal(isMutationTool('render_room'), false)
})

test('saved camera poses and soft spatial checks remain editable metadata', () => {
  const engine = new SceneEngine()
  assert.equal(engine.setCameraPose({ theta: 1.15, phi: 1.05, radius: 44, target: [0, 3, -2], name: 'reference angle' }).ok, true)
  assert.equal(engine.scene.metadata.camera.name, 'reference angle')
  const quality = engine.inspectSpatialQuality()
  assert.equal(quality.savedCamera.name, 'reference angle')
  assert.equal(typeof quality.freeFloorRatio, 'number')
})

test('frameElements derives a reusable camera from selected bounds', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('sofa', { x: -6, z: -4 }).ok, true)
  assert.equal(engine.addElement('coffee-table', { x: 2, z: 0 }).ok, true)
  const ids = engine.scene.elements.map((element) => element.id)
  assert.equal(engine.frameElements({ elementIds: ids, theta: 0.5, phi: 1.1, name: 'seating review' }).ok, true)
  const camera = engine.scene.metadata.camera
  assert.equal(camera.name, 'seating review')
  assert.equal(camera.theta, 0.5)
  assert.equal(camera.phi, 1.1)
  assert.ok(camera.radius > 12)
  assert.ok(camera.target[0] < 2)
})

test('spatial review reports a blocked entry corridor', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('door', { x: 15.8, z: 0, rotation: 90 }).ok, true)
  assert.equal(engine.addElement('coffee-table', { x: 8, z: 0 }).ok, true)
  const quality = engine.inspectSpatialQuality()
  assert.ok(quality.issues.some((issue) => issue.code === 'blocked-entry'))
})

test('spatial review does not flag a central coffee zone as blocking the entry approach', () => {
  const engine = new SceneEngine()
  assert.equal(engine.addElement('door', { x: 15.8, z: 0, rotation: 90 }).ok, true)
  assert.equal(engine.addElement('coffee-table', { x: 0, z: 0 }).ok, true)
  const quality = engine.inspectSpatialQuality()
  assert.equal(quality.issues.some((issue) => issue.code === 'blocked-entry'), false)
})

test('built-in room templates start with clear circulation', () => {
  for (const templateId of ['designer-lounge', 'modern-family', 'victorian-reading-room', 'christmas-gathering']) {
    const engine = new SceneEngine()
    assert.equal(engine.applyRoomTemplate(templateId, { replace: true }).ok, true)
    assert.equal(engine.inspectSpatialQuality().ok, true, templateId)
  }
})

test('designer lounge template includes special furniture and layered sets', () => {
  const engine = new SceneEngine()
  assert.equal(engine.applyRoomTemplate('designer-lounge', { replace: true }).ok, true)
  assert.deepEqual(new Set(engine.scene.elements.map((element) => element.kind)), new Set([
    'rug', 'sectional-sofa', 'recliner', 'coffee-table', 'piano', 'console-table',
    'display-cabinet', 'window', 'curtain', 'floor-lamp', 'plant', 'wall-mirror', 'vase', 'book',
  ]))
  assert.ok(engine.scene.sets.some((set) => set.name === 'Music corner'))
  assert.equal(engine.validate().ok, true)
})
