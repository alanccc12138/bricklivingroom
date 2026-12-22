#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import * as z from 'zod/v4';
import { createBlankScene, SceneEngine } from './engine.js';
import { listElementTemplates } from './templates.js';
import { listRoomTemplates } from './room-templates.js';
import { listParts, PART_LIBRARY } from './catalog.js';
import { renderScenePng } from './renderer.js';
const elementKinds = [
    'sofa', 'sectional-sofa', 'chaise-lounge', 'armchair', 'recliner', 'coffee-table', 'side-table', 'round-pouf', 'nesting-tables', 'bar-cart', 'console-table', 'bookcase', 'sideboard', 'fireplace-bench', 'window-seat', 'piano-stool', 'built-in-media-wall', 'fireplace', 'window', 'door', 'wall-shelf', 'curtain', 'rug', 'lamp', 'floor-lamp', 'ottoman', 'media-console', 'plant', 'piano', 'television', 'cabinet', 'custom',
    'christmas-tree', 'wreath', 'lights', 'gifts', 'stocking', 'cushion', 'book', 'vase', 'photo-frame', 'clock', 'wall-art',
    'display-cabinet', 'chandelier', 'tablecloth', 'top-hat', 'wall-mirror', 'throw', 'tableware', 'urn', 'plate', 'figurine', 'tea-cup',
];
function textResult(value, isError = false) {
    return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }], isError };
}
function operationResult(value) {
    return textResult(value, !value.ok);
}
export function createLivingRoomMcp(engine) {
    const server = new McpServer({ name: 'bricklivingroom', version: '1.0.0' });
    server.registerTool('get_room', {
        description: 'Read the current living room summary, element ids, brick counts, and validation status before making a change.',
    }, async () => textResult(engine.summary()));
    server.registerTool('configure_room', {
        description: 'Set the room dimensions, wall visibility and palette before placing furniture. Existing elements are kept only when they still fit the new room.',
        inputSchema: {
            width: z.number().positive().optional(),
            depth: z.number().positive().optional(),
            height: z.number().positive().optional(),
            walls: z.array(z.enum(['back', 'front', 'left', 'right'])).optional(),
            floorColor: z.string().optional(),
            wallColor: z.string().optional(),
        },
    }, async (options) => operationResult(engine.configureRoom(options)));
    server.registerTool('list_elements', {
        description: 'List living-room elements and reusable templates. Furniture, architecture, decoration, and seasonal items are all elements.',
    }, async () => textResult({ templates: listElementTemplates(), current: engine.summary().elements }));
    server.registerTool('list_room_templates', {
        description: 'List complete living-room presets. Use a template when the user asks for a coherent starting layout, then refine its elements.',
    }, async () => textResult(listRoomTemplates()));
    server.registerTool('apply_room_template', {
        description: 'Apply a complete living-room template. This replaces the current scene only when replace=true is supplied.',
        inputSchema: { templateId: z.string(), replace: z.boolean().optional() },
    }, async ({ templateId, replace }) => operationResult(engine.applyRoomTemplate(templateId, { replace })));
    server.registerTool('list_parts', {
        description: 'Search the primitive brick palette. Use this when a template is insufficient and you need to edit individual bricks.',
        inputSchema: { query: z.string().optional().describe('Part id, name, or category filter') },
    }, async ({ query }) => textResult({ library: PART_LIBRARY, parts: listParts(query || '') }));
    server.registerTool('place_element', {
        description: 'Place one complete living-room element from a template. Prefer this tool for sofas, tables, decorations, and holiday items because it creates a coherent editable element.',
        inputSchema: {
            kind: z.enum(elementKinds),
            x: z.number().describe('Room X position in studs'),
            z: z.number().describe('Room Z position in studs'),
            y: z.number().optional().describe('Vertical elevation in brick layers. Use this for surface details such as a vase on a table.'),
            rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
            color: z.string().optional(),
            name: z.string().optional(),
            setId: z.string().optional(),
            parentElementId: z.string().optional(),
            style: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
        },
    }, async ({ kind, x, z: depth, y, rotation, color, name, setId, parentElementId, style }) => operationResult(engine.addElement(kind, { x, z: depth, y, rotation: rotation, color, name, setId, parentElementId, style })));
    server.registerTool('move_element', {
        description: 'Move or rotate an existing element by id. The engine rejects a change that creates a hard collision or leaves the room.',
        inputSchema: {
            elementId: z.string(),
            x: z.number(),
            z: z.number(),
            rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
        },
    }, async ({ elementId, x, z: depth, rotation }) => operationResult(engine.moveElement(elementId, x, depth, rotation)));
    server.registerTool('place_element_set', {
        description: 'Place several coherent elements as one undoable set. Use this for seating groups, coffee zones, or holiday decorations.',
        inputSchema: {
            name: z.string(),
            templateId: z.string().optional(),
            items: z.array(z.object({
                kind: z.enum(elementKinds), x: z.number(), z: z.number(), y: z.number().optional(),
                rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
                color: z.string().optional(), parentElementId: z.string().optional(), style: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
            })).min(1),
        },
    }, async ({ name, templateId, items }) => operationResult(engine.addElementSet(name, items, templateId)));
    server.registerTool('create_custom_element', {
        description: 'Create a named editable element from the procedural part library. Use this for a unique piece whose silhouette is not covered by a reusable template. Offsets are local to the element origin.',
        inputSchema: {
            name: z.string().min(1),
            x: z.number(),
            z: z.number(),
            y: z.number().optional(),
            rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
            parentElementId: z.string().optional(),
            notes: z.string().optional(),
            bricks: z.array(z.object({
                partId: z.string(),
                offset: z.tuple([z.number(), z.number(), z.number()]),
                color: z.string().optional(),
                rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
                mount: z.enum(['floor', 'surface', 'wall', 'ceiling', 'free']).optional(),
            })).min(1),
        },
    }, async ({ name, x, z: depth, y, rotation, parentElementId, notes, bricks }) => operationResult(engine.addCustomElement(name, { x, z: depth, y, rotation: rotation, parentElementId, notes, bricks })));
    server.registerTool('remove_element', {
        description: 'Remove an element, its bricks and all attached child details. Use get_room first when the scene has many elements.',
        inputSchema: { elementId: z.string() },
    }, async ({ elementId }) => operationResult(engine.removeElement(elementId)));
    server.registerTool('nudge_element', {
        description: 'Move an element by a small grid delta during composition refinement.',
        inputSchema: { elementId: z.string(), dx: z.number(), dz: z.number() },
    }, async ({ elementId, dx, dz }) => operationResult(engine.nudgeElement(elementId, dx, dz)));
    server.registerTool('populate_surface', {
        description: 'Place a controlled, editable group of decorations on a table, mantel, shelf or other host surface. Offsets are relative to the host element centre and every child keeps an explicit parent reference.',
        inputSchema: {
            hostElementId: z.string(),
            name: z.string().min(1),
            items: z.array(z.object({
                kind: z.enum(elementKinds), dx: z.number(), dz: z.number(), lift: z.number().optional(),
                supportBrickId: z.string().optional().describe('Optional exact host brick id for a shelf, mantel or other specific surface.'),
                rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
                color: z.string().optional(), name: z.string().optional(),
                style: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
            })).min(1),
        },
    }, async ({ hostElementId, name, items }) => operationResult(engine.populateSurface(hostElementId, name, items)));
    server.registerTool('snap_element_to_surface', {
        description: 'Attach an existing element to a real brick surface. The engine chooses the highest overlapping host surface or accepts an explicit supportBrickId, adjusts elevation, and carries child elements with the host attachment.',
        inputSchema: {
            elementId: z.string(),
            hostElementId: z.string(),
            dx: z.number().optional().describe('Room-space X offset from the host centre.'),
            dz: z.number().optional().describe('Room-space Z offset from the host centre.'),
            supportBrickId: z.string().optional().describe('Optional exact host brick id, useful for a cabinet shelf or mantel.'),
        },
    }, async ({ elementId, hostElementId, dx, dz, supportBrickId }) => operationResult(engine.snapElementToSurface(elementId, hostElementId, { dx, dz, supportBrickId })));
    server.registerTool('transform_set', {
        description: 'Move and optionally rotate all elements in an editable set as one composition change. Use this to refine a seating group or a dense display arrangement.',
        inputSchema: {
            setId: z.string(), dx: z.number(), dz: z.number(),
            rotationDelta: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
        },
    }, async ({ setId, dx, dz, rotationDelta }) => operationResult(engine.transformSet(setId, dx, dz, rotationDelta)));
    server.registerTool('snap_element_to_wall', {
        description: 'Anchor an existing element to a named room wall while preserving its editable element identity. Use this for windows, curtains, fireplaces, cabinets and wall art.',
        inputSchema: {
            elementId: z.string(),
            wall: z.enum(['back', 'front', 'left', 'right']),
            offset: z.number().min(0).optional(),
            rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
        },
    }, async ({ elementId, wall, offset, rotation }) => operationResult(engine.snapElementToWall(elementId, wall, offset, rotation)));
    server.registerTool('duplicate_element', {
        description: 'Duplicate an element with a small offset, useful for matching repeated chairs, lamps or decorations.',
        inputSchema: { elementId: z.string(), offset: z.tuple([z.number(), z.number()]).optional() },
    }, async ({ elementId, offset }) => operationResult(engine.duplicateElement(elementId, offset)));
    server.registerTool('repair_element', {
        description: 'Search nearby grid positions for a clear location when an element is blocked by a hard collision.',
        inputSchema: { elementId: z.string(), maxRadius: z.number().int().min(1).max(16).optional() },
    }, async ({ elementId, maxRadius }) => operationResult(engine.repairElement(elementId, maxRadius)));
    server.registerTool('inspect_element', {
        description: 'Inspect one element, its bounds and its brick-level geometry before making a precise edit.',
        inputSchema: { elementId: z.string() },
    }, async ({ elementId }) => textResult(engine.inspectElement(elementId)));
    server.registerTool('inspect_surfaces', {
        description: 'List usable horizontal surfaces on a table, mantel, shelf or cabinet. Use the returned brickId with populate_surface when a precise support plane is needed.',
        inputSchema: { hostElementId: z.string() },
    }, async ({ hostElementId }) => textResult(engine.inspectSurfaces(hostElementId)));
    server.registerTool('move_brick', {
        description: 'Make a precise brick-level adjustment after an element template has been placed.',
        inputSchema: {
            brickId: z.string(),
            position: z.tuple([z.number(), z.number(), z.number()]),
            rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
        },
    }, async ({ brickId, position, rotation }) => operationResult(engine.moveBrick(brickId, position, rotation)));
    server.registerTool('paint_bricks', {
        description: 'Paint a selected group of bricks with a palette colour.',
        inputSchema: { brickIds: z.array(z.string()).min(1), color: z.string() },
    }, async ({ brickIds, color }) => operationResult(engine.paintBricks(brickIds, color)));
    server.registerTool('paint_element', {
        description: 'Recolour every editable brick in one furniture, architecture or decoration element. Palette names such as cream and dark brown are accepted.',
        inputSchema: { elementId: z.string(), color: z.string() },
    }, async ({ elementId, color }) => operationResult(engine.paintElement(elementId, color)));
    server.registerTool('inspect_collisions', {
        description: 'Run deterministic collision, boundary, overlap, static-support, and orphan checks. Fix every error before declaring a build complete.',
    }, async () => textResult(engine.validate(), !engine.validate().ok));
    server.registerTool('inspect_support', {
        description: 'Explain why each brick is stable or floating. The static support solver reports floor, wall, ceiling, parent-surface and assembly support edges separately from visual overlap checks.',
    }, async () => {
        const validation = engine.validate();
        const hardUnsupported = validation.issues.filter((issue) => issue.code === 'unsupported' && issue.severity === 'error');
        return textResult({
            ok: validation.ok,
            supportEdges: validation.supportEdges,
            unsupported: validation.issues.filter((issue) => issue.code === 'unsupported'),
            invalidSupport: validation.issues.filter((issue) => issue.code === 'invalid_support'),
        }, hardUnsupported.length > 0 || validation.issues.some((issue) => issue.code === 'invalid_support' && issue.severity === 'error'));
    });
    server.registerTool('inspect_spatial_quality', {
        description: 'Run soft composition checks for wall plausibility, walking clearance and unobstructed floor area. These warnings guide visual refinement and do not replace collision validation.',
    }, async () => {
        const quality = engine.inspectSpatialQuality();
        return textResult(quality);
    });
    server.registerTool('set_camera_pose', {
        description: 'Save a reusable review camera for the current room. Use this after matching a reference photo angle so later renders and the editor return to the same composition.',
        inputSchema: {
            theta: z.number().describe('Orbit azimuth in radians.'),
            phi: z.number().describe('Orbit elevation in radians.'),
            radius: z.number().positive().describe('Camera distance in studs.'),
            target: z.tuple([z.number(), z.number(), z.number()]),
            name: z.string().optional(),
        },
    }, async ({ theta, phi, radius, target, name }) => operationResult(engine.setCameraPose({ theta, phi, radius, target, name })));
    server.registerTool('frame_elements', {
        description: 'Compute and save a review camera that frames selected elements. Omit elementIds to frame the whole room. Theta and phi keep the desired photo direction while the engine derives target and distance from geometry.',
        inputSchema: {
            elementIds: z.array(z.string()).optional(),
            padding: z.number().min(0).optional().describe('Extra room-space padding around the selected bounds.'),
            theta: z.number().optional().describe('Optional orbit azimuth in radians.'),
            phi: z.number().optional().describe('Optional orbit elevation in radians.'),
            name: z.string().optional(),
        },
    }, async ({ elementIds, padding, theta, phi, name }) => operationResult(engine.frameElements({ elementIds, padding, theta, phi, name })));
    server.registerTool('render_room', {
        description: 'Render the current room with the same Three.js WebGL renderer used by the editor so the agent can inspect composition, materials, occlusion and detail. Use isometric for general review and top for placement review.',
        inputSchema: {
            camera: z.enum(['isometric', 'top', 'front']).optional(),
            fit: z.enum(['room', 'content']).optional(),
            width: z.number().int().min(320).max(1600).optional(),
            height: z.number().int().min(240).max(1200).optional(),
            theta: z.number().optional().describe('Optional orbit azimuth in radians for photo-angle review.'),
            phi: z.number().optional().describe('Optional orbit elevation in radians for photo-angle review.'),
            radius: z.number().positive().optional().describe('Optional camera distance in studs.'),
            target: z.tuple([z.number(), z.number(), z.number()]).optional().describe('Optional camera target point in room coordinates.'),
        },
    }, async ({ camera, fit, width, height, theta, phi, radius, target }) => {
        const savedCamera = engine.scene.metadata.camera;
        const png = await renderScenePng(engine.scene, {
            camera,
            fit,
            width,
            height,
            theta: theta ?? savedCamera?.theta,
            phi: phi ?? savedCamera?.phi,
            radius: radius ?? savedCamera?.radius,
            target: target ?? savedCamera?.target,
        });
        return {
            content: [
                { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
                { type: 'text', text: JSON.stringify(engine.summary(), null, 2) },
            ],
        };
    });
    server.registerTool('undo', {
        description: 'Undo the last accepted scene change. One complete agent request should map to one undoable change when possible.',
    }, async () => operationResult(engine.undo()));
    server.registerTool('save_scene', {
        description: 'Return the complete canonical RoomScene JSON for saving or handing back to the host application.',
    }, async () => ({ content: [{ type: 'text', text: engine.save() }] }));
    return server;
}
async function loadInitialScene() {
    const path = process.env.BRICKLIVINGROOM_SCENE;
    if (!path)
        return createBlankScene();
    const raw = await readFile(path, 'utf8');
    return JSON.parse(raw);
}
async function main() {
    const engine = new SceneEngine(await loadInitialScene());
    const server = createLivingRoomMcp(engine);
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('bricklivingroom MCP server is running');
}
if (import.meta.url === `file://${process.argv[1]}`)
    main().catch((error) => { console.error(error); process.exit(1); });
