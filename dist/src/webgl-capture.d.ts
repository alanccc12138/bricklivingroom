import type { RenderOptions, RoomScene } from './types.js';
/**
 * Capture a PNG from the browser WebGL renderer. This intentionally starts
 * from the same bundled renderer as the interactive editor so a human and an
 * Agent inspect identical geometry, lighting, materials and occlusion.
 */
export declare function renderSceneWebglPng(scene: RoomScene, options?: RenderOptions): Promise<NonSharedBuffer>;
