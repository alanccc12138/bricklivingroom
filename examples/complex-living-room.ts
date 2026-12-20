import { mkdir, writeFile } from 'node:fs/promises'
import { SceneEngine, createBlankScene } from '../src/engine.js'
import { renderScenePng, renderSceneSvg } from '../src/renderer.js'

const engine = new SceneEngine(createBlankScene({ width: 36, depth: 28, height: 18 }))

const add = (kind: any, x: number, z: number, options: Record<string, unknown> = {}) => {
  const result = engine.addElement(kind, { x, z, ...(options as any) })
  if (!result.ok) throw new Error(result.message)
  return result
}

add('rug', 0, 1, { color: '#8f4039', style: { accent: '#d1a34e' } })
add('sofa', -7, -5, { color: '#c89462', style: { accent: '#85543b' }, name: 'Main sofa' })
add('armchair', 8, -4, { color: '#536f87', style: { accent: '#2d1b15' }, rotation: 270, name: 'Blue armchair' })
add('armchair', 8, 5, { color: '#c89462', style: { accent: '#85543b' }, rotation: 180, name: 'Reading chair' })
add('coffee-table', 1.5, -1, { color: '#6b3425', style: { top: '#513123' } })
add('side-table', -15, -4, { color: '#513123' })
add('bookcase', -13, 8, { color: '#2d1b15', rotation: 90 })
add('sideboard', 11, 9, { color: '#2d1b15', rotation: 180 })
add('fireplace', 0, -11, { color: '#6b3425', style: { mantle: '#513123', dark: '#1e1c1b' } })
add('window', -13, 1, { rotation: 90, color: '#f5f2ea', style: { glass: '#94c8d3' } })
add('curtain', -13, -4, { rotation: 90, color: '#eadfce' })
add('curtain', -17, 6, { rotation: 90, color: '#eadfce' })
add('lamp', -8, 8, { color: '#d1a34e' })
add('plant', 13, 3, { pot: '#8d8654', leaf: '#4c8150' })
add('book', -6, -4, { color: '#513123', style: { accent: '#d1a34e' } })
add('book', -4, -4, { color: '#4e7294', style: { accent: '#f5f2ea' } })
add('vase', 0, -1, { color: '#f5f2ea', style: { flower: '#a9433b' } })
add('photo-frame', -7, -11, { rotation: 0 })
add('clock', 8, -11, { rotation: 0 })
add('christmas-tree', 13, -9, { green: '#214d3a', red: '#a9433b', gold: '#d1a34e' })
add('gifts', 8, -8, { red: '#a9433b', gold: '#d1a34e' })
add('wreath', 4, -11, { rotation: 0 })
add('stocking', -1, -11, { rotation: 0 })
add('lights', -4, -11, { rotation: 0 })

await mkdir('out', { recursive: true })
await writeFile('out/complex-living-room.scene.json', engine.save())
await writeFile('out/complex-living-room.svg', renderSceneSvg(engine.scene, { width: 1400, height: 900, showLabels: false }).svg)
await writeFile('out/complex-living-room.png', await renderScenePng(engine.scene, { width: 1400, height: 900 }))
await writeFile('out/complex-living-room.top.png', await renderScenePng(engine.scene, { width: 1100, height: 850, camera: 'top' }))
console.log(JSON.stringify(engine.summary(), null, 2))
