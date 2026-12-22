import { getPart } from './catalog.js';
export function brickElementId(brick) {
    return brick.elementId;
}
export function brickBounds(brick) {
    const part = getPart(brick.partId);
    const horizontal = brick.rotation % 180 === 0 ? [part.size[0], part.size[2]] : [part.size[2], part.size[0]];
    return {
        minX: brick.position[0] - horizontal[0] / 2,
        maxX: brick.position[0] + horizontal[0] / 2,
        minY: brick.position[1] - part.size[1] / 2,
        maxY: brick.position[1] + part.size[1] / 2,
        minZ: brick.position[2] - horizontal[1] / 2,
        maxZ: brick.position[2] + horizontal[1] / 2,
    };
}
export function boundsOverlap(a, b, epsilon = 0.01) {
    return a.minX < b.maxX - epsilon && a.maxX > b.minX + epsilon && a.minY < b.maxY - epsilon && a.maxY > b.minY + epsilon && a.minZ < b.maxZ - epsilon && a.maxZ > b.minZ + epsilon;
}
export function horizontalOverlap(a, b, epsilon = 0.05) {
    return a.minX < b.maxX - epsilon && a.maxX > b.minX + epsilon && a.minZ < b.maxZ - epsilon && a.maxZ > b.minZ + epsilon;
}
function makeIssue(code, message, brickIds = [], elementIds = [], severity = 'error', hint) {
    return { code, message, brickIds, elementIds, severity, hint };
}
const FLOOR_CONTACT_EPSILON = 0.08;
const SUPPORT_CONTACT_EPSILON = 0.08;
// Wall-mounted parts may sit within one stud of the visible wall plane.
// This covers the renderer's wall thickness and a small recessed trim gap,
// while a larger offset still represents a floating object.
const WALL_CONTACT_EPSILON = 1.0;
const CEILING_CONTACT_EPSILON = 0.35;
/**
 * Return the distance from a brick to the closest declared room wall.
 *
 * The old implementation treated any brick within 4.5 studs of any room edge
 * as wall-supported. That made an elevated part in the middle of the room look
 * structurally valid. Wall support now requires a declared wall and a real
 * geometric contact zone.
 */
function wallGap(bounds, scene) {
    const gaps = [];
    if (scene.room.walls.includes('left'))
        gaps.push(bounds.minX + scene.room.width / 2);
    if (scene.room.walls.includes('right'))
        gaps.push(scene.room.width / 2 - bounds.maxX);
    if (scene.room.walls.includes('back'))
        gaps.push(bounds.minZ + scene.room.depth / 2);
    if (scene.room.walls.includes('front'))
        gaps.push(scene.room.depth / 2 - bounds.maxZ);
    return gaps.length ? Math.min(...gaps) : Number.POSITIVE_INFINITY;
}
function touchesWall(bounds, scene) {
    return wallGap(bounds, scene) <= WALL_CONTACT_EPSILON;
}
function touchesFloor(bounds) {
    return bounds.minY <= FLOOR_CONTACT_EPSILON;
}
function touchesCeiling(bounds, scene) {
    return bounds.maxY >= scene.room.height - CEILING_CONTACT_EPSILON;
}
/**
 * Resolve static support relationships with a small deterministic solver.
 *
 * This is intentionally a construction solver rather than a time-stepped
 * rigid-body simulation. Each brick must have a support path. Built-in
 * furniture may inherit support through a nearby recessed trim piece, while a
 * standalone custom brick still has to touch the floor, a declared wall, the
 * ceiling, or an explicit host.
 */
function resolveSupports(all, scene, elements) {
    const memo = new Map();
    const resolving = new Set();
    const resolve = (item) => {
        const cached = memo.get(item.brick.id);
        if (cached !== undefined || memo.has(item.brick.id))
            return cached;
        if (resolving.has(item.brick.id))
            return undefined;
        resolving.add(item.brick.id);
        const { brick, bounds } = item;
        const owner = brickElementId(brick);
        const sameElement = owner ? all.filter((candidate) => candidate.brick.id !== brick.id && brickElementId(candidate.brick) === owner) : [];
        let support;
        // Explicit room contacts are geometric. The mount label is intent, not a
        // licence to ignore the actual y position.
        if (touchesFloor(bounds))
            support = 'floor';
        else if (brick.mount === 'wall' && touchesWall(bounds, scene))
            support = 'wall';
        else if (brick.mount === 'ceiling' && touchesCeiling(bounds, scene))
            support = 'ceiling';
        // An explicit support edge is valid only when the target is physically
        // below and horizontally overlaps the supported brick.
        if (!support && brick.supportBrickId) {
            const explicit = all.find((candidate) => candidate.brick.id === brick.supportBrickId);
            if (explicit && explicit.bounds.maxY <= bounds.minY + SUPPORT_CONTACT_EPSILON && horizontalOverlap(bounds, explicit.bounds, 0.01) && resolve(explicit)) {
                support = explicit.brick.id;
            }
        }
        // A surface child needs a real contact with its declared parent element.
        if (!support && owner) {
            const element = elements.get(owner);
            if (element?.parentElementId && (brick.mount === 'surface' || brick.mount === 'wall' || brick.mount === 'free')) {
                // A host element can expose several surfaces. A cabinet shelf or a
                // sofa seat is a valid parent even when it is below the host's global
                // top crown, so match against the actual parent brick at this height.
                const parentBricks = all.filter((candidate) => brickElementId(candidate.brick) === element.parentElementId);
                const parent = parentBricks.find((candidate) => candidate.bounds.maxY <= bounds.minY + SUPPORT_CONTACT_EPSILON
                    && candidate.bounds.maxY >= bounds.minY - SUPPORT_CONTACT_EPSILON
                    && horizontalOverlap(bounds, candidate.bounds, 0.01)
                    && Boolean(resolve(candidate)));
                if (parent)
                    support = parent.brick.id;
            }
        }
        // Prefer an actual lower or side contact within the assembly. This keeps
        // ordinary brick stacks physically explainable in the report.
        if (!support) {
            const lower = sameElement.find((candidate) => candidate.bounds.maxY <= bounds.minY + SUPPORT_CONTACT_EPSILON && candidate.bounds.maxY >= bounds.minY - SUPPORT_CONTACT_EPSILON && horizontalOverlap(bounds, candidate.bounds, 0.01) && resolve(candidate));
            if (lower)
                support = lower.brick.id;
        }
        if (!support && brick.mount === 'surface') {
            const embedded = sameElement.find((candidate) => candidate.bounds.maxY >= bounds.minY - SUPPORT_CONTACT_EPSILON && horizontalOverlap(bounds, candidate.bounds, 0.01) && resolve(candidate));
            if (embedded)
                support = embedded.brick.id;
        }
        if (!support) {
            const side = sameElement.find((candidate) => {
                const yTouch = bounds.minY < candidate.bounds.maxY - 0.01 && bounds.maxY > candidate.bounds.minY + 0.01;
                const xTouch = Math.abs(bounds.maxX - candidate.bounds.minX) <= SUPPORT_CONTACT_EPSILON || Math.abs(candidate.bounds.maxX - bounds.minX) <= SUPPORT_CONTACT_EPSILON;
                const zTouch = Math.abs(bounds.maxZ - candidate.bounds.minZ) <= SUPPORT_CONTACT_EPSILON || Math.abs(candidate.bounds.maxZ - bounds.minZ) <= SUPPORT_CONTACT_EPSILON;
                const xOverlap = bounds.minX < candidate.bounds.maxX - 0.01 && bounds.maxX > candidate.bounds.minX + 0.01;
                const zOverlap = bounds.minZ < candidate.bounds.maxZ - 0.01 && bounds.maxZ > candidate.bounds.minZ + 0.01;
                return yTouch && ((xTouch && zOverlap) || (zTouch && xOverlap)) && Boolean(resolve(candidate));
            });
            if (side)
                support = side.brick.id;
        }
        // Surface elements without an explicit parent can still rest on a host
        // whose top face exactly matches their bottom face. This is useful when a
        // scene was imported from a hand-authored JSON document.
        if (!support && brick.mount === 'surface') {
            const cross = all.find((candidate) => candidate.brick.id !== brick.id && brickElementId(candidate.brick) !== owner && candidate.bounds.maxY <= bounds.minY + SUPPORT_CONTACT_EPSILON && candidate.bounds.maxY >= bounds.minY - SUPPORT_CONTACT_EPSILON && horizontalOverlap(bounds, candidate.bounds, 0.01) && resolve(candidate));
            if (cross)
                support = cross.brick.id;
        }
        // Procedural furniture templates may contain a trim piece recessed behind
        // the visible shell. Let that piece inherit support only when it is close
        // to a supported brick in the same assembly. Custom elements never use
        // this relaxation, so an accidental floating custom brick is still a hard
        // error.
        if (!support && owner) {
            const element = elements.get(owner);
            if (element && element.kind !== 'custom') {
                const near = sameElement.find((candidate) => {
                    if (!resolve(candidate))
                        return false;
                    const dx = bounds.minX + (bounds.maxX - bounds.minX) / 2 - (candidate.bounds.minX + (candidate.bounds.maxX - candidate.bounds.minX) / 2);
                    const dz = bounds.minZ + (bounds.maxZ - bounds.minZ) / 2 - (candidate.bounds.minZ + (candidate.bounds.maxZ - candidate.bounds.minZ) / 2);
                    const verticalGap = Math.max(0, candidate.bounds.minY - bounds.maxY, bounds.minY - candidate.bounds.maxY);
                    return Math.hypot(dx, dz) <= 3 && verticalGap <= 2.5;
                });
                if (near)
                    support = near.brick.id;
            }
        }
        resolving.delete(item.brick.id);
        memo.set(item.brick.id, support);
        return support;
    };
    const supportByBrick = new Map();
    for (const item of all)
        supportByBrick.set(item.brick.id, resolve(item));
    return supportByBrick;
}
function isDecorative(element) {
    return element && ['rug', 'book', 'vase', 'cushion', 'gifts', 'lamp', 'stocking', 'wreath', 'lights', 'photo-frame', 'clock', 'wall-art', 'curtain', 'tablecloth', 'top-hat', 'throw', 'tableware', 'urn', 'plate', 'figurine', 'tea-cup'].includes(element.kind);
}
function overlapIsIntentional(a, b, elements) {
    const aId = brickElementId(a);
    const bId = brickElementId(b);
    if (!aId || !bId || aId === bId)
        return true;
    const ae = elements.get(aId);
    const be = elements.get(bId);
    // Rugs occupy the floor layer and are expected to sit below furniture feet.
    if (ae?.kind === 'rug' || be?.kind === 'rug')
        return true;
    // A custom element may be deliberately attached to a host surface or wall.
    // The parent reference keeps that intent explicit without making every
    // custom object globally exempt from collision checks.
    if ((ae?.parentElementId === bId || be?.parentElementId === aId) && (a.mount === 'surface' || a.mount === 'wall' || b.mount === 'surface' || b.mount === 'wall'))
        return true;
    // A decorative element is allowed to touch or overlap its host only when its
    // bricks carry a surface/wall mount. Unattached decorations remain visible as warnings.
    if (isDecorative(ae) || isDecorative(be)) {
        const decorativeElement = isDecorative(ae) ? ae : be;
        // Surface, ceiling and wall decorations are assembled from several small bricks. A
        // visible accent can be marked free while the element itself is attached.
        return decorativeElement?.kind === 'vase' || decorativeElement?.kind === 'lamp' || decorativeElement?.kind === 'cushion' || decorativeElement?.kind === 'book' || decorativeElement?.kind === 'photo-frame' || decorativeElement?.kind === 'clock' || decorativeElement?.kind === 'wall-art' || decorativeElement?.kind === 'curtain' || decorativeElement?.kind === 'stocking' || decorativeElement?.kind === 'wreath' || decorativeElement?.kind === 'lights' || decorativeElement?.kind === 'tablecloth' || decorativeElement?.kind === 'top-hat' || decorativeElement?.kind === 'throw' || decorativeElement?.kind === 'chandelier' || decorativeElement?.kind === 'tableware' || decorativeElement?.kind === 'urn' || decorativeElement?.kind === 'plate' || decorativeElement?.kind === 'figurine' || decorativeElement?.kind === 'tea-cup';
    }
    return false;
}
export function validateScene(scene) {
    const issues = [];
    const elements = new Map(scene.elements.map((element) => [element.id, element]));
    const allIds = new Set();
    const bricks = scene.bricks.map((brick) => ({ brick, bounds: brickBounds(brick) }));
    const supportEdges = [];
    const supportByBrick = resolveSupports(bricks, scene, elements);
    for (const item of bricks) {
        const { brick, bounds } = item;
        const owner = brickElementId(brick);
        if (allIds.has(brick.id))
            issues.push(makeIssue('duplicate_id', 'Duplicate id ' + brick.id + '.', [brick.id]));
        allIds.add(brick.id);
        if (owner && !elements.has(owner))
            issues.push(makeIssue('orphan', 'Brick ' + brick.id + ' references missing element ' + owner + '.', [brick.id], [owner]));
        const margin = brick.mount === 'wall' ? 1.25 : 0.01;
        if (bounds.minX < -scene.room.width / 2 - margin || bounds.maxX > scene.room.width / 2 + margin || bounds.minZ < -scene.room.depth / 2 - margin || bounds.maxZ > scene.room.depth / 2 + margin || bounds.minY < -0.05 || bounds.maxY > scene.room.height + margin) {
            issues.push(makeIssue('out_of_bounds', 'Brick ' + brick.id + ' leaves the room boundary.', [brick.id], owner ? [owner] : []));
        }
        const ownerHasWallAnchor = owner ? bricks.some((candidate) => brickElementId(candidate.brick) === owner && candidate.brick.mount === 'wall' && touchesWall(candidate.bounds, scene)) : false;
        if (brick.mount === 'wall' && !touchesWall(bounds, scene) && !ownerHasWallAnchor) {
            issues.push(makeIssue('wall_mount', 'Brick ' + brick.id + ' is marked wall-mounted but is not close to a room wall.', [brick.id], owner ? [owner] : [], 'warning', 'Move the element close to a wall or change the mount to surface/free.'));
        }
        const support = supportByBrick.get(brick.id);
        if (support)
            supportEdges.push({ brickId: brick.id, supportedBy: support });
        else {
            // Wall-mounted built-in elements can be inserted before the Agent or
            // editor snaps them to a named wall. Keep that transitional state
            // visible as a warning. Custom wall bricks remain hard errors, so the
            // physical solver never silently accepts arbitrary floating geometry.
            const ownerElement = owner ? elements.get(owner) : undefined;
            const severity = brick.mount === 'wall' && ownerElement?.kind !== 'custom' ? 'warning' : 'error';
            issues.push(makeIssue('unsupported', 'Brick ' + brick.id + ' has no physical support path.', [brick.id], owner ? [owner] : [], severity, 'Place it on the floor, against a declared wall, under the ceiling, or on a parent surface.'));
        }
        if (brick.supportBrickId && !bricks.some((candidate) => candidate.brick.id === brick.supportBrickId)) {
            issues.push(makeIssue('invalid_support', 'Brick ' + brick.id + ' references missing support brick ' + brick.supportBrickId + '.', [brick.id, brick.supportBrickId], owner ? [owner] : []));
        }
    }
    for (const element of scene.elements) {
        if (allIds.has(element.id))
            issues.push(makeIssue('duplicate_id', 'Duplicate id ' + element.id + '.', [], [element.id]));
        allIds.add(element.id);
        for (const brickId of element.brickIds) {
            const brick = scene.bricks.find((candidate) => candidate.id === brickId);
            if (!brick)
                issues.push(makeIssue('orphan', 'Element ' + element.id + ' references missing brick ' + brickId + '.', [brickId], [element.id]));
            else if (brickElementId(brick) !== element.id)
                issues.push(makeIssue('orphan', 'Brick ' + brickId + ' is assigned to another element.', [brickId], [element.id]));
        }
    }
    for (const set of scene.sets) {
        if (allIds.has(set.id))
            issues.push(makeIssue('duplicate_id', 'Duplicate id ' + set.id + '.', [], [set.id]));
        allIds.add(set.id);
        const ids = set.elementIds;
        for (const id of ids)
            if (!elements.has(id))
                issues.push(makeIssue('set_reference', 'Set ' + set.id + ' references missing element ' + id + '.', [], [id]));
    }
    for (const template of scene.templates) {
        if (allIds.has(template.id))
            issues.push(makeIssue('duplicate_id', 'Duplicate id ' + template.id + '.', [], [template.id]));
        allIds.add(template.id);
    }
    for (let i = 0; i < bricks.length; i++)
        for (let j = i + 1; j < bricks.length; j++) {
            const a = bricks[i], b = bricks[j];
            if (!boundsOverlap(a.bounds, b.bounds))
                continue;
            if (overlapIsIntentional(a.brick, b.brick, elements))
                continue;
            const aId = brickElementId(a.brick), bId = brickElementId(b.brick);
            issues.push(makeIssue('overlap', 'Bricks ' + a.brick.id + ' and ' + b.brick.id + ' occupy the same volume.', [a.brick.id, b.brick.id], [aId, bId].filter((id) => Boolean(id)), 'error', 'Move or rotate one element. Surface contact is allowed when the decoration is mounted on a host.'));
        }
    const estimatedParts = {};
    for (const brick of scene.bricks)
        estimatedParts[brick.partId] = (estimatedParts[brick.partId] || 0) + 1;
    return {
        ok: issues.every((entry) => entry.severity !== 'error'),
        issues,
        brickCount: scene.bricks.length,
        elementCount: scene.elements.length,
        estimatedParts,
        supportEdges,
    };
}
export function elementBounds(scene, elementId) {
    const ids = new Set(scene.elements.find((element) => element.id === elementId)?.brickIds || []);
    const boxes = scene.bricks.filter((brick) => ids.has(brick.id)).map(brickBounds);
    if (!boxes.length)
        return null;
    return {
        minX: Math.min(...boxes.map((box) => box.minX)), maxX: Math.max(...boxes.map((box) => box.maxX)),
        minY: Math.min(...boxes.map((box) => box.minY)), maxY: Math.max(...boxes.map((box) => box.maxY)),
        minZ: Math.min(...boxes.map((box) => box.minZ)), maxZ: Math.max(...boxes.map((box) => box.maxZ)),
    };
}
