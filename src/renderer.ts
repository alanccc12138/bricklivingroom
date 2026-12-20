import { renderSceneWebglPng } from './webgl-capture.js'
import type { RenderOptions, RoomScene } from './types.js'

/**
 * Render the canonical scene through the same Three.js WebGL renderer used by
 * the browser editor. The returned PNG is the image shown to an Agent through
 * MCP and to local review tools.
 */
export async function renderScenePng(scene: RoomScene, options: RenderOptions = {}) {
  return renderSceneWebglPng(scene, options)
}
