import { buildElement } from './templates.js';
import { getPart, listParts, resolveColor } from './catalog.js';
import { brickBounds, elementBounds, brickElementId, horizontalOverlap, validateScene } from './collision.js';
import { getRoomTemplate, listRoomTemplates } from './room-templates.js';
function clone(value) { return structuredClone(value); }
export function createBlankScene(options = {}) {
    return {
        schemaVersion: 1,
        metadata: { name: 'Living room', source: 'manual' },
        room: {
            width: options.width || 32, depth: options.depth || 24, height: options.height || 16,
            walls: options.walls || ['back', 'left', 'right'], floorColor: resolveColor(options.floorColor, '#a87955'), wallColor: resolveColor(options.wallColor, '#eadfce'),
        },
        bricks: [], elements: [], sets: [], templates: [],
    };
}
function rotateXZ(x, z, rotation) {
    if (rotation === 90)
        return [-z, x];
    if (rotation === 180)
        return [-x, -z];
    if (rotation === 270)
        return [z, -x];
    return [x, z];
}
function nextId(scene, prefix) {
    const used = new Set([...scene.bricks.map((brick) => brick.id), ...scene.elements.map((element) => element.id), ...scene.sets.map((set) => set.id), ...scene.templates.map((template) => template.id)]);
    let index = 1;
    while (used.has(prefix + '-' + String(index).padStart(3, '0')))
        index++;
    return prefix + '-' + String(index).padStart(3, '0');
}
function failed(engine, message, validation = engine.validate()) {
    return { ok: false, message, sceneVersion: engine.version, changedIds: [], validation };
}
function roleForKind(kind) {
    if (['window', 'door', 'wall-shelf', 'curtain', 'fireplace', 'television', 'display-cabinet', 'wall-mirror', 'built-in-media-wall'].includes(kind))
        return 'architecture';
    if (['sofa', 'sectional-sofa', 'chaise-lounge', 'armchair', 'recliner', 'coffee-table', 'side-table', 'round-pouf', 'nesting-tables', 'bar-cart', 'console-table', 'bookcase', 'sideboard', 'fireplace-bench', 'window-seat', 'piano-stool', 'lamp', 'floor-lamp', 'ottoman', 'media-console', 'plant', 'piano', 'cabinet', 'rug'].includes(kind))
        return 'furniture';
    if (['christmas-tree', 'wreath', 'lights', 'gifts', 'stocking'].includes(kind))
        return 'seasonal';
    return 'decoration';
}
function normalizeRotation(value) { return value === undefined ? 0 : value; }
function segmentIntersectsExpandedRect(start, end, bounds, padding) {
    // Slab test for a line segment against the furniture rectangle expanded by
    // the walking half-width. This follows the actual door-to-centre direction
    // instead of filling the whole axis-aligned box between the two points.
    const min = [bounds.minX - padding, bounds.minZ - padding];
    const max = [bounds.maxX + padding, bounds.maxZ + padding];
    const origin = start;
    const direction = [end[0] - start[0], end[1] - start[1]];
    let near = 0;
    let far = 1;
    for (let axis = 0; axis < 2; axis++) {
        if (Math.abs(direction[axis]) < 1e-9) {
            if (origin[axis] < min[axis] || origin[axis] > max[axis])
                return false;
            continue;
        }
        let t0 = (min[axis] - origin[axis]) / direction[axis];
        let t1 = (max[axis] - origin[axis]) / direction[axis];
        if (t0 > t1)
            [t0, t1] = [t1, t0];
        near = Math.max(near, t0);
        far = Math.min(far, t1);
        if (near > far)
            return false;
    }
    return far >= 0 && near <= 1;
}
export class SceneEngine {
    current;
    history = [];
    version = 0;
    constructor(scene = createBlankScene()) {
        this.current = clone(scene);
        const validation = validateScene(this.current);
        if (!validation.ok)
            throw new Error('Cannot load invalid scene: ' + validation.issues.map((entry) => entry.message).join(' '));
    }
    get scene() { return clone(this.current); }
    get parts() { return listParts(); }
    validate() { return validateScene(this.current); }
    listRoomTemplates() { return listRoomTemplates(); }
    configureRoom(options) {
        const next = clone(this.current);
        next.room = {
            ...next.room,
            ...options,
            walls: options.walls ? [...options.walls] : next.room.walls,
            floorColor: resolveColor(options.floorColor, next.room.floorColor),
            wallColor: resolveColor(options.wallColor, next.room.wallColor),
        };
        return this.commit(next, 'Updated room definition.');
    }
    /** Save a review camera in the scene so a human and an Agent can return to
     * the same composition without passing raw orbit numbers around each time. */
    setCameraPose(pose) {
        const next = clone(this.current);
        next.metadata.camera = {
            theta: pose.theta,
            phi: Math.max(0.05, Math.min(Math.PI * 0.49, pose.phi)),
            radius: Math.max(12, Math.min(120, pose.radius)),
            target: [...pose.target],
            name: pose.name,
        };
        return this.commit(next, 'Saved camera pose' + (pose.name ? ' ' + pose.name : '') + '.', [], { camera: next.metadata.camera });
    }
    /** Compute a repeatable review camera from the bounds of selected elements. */
    frameElements(options = {}) {
        const selected = options.elementIds?.length
            ? this.current.elements.filter((element) => options.elementIds.includes(element.id))
            : this.current.elements;
        if (options.elementIds?.length && selected.length !== options.elementIds.length)
            return failed(this, 'One or more elements to frame were not found.');
        const bounds = selected.map((element) => elementBounds(this.current, element.id)).filter((value) => Boolean(value));
        if (!bounds.length)
            return failed(this, 'There are no element bounds to frame.');
        const minX = Math.min(...bounds.map((box) => box.minX));
        const maxX = Math.max(...bounds.map((box) => box.maxX));
        const minY = Math.min(...bounds.map((box) => box.minY));
        const maxY = Math.max(...bounds.map((box) => box.maxY));
        const minZ = Math.min(...bounds.map((box) => box.minZ));
        const maxZ = Math.max(...bounds.map((box) => box.maxZ));
        const padding = Math.max(0, options.padding ?? 4);
        const span = Math.max(8, Math.hypot(maxX - minX + padding, maxY - minY + padding * 0.5, maxZ - minZ + padding));
        const existing = this.current.metadata.camera;
        const pose = {
            theta: options.theta ?? existing?.theta ?? Math.PI * 0.28,
            phi: options.phi ?? existing?.phi ?? Math.PI * 0.34,
            radius: Math.max(12, Math.min(120, span * 1.18)),
            target: [(minX + maxX) / 2, Math.max(2.5, Math.min(maxY * 0.38, 6)), (minZ + maxZ) / 2],
            name: options.name || 'Auto-framed elements',
        };
        return this.setCameraPose(pose);
    }
    /** Soft composition checks used during Agent refinement. These never reject
     * a scene because they describe plausibility and sightline quality rather
     * than structural validity. */
    inspectSpatialQuality() {
        const excluded = new Set(['rug', 'curtain', 'window', 'door', 'wall-shelf', 'wall-art', 'photo-frame', 'clock', 'wreath', 'lights', 'chandelier']);
        const furniture = this.current.elements.filter((element) => !excluded.has(element.kind) && (element.role === 'furniture' || element.role === 'architecture'));
        const issues = [];
        const room = this.current.room;
        const wallKinds = new Set(['fireplace', 'display-cabinet', 'bookcase', 'sideboard', 'media-console', 'television', 'cabinet', 'piano', 'built-in-media-wall']);
        for (const element of this.current.elements) {
            if (!wallKinds.has(element.kind))
                continue;
            const bounds = elementBounds(this.current, element.id);
            if (!bounds)
                continue;
            const wallGaps = [];
            if (room.walls.includes('left'))
                wallGaps.push(bounds.minX + room.width / 2);
            if (room.walls.includes('right'))
                wallGaps.push(room.width / 2 - bounds.maxX);
            if (room.walls.includes('back'))
                wallGaps.push(bounds.minZ + room.depth / 2);
            if (room.walls.includes('front'))
                wallGaps.push(room.depth / 2 - bounds.maxZ);
            const near = wallGaps.some((gap) => gap <= 2.5);
            if (!near)
                issues.push({ code: 'wall-distance', message: element.name + ' is not close to a room wall.', severity: 'warning', elementIds: [element.id], hint: 'Use snap_element_to_wall when the reference shows built-in furniture against a wall.' });
        }
        for (let i = 0; i < furniture.length; i++)
            for (let j = i + 1; j < furniture.length; j++) {
                const a = elementBounds(this.current, furniture[i].id);
                const b = elementBounds(this.current, furniture[j].id);
                if (!a || !b)
                    continue;
                const separatedX = Math.max(a.minX - b.maxX, b.minX - a.maxX, 0);
                const separatedZ = Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ, 0);
                const gap = Math.hypot(separatedX, separatedZ);
                if (gap > 0 && gap < 1.25)
                    issues.push({ code: 'tight-clearance', message: furniture[i].name + ' and ' + furniture[j].name + ' leave only ' + gap.toFixed(1) + ' studs of clearance.', severity: 'warning', elementIds: [furniture[i].id, furniture[j].id], hint: 'Leave a visible walking gap around the coffee zone and seating.' });
            }
        const doors = this.current.elements.filter((element) => element.kind === 'door');
        for (const door of doors) {
            const doorBounds = elementBounds(this.current, door.id);
            if (!doorBounds)
                continue;
            const doorCenterX = (doorBounds.minX + doorBounds.maxX) / 2;
            const doorCenterZ = (doorBounds.minZ + doorBounds.maxZ) / 2;
            const corridorHalfWidth = 1.2;
            // Check the entry approach rather than the entire path to the room's
            // exact centre. The coffee zone naturally occupies the centre and
            // should not be reported as blocking the doorway when the approach to it
            // is clear.
            const corridorEnd = [doorCenterX * 0.35, doorCenterZ * 0.35];
            for (const element of furniture) {
                const bounds = elementBounds(this.current, element.id);
                if (!bounds)
                    continue;
                const intersects = segmentIntersectsExpandedRect([doorCenterX, doorCenterZ], corridorEnd, bounds, corridorHalfWidth);
                if (intersects)
                    issues.push({
                        code: 'blocked-entry',
                        message: element.name + ' intersects the clear path from ' + door.name + ' toward the room centre.',
                        severity: 'warning',
                        elementIds: [door.id, element.id],
                        hint: 'Keep a roughly 2.4-stud-wide entry corridor clear or move the furniture toward a wall.',
                    });
            }
        }
        const floorArea = room.width * room.depth;
        const occupiedArea = furniture.reduce((sum, element) => {
            const bounds = elementBounds(this.current, element.id);
            return bounds ? sum + Math.max(0, bounds.maxX - bounds.minX) * Math.max(0, bounds.maxZ - bounds.minZ) : sum;
        }, 0);
        const freeRatio = Math.max(0, 1 - occupiedArea / floorArea);
        if (freeRatio < 0.28)
            issues.push({ code: 'low-walkable-area', message: 'The room has approximately ' + Math.round(freeRatio * 100) + '% unobstructed floor area.', severity: 'warning', elementIds: furniture.map((element) => element.id), hint: 'Reduce duplicate furniture or move pieces toward walls.' });
        return {
            ok: issues.every((issue) => issue.severity !== 'warning'),
            issues,
            freeFloorRatio: Number(freeRatio.toFixed(3)),
            furnitureCount: furniture.length,
            savedCamera: this.current.metadata.camera || null,
        };
    }
    commit(next, message, changedIds = [], data) {
        const validation = validateScene(next);
        if (!validation.ok)
            return failed(this, message + ' ' + validation.issues.filter((entry) => entry.severity === 'error').map((entry) => entry.message).join(' '), validation);
        this.history.push(clone(this.current));
        this.current = clone(next);
        this.version++;
        return { ok: true, message, sceneVersion: this.version, changedIds, validation, data };
    }
    addElement(kind, options) {
        const rotation = normalizeRotation(options.rotation);
        let template;
        try {
            template = buildElement(kind, { ...(options.style || {}), color: options.color, name: options.name });
        }
        catch (error) {
            return failed(this, error instanceof Error ? error.message : 'Unknown element template.');
        }
        const elementId = nextId(this.current, 'element');
        const brickIds = [];
        const bricks = template.bricks.map((source, index) => {
            const [localX, localZ] = rotateXZ(source.position[0], source.position[2], rotation);
            const id = elementId + '-brick-' + String(index + 1).padStart(3, '0');
            brickIds.push(id);
            const normalizedSource = { ...source, elementId };
            return { ...normalizedSource, id, position: [options.x + localX, source.position[1] + (options.y || 0), options.z + localZ], rotation: ((source.rotation + rotation) % 360) };
        });
        const element = { id: elementId, kind, role: template.role || roleForKind(kind), name: options.name || template.name, brickIds, position: [options.x, options.z], rotation, elevation: options.y || undefined, style: options.style, setId: options.setId, templateId: kind, parentElementId: options.parentElementId, notes: options.notes };
        const next = clone(this.current);
        next.bricks.push(...bricks);
        next.elements.push(element);
        return this.commit(next, 'Placed ' + element.name + '.', [elementId, ...brickIds], { element });
    }
    addFurniture(kind, options) { return this.addElement(kind, options); }
    addCustomElement(name, options) {
        const rotation = normalizeRotation(options.rotation);
        if (!options.bricks.length)
            return failed(this, 'A custom element needs at least one brick.');
        const elementId = nextId(this.current, 'element');
        const brickIds = [];
        let bricks;
        try {
            bricks = options.bricks.map((source, index) => {
                getPart(source.partId);
                const [localX, localZ] = rotateXZ(source.offset[0], source.offset[2], rotation);
                const id = elementId + '-brick-' + String(index + 1).padStart(3, '0');
                brickIds.push(id);
                return {
                    id,
                    partId: source.partId,
                    color: resolveColor(source.color, '#858585'),
                    position: [options.x + localX, source.offset[1] + (options.y || 0), options.z + localZ],
                    rotation: ((source.rotation || 0) + rotation) % 360,
                    mount: source.mount || (source.offset[1] <= 0 ? 'floor' : 'free'),
                    elementId,
                };
            });
        }
        catch (error) {
            return failed(this, error instanceof Error ? error.message : 'Invalid custom element brick.');
        }
        const element = {
            id: elementId,
            kind: 'custom',
            role: 'furniture',
            name,
            brickIds,
            position: [options.x, options.z],
            rotation,
            elevation: options.y || undefined,
            templateId: 'custom',
            parentElementId: options.parentElementId,
            notes: options.notes,
        };
        const next = clone(this.current);
        next.bricks.push(...bricks);
        next.elements.push(element);
        return this.commit(next, 'Placed custom element ' + name + '.', [elementId, ...brickIds], { element });
    }
    addElementSet(name, items, templateId) {
        const setId = nextId(this.current, 'set');
        let working = this.current;
        const elementIds = [];
        for (const item of items) {
            const temp = new SceneEngine(working);
            const placed = temp.addElement(item.kind, { ...item, setId });
            if (!placed.ok)
                return failed(this, 'Could not place set item ' + item.kind + '.', placed.validation);
            working = temp.scene;
            const elementId = placed.data?.element?.id;
            if (elementId)
                elementIds.push(elementId);
        }
        const set = { id: setId, name, elementIds, templateId };
        working.sets.push(set);
        return this.commit(working, 'Placed element set ' + name + '.', [setId, ...elementIds], { set });
    }
    applyRoomTemplate(templateId, options = {}) {
        const template = getRoomTemplate(templateId);
        if (!template)
            return failed(this, 'Room template ' + templateId + ' was not found.');
        if (!options.replace && (this.current.bricks.length || this.current.elements.length))
            return failed(this, 'The scene is not empty. Pass replace=true to apply a room template.');
        let working = createBlankScene(template.room);
        working.metadata = { ...working.metadata, name: template.name, description: template.description, style: template.style, source: 'template' };
        const grouped = new Map();
        for (const item of template.items)
            if (item.set)
                grouped.set(item.set, [...(grouped.get(item.set) || []), item]);
        const groupedIndexes = new Set(template.items.filter((item) => item.set).map((item) => item));
        const addToWorking = (items, setName, templateSetId) => {
            if (!items.length)
                return true;
            const temp = new SceneEngine(working);
            const result = setName ? temp.addElementSet(setName, items.map(({ set: _set, ...item }) => item), templateSetId) : items.reduce((acc, item) => {
                if (!acc)
                    return acc;
                const placed = temp.addElement(item.kind, item);
                return placed.ok ? true : false;
            }, true);
            if (typeof result === 'boolean' ? !result : !result.ok)
                return false;
            working = temp.scene;
            return true;
        };
        for (const [setName, items] of grouped) {
            const definition = template.sets.find((set) => set.name === setName);
            if (!addToWorking(items, setName, template.id))
                return failed(this, 'Could not place room template set ' + setName + '.');
        }
        const ungrouped = template.items.filter((item) => !groupedIndexes.has(item));
        if (!addToWorking(ungrouped))
            return failed(this, 'Could not place ungrouped room template elements.');
        working.templates.push({ id: nextId(working, 'template'), templateId: template.id, name: template.name, setIds: working.sets.filter((set) => set.templateId === template.id).map((set) => set.id) });
        return this.commit(working, 'Applied room template ' + template.name + '.', working.elements.map((element) => element.id), { template: template.id });
    }
    moveElement(elementId, x, z, rotation) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return failed(this, 'Element ' + elementId + ' was not found.');
        if (element.locked)
            return failed(this, 'Element ' + elementId + ' is locked.');
        const descendants = new Set([elementId]);
        let changed = true;
        while (changed) {
            changed = false;
            for (const candidate of this.current.elements) {
                if (candidate.parentElementId && descendants.has(candidate.parentElementId) && !descendants.has(candidate.id)) {
                    descendants.add(candidate.id);
                    changed = true;
                }
            }
        }
        const lockedDescendant = this.current.elements.find((candidate) => descendants.has(candidate.id) && candidate.id !== elementId && candidate.locked);
        if (lockedDescendant)
            return failed(this, 'Cannot move ' + element.name + ' because child element ' + lockedDescendant.name + ' is locked.');
        const next = clone(this.current);
        const targetRotation = rotation === undefined ? element.rotation : normalizeRotation(rotation);
        const deltaRotation = ((targetRotation - element.rotation + 360) % 360);
        for (const nextElement of next.elements.filter((candidate) => descendants.has(candidate.id))) {
            const original = this.current.elements.find((candidate) => candidate.id === nextElement.id);
            const [relativeX, relativeZ] = rotateXZ(original.position[0] - element.position[0], original.position[1] - element.position[1], deltaRotation);
            const target = [x + relativeX, z + relativeZ];
            for (const brick of next.bricks.filter((candidate) => brickElementId(candidate) === nextElement.id)) {
                const [localX, localZ] = rotateXZ(brick.position[0] - original.position[0], brick.position[2] - original.position[1], deltaRotation);
                brick.position = [target[0] + localX, brick.position[1], target[1] + localZ];
                brick.rotation = ((brick.rotation + deltaRotation) % 360);
            }
            nextElement.position = target;
            nextElement.rotation = ((original.rotation + deltaRotation) % 360);
        }
        const changedIds = [...descendants, ...next.bricks.filter((brick) => brick.elementId && descendants.has(brick.elementId)).map((brick) => brick.id)];
        return this.commit(next, 'Moved ' + element.name + ' and its child elements.', changedIds);
    }
    nudgeElement(elementId, dx, dz) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return failed(this, 'Element ' + elementId + ' was not found.');
        return this.moveElement(elementId, element.position[0] + dx, element.position[1] + dz, element.rotation);
    }
    /** Place a controlled group of decorations on a host surface in one undoable change. */
    populateSurface(hostElementId, name, items) {
        const host = this.current.elements.find((candidate) => candidate.id === hostElementId);
        const hostBricks = this.current.bricks.filter((brick) => brick.elementId === hostElementId);
        if (!host || !hostBricks.length)
            return failed(this, 'Host element ' + hostElementId + ' was not found.');
        if (!items.length)
            return failed(this, 'Surface population needs at least one item.');
        const setId = nextId(this.current, 'set');
        let working = this.current;
        const elementIds = [];
        for (const item of items) {
            let preview;
            try {
                const template = buildElement(item.kind, { ...(item.style || {}), color: item.color, name: item.name });
                const rotation = normalizeRotation(item.rotation);
                preview = template.bricks.map((source) => {
                    const [localX, localZ] = rotateXZ(source.position[0], source.position[2], rotation);
                    return brickBounds({ ...source, position: [host.position[0] + item.dx + localX, source.position[1], host.position[1] + item.dz + localZ], rotation: ((source.rotation + rotation) % 360) });
                });
            }
            catch (error) {
                return failed(this, error instanceof Error ? error.message : 'Unknown surface element template.');
            }
            const supportBrick = item.supportBrickId
                ? hostBricks.find((brick) => brick.id === item.supportBrickId)
                : hostBricks
                    .map((brick) => ({ brick, bounds: brickBounds(brick), part: getPart(brick.partId) }))
                    // Prefer broad, thin horizontal surfaces. A tall mirror or cabinet
                    // door can overlap the preview in X/Z but must never become the
                    // support plane for a vase or tea service.
                    .filter((candidate) => candidate.part.size[1] <= Math.min(candidate.part.size[0], candidate.part.size[2]))
                    .map((candidate) => ({ ...candidate, overlapArea: preview.reduce((best, bounds) => {
                        const width = Math.max(0, Math.min(bounds.maxX, candidate.bounds.maxX) - Math.max(bounds.minX, candidate.bounds.minX));
                        const depth = Math.max(0, Math.min(bounds.maxZ, candidate.bounds.maxZ) - Math.max(bounds.minZ, candidate.bounds.minZ));
                        return Math.max(best, width * depth);
                    }, 0) }))
                    .filter((candidate) => candidate.overlapArea > 0.01)
                    .sort((a, b) => b.overlapArea - a.overlapArea || b.bounds.maxY - a.bounds.maxY)[0]?.brick;
            if (!supportBrick)
                return failed(this, 'Could not find a host surface for ' + item.kind + '.');
            const supportBounds = brickBounds(supportBrick);
            const previewMinY = Math.min(...preview.map((bounds) => bounds.minY));
            const elevation = supportBounds.maxY - previewMinY + (item.lift || 0);
            const temp = new SceneEngine(working);
            const result = temp.addElement(item.kind, {
                x: host.position[0] + item.dx,
                z: host.position[1] + item.dz,
                y: elevation,
                rotation: item.rotation,
                color: item.color,
                name: item.name,
                style: item.style,
                parentElementId: hostElementId,
                setId,
            });
            if (!result.ok)
                return failed(this, 'Could not populate ' + item.kind + ' on ' + host.name + '.', result.validation);
            working = temp.scene;
            const elementId = result.data?.element?.id;
            if (elementId)
                elementIds.push(elementId);
        }
        working.sets.push({ id: setId, name, elementIds });
        return this.commit(working, 'Populated ' + name + ' on ' + host.name + '.', [setId, ...elementIds], { setId, hostElementId });
    }
    /** Snap an existing element to a real brick surface and preserve its child hierarchy. */
    snapElementToSurface(elementId, hostElementId, options = {}) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        const host = this.current.elements.find((candidate) => candidate.id === hostElementId);
        if (!element || !host)
            return failed(this, 'The element or host surface was not found.');
        if (elementId === hostElementId)
            return failed(this, 'An element cannot be snapped to its own surface.');
        if (element.locked)
            return failed(this, 'Element ' + element.name + ' is locked.');
        const descendants = new Set([elementId]);
        let changed = true;
        while (changed) {
            changed = false;
            for (const candidate of this.current.elements) {
                if (candidate.parentElementId && descendants.has(candidate.parentElementId) && !descendants.has(candidate.id)) {
                    descendants.add(candidate.id);
                    changed = true;
                }
            }
        }
        if (descendants.has(hostElementId))
            return failed(this, 'Cannot snap an element onto one of its own descendants.');
        const rootBricks = this.current.bricks.filter((brick) => brick.elementId === elementId);
        const hostBricks = this.current.bricks.filter((brick) => brick.elementId === hostElementId);
        if (!rootBricks.length || !hostBricks.length)
            return failed(this, 'The element or host has no bricks.');
        const dx = options.dx || 0;
        const dz = options.dz || 0;
        const shiftedRootBounds = rootBricks.map((brick) => {
            const bounds = brickBounds(brick);
            return { ...bounds, minX: bounds.minX + host.position[0] + dx - element.position[0], maxX: bounds.maxX + host.position[0] + dx - element.position[0], minZ: bounds.minZ + host.position[1] + dz - element.position[1], maxZ: bounds.maxZ + host.position[1] + dz - element.position[1] };
        });
        const selectedHostBrick = options.supportBrickId
            ? hostBricks.find((brick) => brick.id === options.supportBrickId)
            : hostBricks
                .map((brick) => ({ brick, bounds: brickBounds(brick) }))
                .filter((candidate) => shiftedRootBounds.some((bounds) => horizontalOverlap(bounds, candidate.bounds, 0.01)))
                .sort((a, b) => b.bounds.maxY - a.bounds.maxY)[0]?.brick;
        if (!selectedHostBrick)
            return failed(this, 'No host surface overlaps the requested placement.');
        if (!hostBricks.some((brick) => brick.id === selectedHostBrick.id))
            return failed(this, 'The requested support brick does not belong to the host element.');
        const supportBounds = brickBounds(selectedHostBrick);
        const rootMinY = Math.min(...rootBricks.map((brick) => brickBounds(brick).minY));
        const dy = supportBounds.maxY - rootMinY;
        const next = clone(this.current);
        for (const nextElement of next.elements.filter((candidate) => descendants.has(candidate.id))) {
            const original = this.current.elements.find((candidate) => candidate.id === nextElement.id);
            nextElement.position = [original.position[0] + host.position[0] + dx - element.position[0], original.position[1] + host.position[1] + dz - element.position[1]];
            nextElement.elevation = (original.elevation || 0) + dy || undefined;
            if (nextElement.id === elementId)
                nextElement.parentElementId = hostElementId;
        }
        for (const brick of next.bricks.filter((candidate) => candidate.elementId && descendants.has(candidate.elementId))) {
            brick.position = [brick.position[0] + host.position[0] + dx - element.position[0], brick.position[1] + dy, brick.position[2] + host.position[1] + dz - element.position[1]];
        }
        return this.commit(next, 'Snapped ' + element.name + ' onto ' + host.name + '.', [...descendants], { hostElementId, supportBrickId: selectedHostBrick.id, offset: [dx, dz], lift: dy });
    }
    /** Move and optionally rotate every element in a set around its current centroid. */
    transformSet(setId, dx, dz, rotationDelta = 0) {
        const set = this.current.sets.find((candidate) => candidate.id === setId);
        if (!set)
            return failed(this, 'Set ' + setId + ' was not found.');
        const memberIds = new Set(set.elementIds);
        let expanded = true;
        while (expanded) {
            expanded = false;
            for (const element of this.current.elements)
                if (element.parentElementId && memberIds.has(element.parentElementId) && !memberIds.has(element.id)) {
                    memberIds.add(element.id);
                    expanded = true;
                }
        }
        const members = this.current.elements.filter((element) => memberIds.has(element.id));
        if (!members.length)
            return failed(this, 'Set ' + setId + ' has no editable elements.');
        const anchor = [members.reduce((sum, element) => sum + element.position[0], 0) / members.length, members.reduce((sum, element) => sum + element.position[1], 0) / members.length];
        const next = clone(this.current);
        for (const element of next.elements.filter((candidate) => memberIds.has(candidate.id))) {
            const original = this.current.elements.find((candidate) => candidate.id === element.id);
            const relative = rotateXZ(original.position[0] - anchor[0], original.position[1] - anchor[1], rotationDelta);
            const target = [anchor[0] + relative[0] + dx, anchor[1] + relative[1] + dz];
            for (const brick of next.bricks.filter((candidate) => brickElementId(candidate) === element.id)) {
                const local = rotateXZ(brick.position[0] - original.position[0], brick.position[2] - original.position[1], rotationDelta);
                brick.position = [target[0] + local[0], brick.position[1], target[1] + local[1]];
                brick.rotation = ((brick.rotation + rotationDelta) % 360);
            }
            element.position = target;
            element.rotation = ((element.rotation + rotationDelta) % 360);
        }
        return this.commit(next, 'Transformed set ' + set.name + '.', [...memberIds], { setId, delta: [dx, dz], rotationDelta });
    }
    snapElementToWall(elementId, wall, offset = 0.2, rotation) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        const bounds = elementBounds(this.current, elementId);
        if (!element || !bounds)
            return failed(this, 'Element ' + elementId + ' was not found.');
        let x = element.position[0];
        let z = element.position[1];
        if (wall === 'back')
            z += -this.current.room.depth / 2 + offset - bounds.minZ;
        if (wall === 'front')
            z += this.current.room.depth / 2 - offset - bounds.maxZ;
        if (wall === 'left')
            x += -this.current.room.width / 2 + offset - bounds.minX;
        if (wall === 'right')
            x += this.current.room.width / 2 - offset - bounds.maxX;
        return this.moveElement(elementId, x, z, rotation === undefined ? element.rotation : rotation);
    }
    duplicateElement(elementId, offset = [2, 2]) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return failed(this, 'Element ' + elementId + ' was not found.');
        const descendants = new Set([elementId]);
        let changed = true;
        while (changed) {
            changed = false;
            for (const candidate of this.current.elements) {
                if (candidate.parentElementId && descendants.has(candidate.parentElementId) && !descendants.has(candidate.id)) {
                    descendants.add(candidate.id);
                    changed = true;
                }
            }
        }
        const lockedDescendant = this.current.elements.find((candidate) => descendants.has(candidate.id) && candidate.locked);
        if (lockedDescendant)
            return failed(this, 'Cannot duplicate ' + element.name + ' because element ' + lockedDescendant.name + ' is locked.');
        const next = clone(this.current);
        const used = new Set([...next.bricks.map((brick) => brick.id), ...next.elements.map((candidate) => candidate.id), ...next.sets.map((set) => set.id), ...next.templates.map((template) => template.id)]);
        const allocate = (prefix) => {
            let index = 1;
            let candidate = prefix + '-' + String(index).padStart(3, '0');
            while (used.has(candidate)) {
                index++;
                candidate = prefix + '-' + String(index).padStart(3, '0');
            }
            used.add(candidate);
            return candidate;
        };
        const elementMap = new Map();
        for (const candidate of this.current.elements)
            if (descendants.has(candidate.id))
                elementMap.set(candidate.id, allocate('element'));
        const brickMap = new Map();
        for (const brick of this.current.bricks)
            if (brick.elementId && descendants.has(brick.elementId))
                brickMap.set(brick.id, allocate('brick'));
        const setMap = new Map();
        for (const set of this.current.sets)
            if (set.elementIds.some((id) => descendants.has(id)))
                setMap.set(set.id, allocate('set'));
        const copiedElements = this.current.elements.filter((candidate) => descendants.has(candidate.id)).map((candidate) => ({
            ...candidate,
            id: elementMap.get(candidate.id),
            name: candidate.id === elementId ? candidate.name + ' copy' : candidate.name + ' copy',
            position: [candidate.position[0] + offset[0], candidate.position[1] + offset[1]],
            brickIds: candidate.brickIds.map((brickId) => brickMap.get(brickId)).filter(Boolean),
            parentElementId: candidate.parentElementId ? elementMap.get(candidate.parentElementId) : undefined,
            setId: candidate.setId ? setMap.get(candidate.setId) : undefined,
        }));
        const copiedBricks = this.current.bricks.filter((brick) => brick.elementId && descendants.has(brick.elementId)).map((brick) => ({
            ...brick,
            id: brickMap.get(brick.id),
            elementId: elementMap.get(brick.elementId),
            position: [brick.position[0] + offset[0], brick.position[1], brick.position[2] + offset[1]],
            supportBrickId: brick.supportBrickId ? (brickMap.get(brick.supportBrickId) || brick.supportBrickId) : undefined,
        }));
        const copiedSets = this.current.sets.filter((set) => setMap.has(set.id)).map((set) => ({
            ...set,
            id: setMap.get(set.id),
            name: set.name + ' copy',
            elementIds: set.elementIds.filter((id) => elementMap.has(id)).map((id) => elementMap.get(id)),
        }));
        next.elements.push(...copiedElements);
        next.bricks.push(...copiedBricks);
        next.sets.push(...copiedSets);
        return this.commit(next, 'Duplicated ' + element.name + ' with child elements.', [...copiedSets.map((set) => set.id), ...copiedElements.map((candidate) => candidate.id), ...copiedBricks.map((brick) => brick.id)]);
    }
    moveBrick(brickId, position, rotation) {
        const next = clone(this.current);
        const brick = next.bricks.find((candidate) => candidate.id === brickId);
        if (!brick)
            return failed(this, 'Brick ' + brickId + ' was not found.');
        if (brick.locked)
            return failed(this, 'Brick ' + brickId + ' is locked.');
        brick.position = position;
        if (rotation !== undefined)
            brick.rotation = rotation;
        return this.commit(next, 'Moved brick ' + brickId + '.', [brickId]);
    }
    paintBricks(brickIds, color) {
        const next = clone(this.current), changed = [];
        for (const brick of next.bricks)
            if (brickIds.includes(brick.id) && !brick.locked) {
                brick.color = resolveColor(color);
                changed.push(brick.id);
            }
        if (!changed.length)
            return failed(this, 'No editable bricks matched.');
        return this.commit(next, 'Painted ' + changed.length + ' bricks.', changed);
    }
    paintElement(elementId, color) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return failed(this, 'Element ' + elementId + ' was not found.');
        return this.paintBricks(element.brickIds, color);
    }
    removeElement(elementId) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return failed(this, 'Element ' + elementId + ' was not found.');
        const descendantIds = new Set([elementId]);
        let changed = true;
        while (changed) {
            changed = false;
            for (const candidate of this.current.elements) {
                if (candidate.parentElementId && descendantIds.has(candidate.parentElementId) && !descendantIds.has(candidate.id)) {
                    descendantIds.add(candidate.id);
                    changed = true;
                }
            }
        }
        const next = clone(this.current);
        const brickIds = new Set(next.bricks.filter((brick) => brick.elementId && descendantIds.has(brick.elementId)).map((brick) => brick.id));
        next.bricks = next.bricks.filter((brick) => !brickIds.has(brick.id));
        next.elements = next.elements.filter((candidate) => !descendantIds.has(candidate.id));
        for (const set of next.sets)
            set.elementIds = set.elementIds.filter((id) => !descendantIds.has(id));
        for (const brick of next.bricks)
            if (brick.supportBrickId && brickIds.has(brick.supportBrickId))
                brick.supportBrickId = undefined;
        return this.commit(next, 'Removed ' + element.name + (descendantIds.size > 1 ? ' and its attached details.' : '.'), [...descendantIds, ...brickIds]);
    }
    /** Try nearby grid positions and return the first hard-collision-free repair. */
    repairElement(elementId, maxRadius = 6) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return failed(this, 'Element ' + elementId + ' was not found.');
        const original = this.current;
        for (let radius = 1; radius <= maxRadius; radius++) {
            for (const [dx, dz] of [[radius, 0], [-radius, 0], [0, radius], [0, -radius], [radius, radius], [-radius, radius], [radius, -radius], [-radius, -radius]]) {
                const temp = new SceneEngine(original);
                const result = temp.moveElement(elementId, element.position[0] + dx, element.position[1] + dz, element.rotation);
                if (result.ok)
                    return this.commit(temp.scene, 'Repaired ' + element.name + ' by moving it to a clear position.', [elementId], { offset: [dx, dz] });
            }
        }
        return failed(this, 'No clear nearby position was found for ' + element.name + '.');
    }
    undo() {
        const previous = this.history.pop();
        if (!previous)
            return failed(this, 'There is nothing to undo.');
        this.current = previous;
        this.version++;
        return { ok: true, message: 'Undid the last change.', sceneVersion: this.version, changedIds: [], validation: validateScene(this.current) };
    }
    addTemplate(templateId, name = templateId) {
        const id = nextId(this.current, 'template'), next = clone(this.current);
        next.templates.push({ id, templateId, name, setIds: [] });
        return this.commit(next, 'Registered room template ' + name + '.', [id]);
    }
    save() { return JSON.stringify(this.current, null, 2); }
    load(scene) {
        const next = clone(scene), validation = validateScene(next);
        if (!validation.ok)
            return failed(this, 'The scene is invalid and was not loaded.', validation);
        this.history.push(clone(this.current));
        this.current = next;
        this.version++;
        return { ok: true, message: 'Loaded scene.', sceneVersion: this.version, changedIds: [], validation };
    }
    inspectElement(elementId) {
        const element = this.current.elements.find((candidate) => candidate.id === elementId);
        if (!element)
            return null;
        return { ...element, bounds: elementBounds(this.current, elementId), bricks: this.current.bricks.filter((brick) => brickElementId(brick) === elementId) };
    }
    /**
     * List usable horizontal planes on an element. Agents can inspect this
     * before placing a vase, book or seasonal prop and choose an exact shelf or
     * mantel brick instead of guessing from the element's global bounds.
     */
    inspectSurfaces(hostElementId) {
        const host = this.current.elements.find((candidate) => candidate.id === hostElementId);
        if (!host)
            return null;
        return this.current.bricks
            .filter((brick) => brick.elementId === hostElementId)
            .map((brick) => {
            const part = getPart(brick.partId);
            const bounds = brickBounds(brick);
            const horizontalArea = Math.max(0, bounds.maxX - bounds.minX) * Math.max(0, bounds.maxZ - bounds.minZ);
            const horizontal = part.size[1] <= Math.min(part.size[0], part.size[2]);
            return { brickId: brick.id, partId: brick.partId, topY: bounds.maxY, bounds, horizontal, area: Number(horizontalArea.toFixed(3)) };
        })
            .filter((surface) => surface.horizontal)
            .sort((a, b) => b.topY - a.topY || b.area - a.area);
    }
    summary() {
        return {
            sceneVersion: this.version, metadata: this.current.metadata, room: this.current.room,
            brickCount: this.current.bricks.length, elementCount: this.current.elements.length,
            elements: this.current.elements.map((element) => ({ id: element.id, kind: element.kind, role: element.role, name: element.name, position: element.position, rotation: element.rotation, brickCount: element.brickIds.length, bounds: elementBounds(this.current, element.id), setId: element.setId })),
            sets: this.current.sets.map((set) => ({ id: set.id, name: set.name, elementIds: set.elementIds })),
            validation: this.validate(),
        };
    }
}
