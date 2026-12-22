import type { AxisRotation, Brick, BrickColor, ElementKind, ElementRole, Id, RoomScene, ToolResult } from './types.js';
export declare function createBlankScene(options?: Partial<RoomScene['room']>): RoomScene;
export declare class SceneEngine {
    private current;
    private history;
    version: number;
    constructor(scene?: RoomScene);
    get scene(): RoomScene;
    get parts(): import("./types.js").PartDefinition[];
    validate(): import("./types.js").ValidationReport;
    listRoomTemplates(): {
        id: string;
        name: string;
        description: string;
        style: string;
        room: import("./types.js").RoomDefinition;
        elementCount: number;
    }[];
    configureRoom(options: Partial<RoomScene['room']>): ToolResult;
    /** Save a review camera in the scene so a human and an Agent can return to
     * the same composition without passing raw orbit numbers around each time. */
    setCameraPose(pose: {
        theta: number;
        phi: number;
        radius: number;
        target: [number, number, number];
        name?: string;
    }): ToolResult;
    /** Compute a repeatable review camera from the bounds of selected elements. */
    frameElements(options?: {
        elementIds?: Id[];
        padding?: number;
        theta?: number;
        phi?: number;
        name?: string;
    }): ToolResult;
    /** Soft composition checks used during Agent refinement. These never reject
     * a scene because they describe plausibility and sightline quality rather
     * than structural validity. */
    inspectSpatialQuality(): {
        ok: boolean;
        issues: {
            code: string;
            message: string;
            severity: "warning" | "info";
            elementIds: string[];
            hint: string;
        }[];
        freeFloorRatio: number;
        furnitureCount: number;
        savedCamera: {
            theta: number;
            phi: number;
            radius: number;
            target: [number, number, number];
            name?: string;
        } | null;
    };
    private commit;
    addElement(kind: ElementKind, options: {
        x: number;
        z: number;
        y?: number;
        rotation?: AxisRotation;
        color?: BrickColor;
        name?: string;
        setId?: string;
        parentElementId?: string;
        notes?: string;
        style?: Record<string, string | number | boolean>;
    }): ToolResult;
    addFurniture(kind: ElementKind, options: Parameters<SceneEngine['addElement']>[1]): ToolResult;
    addCustomElement(name: string, options: {
        x: number;
        z: number;
        y?: number;
        rotation?: AxisRotation;
        parentElementId?: string;
        notes?: string;
        bricks: Array<{
            partId: string;
            offset: [number, number, number];
            color?: BrickColor;
            rotation?: AxisRotation;
            mount?: Brick['mount'];
        }>;
    }): ToolResult;
    addElementSet(name: string, items: Array<{
        kind: ElementKind;
        x: number;
        z: number;
        y?: number;
        rotation?: AxisRotation;
        color?: string;
        style?: Record<string, string | number | boolean>;
        parentElementId?: string;
    }>, templateId?: string): ToolResult;
    applyRoomTemplate(templateId: string, options?: {
        replace?: boolean;
    }): ToolResult;
    moveElement(elementId: string, x: number, z: number, rotation?: AxisRotation): ToolResult;
    nudgeElement(elementId: string, dx: number, dz: number): ToolResult;
    /** Place a controlled group of decorations on a host surface in one undoable change. */
    populateSurface(hostElementId: string, name: string, items: Array<{
        kind: ElementKind;
        dx: number;
        dz: number;
        lift?: number;
        supportBrickId?: string;
        color?: string;
        name?: string;
        rotation?: AxisRotation;
        style?: Record<string, string | number | boolean>;
    }>): ToolResult;
    /** Snap an existing element to a real brick surface and preserve its child hierarchy. */
    snapElementToSurface(elementId: string, hostElementId: string, options?: {
        dx?: number;
        dz?: number;
        supportBrickId?: string;
    }): ToolResult;
    /** Move and optionally rotate every element in a set around its current centroid. */
    transformSet(setId: string, dx: number, dz: number, rotationDelta?: AxisRotation): ToolResult;
    snapElementToWall(elementId: string, wall: 'back' | 'front' | 'left' | 'right', offset?: number, rotation?: AxisRotation): ToolResult;
    duplicateElement(elementId: string, offset?: [number, number]): ToolResult;
    moveBrick(brickId: string, position: [number, number, number], rotation?: AxisRotation): ToolResult;
    paintBricks(brickIds: string[], color: BrickColor): ToolResult;
    paintElement(elementId: string, color: BrickColor): ToolResult;
    removeElement(elementId: string): ToolResult;
    /** Try nearby grid positions and return the first hard-collision-free repair. */
    repairElement(elementId: string, maxRadius?: number): ToolResult;
    undo(): ToolResult;
    addTemplate(templateId: string, name?: string): ToolResult;
    save(): string;
    load(scene: RoomScene): ToolResult;
    inspectElement(elementId: string): {
        bounds: import("./collision.js").Bounds | null;
        bricks: Brick[];
        id: Id;
        kind: ElementKind;
        role?: ElementRole;
        name: string;
        brickIds: Id[];
        position: [number, number];
        rotation: AxisRotation;
        elevation?: number;
        style?: Record<string, string | number | boolean>;
        setId?: Id;
        templateId?: string;
        parentElementId?: Id;
        notes?: string;
        locked?: boolean;
    } | null;
    /**
     * List usable horizontal planes on an element. Agents can inspect this
     * before placing a vase, book or seasonal prop and choose an exact shelf or
     * mantel brick instead of guessing from the element's global bounds.
     */
    inspectSurfaces(hostElementId: string): {
        brickId: string;
        partId: string;
        topY: number;
        bounds: import("./collision.js").Bounds;
        horizontal: boolean;
        area: number;
    }[] | null;
    summary(): {
        sceneVersion: number;
        metadata: import("./types.js").SceneMetadata;
        room: import("./types.js").RoomDefinition;
        brickCount: number;
        elementCount: number;
        elements: {
            id: string;
            kind: ElementKind;
            role: ElementRole | undefined;
            name: string;
            position: [number, number];
            rotation: AxisRotation;
            brickCount: number;
            bounds: import("./collision.js").Bounds | null;
            setId: string | undefined;
        }[];
        sets: {
            id: string;
            name: string;
            elementIds: string[];
        }[];
        validation: import("./types.js").ValidationReport;
    };
}
