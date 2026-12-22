import type { Brick, Id, RoomScene, ValidationReport } from './types.js';
export interface Bounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
}
export declare function brickElementId(brick: Brick): Id | undefined;
export declare function brickBounds(brick: Brick): Bounds;
export declare function boundsOverlap(a: Bounds, b: Bounds, epsilon?: number): boolean;
export declare function horizontalOverlap(a: Bounds, b: Bounds, epsilon?: number): boolean;
export declare function validateScene(scene: RoomScene): ValidationReport;
export declare function elementBounds(scene: RoomScene, elementId: string): Bounds | null;
