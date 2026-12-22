/**
 * Canonical document types for bricklivingroom.
 *
 * Coordinates use studs on X/Z and brick layers on Y. A brick position is its
 * centre. Rotations are quarter turns around the vertical axis. The schema is
 * intentionally small enough for a human editor and explicit enough for an
 * Agent to reason about support, placement and edits.
 */
export type Id = string;
export type AxisRotation = 0 | 90 | 180 | 270;
export type Vec3 = [number, number, number];
export type BrickSize = [number, number, number];
export type BrickColor = string;
export type PartShape = 'box' | 'cylinder' | 'oval' | 'wedge' | 'leaf' | 'shade' | 'arch' | 'cone' | 'scroll' | 'capsule' | 'pillow' | 'spindle';
export type MountKind = 'floor' | 'surface' | 'wall' | 'ceiling' | 'free';
export type RoomWall = 'back' | 'front' | 'left' | 'right';
export interface RoomDefinition {
    width: number;
    depth: number;
    height: number;
    walls: RoomWall[];
    floorColor: BrickColor;
    wallColor: BrickColor;
}
export interface Brick {
    id: Id;
    partId: string;
    color: BrickColor;
    position: Vec3;
    rotation: AxisRotation;
    mount: MountKind;
    /** Element this brick belongs to. Kept explicit so MCP never has to infer hierarchy. */
    elementId?: Id;
    /** Optional explicit support edge for decorations or custom brick edits. */
    supportBrickId?: Id;
    locked?: boolean;
}
export type ElementKind = 'sofa' | 'sectional-sofa' | 'chaise-lounge' | 'armchair' | 'recliner' | 'coffee-table' | 'side-table' | 'round-pouf' | 'nesting-tables' | 'bar-cart' | 'console-table' | 'bookcase' | 'sideboard' | 'fireplace-bench' | 'window-seat' | 'piano-stool' | 'built-in-media-wall' | 'fireplace' | 'window' | 'door' | 'wall-shelf' | 'curtain' | 'rug' | 'lamp' | 'plant' | 'piano' | 'floor-lamp' | 'ottoman' | 'media-console' | 'television' | 'cabinet' | 'custom' | 'christmas-tree' | 'wreath' | 'lights' | 'gifts' | 'stocking' | 'cushion' | 'book' | 'vase' | 'photo-frame' | 'clock' | 'wall-art' | 'display-cabinet' | 'chandelier' | 'tablecloth' | 'top-hat' | 'wall-mirror' | 'throw' | 'tableware' | 'urn' | 'plate' | 'figurine' | 'tea-cup';
export type ElementRole = 'architecture' | 'furniture' | 'decoration' | 'seasonal';
export interface LivingRoomElement {
    id: Id;
    kind: ElementKind;
    role?: ElementRole;
    name: string;
    brickIds: Id[];
    position: [number, number];
    rotation: AxisRotation;
    /** Vertical offset in brick layers, used for surface and ceiling details. */
    elevation?: number;
    style?: Record<string, string | number | boolean>;
    setId?: Id;
    templateId?: string;
    /** A surface or wall element can identify the element it is attached to. */
    parentElementId?: Id;
    /** Human-facing notes help both the editor and an Agent preserve intent. */
    notes?: string;
    locked?: boolean;
}
export interface ElementSet {
    id: Id;
    name: string;
    elementIds: Id[];
    templateId?: string;
    locked?: boolean;
}
export interface RoomTemplateInstance {
    id: Id;
    templateId: string;
    name: string;
    setIds: Id[];
}
export interface SceneMetadata {
    name: string;
    description?: string;
    createdBy?: string;
    updatedAt?: string;
    style?: string;
    source?: 'manual' | 'agent' | 'template' | 'import';
    /** Saved review pose for the editor and MCP renderer. */
    camera?: {
        theta: number;
        phi: number;
        radius: number;
        target: [number, number, number];
        name?: string;
    };
}
export interface RoomScene {
    schemaVersion: 1;
    metadata: SceneMetadata;
    room: RoomDefinition;
    bricks: Brick[];
    elements: LivingRoomElement[];
    sets: ElementSet[];
    templates: RoomTemplateInstance[];
}
export interface PartDefinition {
    id: string;
    name: string;
    size: BrickSize;
    category: 'brick' | 'plate' | 'tile' | 'panel' | 'round' | 'decor';
    /** Procedural geometry owned by this repository. No external mesh is required. */
    shape?: PartShape;
    studded?: boolean;
    wallMountable?: boolean;
}
export interface ElementTemplateContext {
    nextId(prefix: string): Id;
    addBrick(input: Omit<Brick, 'id'> & {
        id?: Id;
    }): Brick;
    color: BrickColor;
}
export interface ElementTemplateResult {
    kind: ElementKind;
    name: string;
    role?: ElementRole;
    bricks: Brick[];
    footprint: {
        width: number;
        depth: number;
        height: number;
    };
}
export type CollisionIssueCode = 'overlap' | 'out_of_bounds' | 'unsupported' | 'orphan' | 'duplicate_id' | 'wall_mount' | 'invalid_support' | 'set_reference';
export interface CollisionIssue {
    code: CollisionIssueCode;
    message: string;
    brickIds: Id[];
    elementIds: Id[];
    severity: 'error' | 'warning';
    hint?: string;
}
export interface ValidationReport {
    ok: boolean;
    issues: CollisionIssue[];
    brickCount: number;
    elementCount: number;
    estimatedParts: Record<string, number>;
    supportEdges: Array<{
        brickId: Id;
        supportedBy: Id | 'floor' | 'wall' | 'ceiling';
    }>;
}
export interface RenderOptions {
    width?: number;
    height?: number;
    camera?: 'isometric' | 'top' | 'front';
    fit?: 'room' | 'content';
    /** Optional orbit overrides in radians and studs for photo-angle review. */
    theta?: number;
    phi?: number;
    radius?: number;
    target?: [number, number, number];
}
export interface ToolResult {
    ok: boolean;
    message: string;
    sceneVersion: number;
    changedIds: Id[];
    validation: ValidationReport;
    data?: unknown;
}
