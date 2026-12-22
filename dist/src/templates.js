import { COLORS, getPart, resolveColor } from './catalog.js';
class Builder {
    color;
    counter = 0;
    bricks = [];
    constructor(color) {
        this.color = color;
    }
    nextId(prefix) { return `${prefix}-${++this.counter}`; }
    addBrick(input) {
        const brick = { ...input, color: resolveColor(input.color), id: input.id || this.nextId('brick') };
        this.bricks.push(brick);
        return brick;
    }
    add(partId, x, y, z, color = this.color, mount = 'free', rotation = 0) {
        const part = getPart(partId);
        return this.addBrick({ partId, color: resolveColor(color), position: [x, y + part.size[1] / 2, z], rotation, mount });
    }
    fillWithOffset(offsetX, offsetZ, width, depth, layers, partId, color, mount, yStart) {
        const part = getPart(partId);
        const axisCenters = (extent, step) => {
            // A narrow element still gets one centred brick instead of silently
            // losing its geometry when the chosen part is wider than the footprint.
            const count = Math.max(1, Math.floor((extent + 1e-6) / step));
            if (count === 1)
                return [0];
            return Array.from({ length: count }, (_, index) => -((count - 1) * step) / 2 + index * step);
        };
        const xs = axisCenters(width, part.size[0]);
        const zs = axisCenters(depth, part.size[2]);
        for (let y = 0; y < layers; y++)
            for (const x of xs)
                for (const z of zs) {
                    this.add(partId, offsetX + x, yStart + y * part.size[1], offsetZ + z, color, mount);
                }
    }
    fill(width, depth, layers, partId, color = this.color, mount = 'free', yStart = 0) {
        this.fillWithOffset(0, 0, width, depth, layers, partId, color, mount, yStart);
    }
    fillAt(offsetX, offsetZ, width, depth, layers, partId, color = this.color, mount = 'free', yStart = 0) {
        this.fillWithOffset(offsetX, offsetZ, width, depth, layers, partId, color, mount, yStart);
    }
}
function result(builder, kind, name, width, depth, height) {
    return { kind, name, bricks: builder.bricks, footprint: { width, depth, height } };
}
function sofa(options = {}) {
    const color = String(options.color || COLORS.tan);
    const accent = String(options.accent || COLORS.darkTan);
    const wood = String(options.wood || COLORS.brown);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(color);
    b.fill(10, 4, 2, 'rounded_brick_2x2', color);
    b.fill(8, 3, 1, 'tile_2x2', accent, 'surface', 2);
    for (const x of [-4.5, 4.5]) {
        b.add('sofa_arm_1x4', x, 1, 0, accent, 'free');
        b.add('upholstery_roll_1x4', x, 1.15, 0.05, color, 'surface');
        b.add('upholstery_piping_1x4', x, 1.25, 0.48, pattern, 'surface');
    }
    b.fillAt(0, -0.5, 10, 1, 2, 'brick_2x2', accent, 'surface', 2);
    for (const x of [-3, 0, 3]) {
        b.add('sofa_cushion_2x2', x, 2.33, 0.5, accent, 'surface');
        b.add('sofa_back_2x2', x, 2.33, -1.45, color, 'surface');
        b.add('tile_1x2', x, 2.95, 0.5, pattern, 'surface');
        b.add('round_1x1', x, 3.12, -1.2, wood, 'surface');
        b.add('spindle_1x1', x, 3.55, -1.62, wood, 'surface');
        for (const buttonX of [x - 0.75, x + 0.75])
            b.add('round_1x1', buttonX, 3.34, -1.2, wood, 'surface');
    }
    // A continuous upholstered crest visually joins the three tufted back
    // cushions and gives the sofa a recognisable rolled silhouette from a
    // distance.
    b.add('sofa_back_roll_8x1', 0, 4.25, -1.58, color, 'surface');
    // Two loose pillows break up the straight cushion row and make the sofa
    // read as a soft, lived-in piece from the main camera.
    b.add('sofa_pillow_2x2', -3.05, 3.3, 0.15, pattern, 'surface', 0);
    b.add('sofa_pillow_2x2', 3.05, 3.3, 0.15, pattern, 'surface', 90);
    b.add('sofa_front_apron_8x1', 0, 0.95, 1.92, accent, 'surface');
    for (const x of [-3.5, 3.5])
        for (const z of [-1.5, 1.5])
            b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    b.add('carved_rail_8x1', 0, 4.75, -1.55, wood, 'surface');
    for (const x of [-4.5, 4.5])
        b.add('furniture_arch_1x4', x, 3.2, -1.55, wood, 'surface');
    return result(b, 'sofa', String(options.name || 'Sofa'), 10, 4, 7);
}
function armchair(options = {}) {
    const color = String(options.color || COLORS.tan);
    const accent = String(options.accent || COLORS.reddishBrown);
    const wood = String(options.wood || COLORS.brown);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(color);
    b.fill(5, 4, 2, 'rounded_brick_1x2', color);
    b.fill(3, 3, 1, 'tile_2x2', accent, 'surface', 2);
    for (const x of [-2, 2]) {
        b.add('armrest_1x3', x, 1, 0, accent, 'free');
        b.add('upholstery_roll_1x4', x, 1.15, 0.05, color, 'surface');
        b.add('upholstery_piping_1x4', x, 1.25, 0.48, pattern, 'surface');
    }
    b.fillAt(0, -0.5, 5, 1, 2, 'brick_1x2', accent, 'surface', 2);
    b.add('sofa_cushion_2x2', 0, 2.33, 0.5, accent, 'surface');
    b.add('sofa_back_2x2', 0, 2.33, -1.45, color, 'surface');
    b.add('tile_1x2', 0, 2.95, 0.5, pattern, 'surface');
    b.add('round_1x1', 0, 3.12, -1.2, wood, 'surface');
    b.add('spindle_1x1', 0, 3.55, -1.62, wood, 'surface');
    for (const buttonX of [-0.75, 0.75])
        b.add('round_1x1', buttonX, 3.34, -1.2, wood, 'surface');
    b.add('armchair_back_roll_4x1', 0, 4.25, -1.58, color, 'surface');
    b.add('sofa_pillow_2x2', 0, 3.3, 0.15, pattern, 'surface');
    b.add('armchair_front_apron_4x1', 0, 0.95, 1.92, accent, 'surface');
    b.add('carved_crest_4x1', 0, 4.75, -1.55, wood, 'surface');
    b.add('furniture_arch_1x4', 0, 3.2, -1.55, wood, 'surface');
    for (const x of [-1.8, 1.8])
        for (const z of [-1.5, 1.5])
            b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    return result(b, 'armchair', String(options.name || 'Armchair'), 5, 4, 7);
}
function sectionalSofa(options = {}) {
    const color = String(options.color || COLORS.tan);
    const accent = String(options.accent || COLORS.darkTan);
    const wood = String(options.wood || COLORS.brown);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(color);
    // L-shaped seating is a high-signal silhouette in wide living-room photos.
    b.fillAt(-1, 0, 10, 4, 2, 'rounded_brick_2x2', color);
    b.fillAt(4.5, 2.5, 4, 5, 2, 'rounded_brick_2x2', color);
    b.fillAt(-1, -0.5, 10, 1, 2, 'brick_2x2', accent, 'surface', 2);
    b.fillAt(4.5, 2.7, 4, 1, 2, 'brick_2x2', accent, 'surface', 2);
    for (const x of [-4, -1, 2]) {
        b.add('sofa_cushion_2x2', x, 2.33, 0.5, accent, 'surface');
        b.add('sofa_back_2x2', x, 2.33, -1.45, color, 'surface');
        b.add('round_1x1', x, 3.12, -1.2, wood, 'surface');
    }
    b.add('sofa_back_roll_8x1', -1, 4.25, -1.58, color, 'surface');
    b.add('chaise_cushion_4x3', 4.5, 2.33, 2.4, accent, 'surface');
    b.add('chaise_back_4x1', 4.5, 2.33, 4.25, color, 'surface');
    b.add('sofa_pillow_2x2', -3.8, 3.25, 0.35, pattern, 'surface');
    b.add('sofa_pillow_2x2', 1.8, 3.25, 0.35, pattern, 'surface');
    b.add('sofa_front_apron_8x1', -1, 0.95, 1.92, accent, 'surface');
    for (const [x, z] of [[-5, -1.5], [3, -1.5], [3, 4.5]])
        b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    return result(b, 'sectional-sofa', String(options.name || 'Sectional sofa'), 13, 7, 7);
}
function chaiseLounge(options = {}) {
    const color = String(options.color || COLORS.tan);
    const accent = String(options.accent || COLORS.darkTan);
    const wood = String(options.wood || COLORS.brown);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(color);
    // A chaise has a single strong arm and a long upholstered seat. Keeping the
    // arm and back as separate parts lets an Agent recolour or replace either
    // silhouette detail without rebuilding the whole piece.
    b.fill(6, 5, 2, 'rounded_brick_2x2', color);
    b.fill(5, 4, 1, 'tile_2x2', accent, 'surface', 2);
    b.add('chaise_cushion_4x3', 0.25, 2.33, 0.55, color, 'surface');
    b.add('chaise_back_4x1', 0.25, 2.33, -1.85, color, 'surface');
    b.add('chaise_arm_1x4', -2.55, 1, 0.05, accent, 'free');
    b.add('upholstery_roll_1x4', -2.55, 1.15, 0.1, color, 'surface');
    b.add('chaise_bolster_3x1', 0.2, 3.35, 0.1, pattern, 'surface');
    b.add('sofa_pillow_2x2', 1.8, 3.25, -0.7, pattern, 'surface', 90);
    b.add('sofa_front_apron_8x1', 0.25, 0.95, 2.35, accent, 'surface');
    for (const [x, z] of [[-2.1, -1.8], [2.1, -1.8], [-2.1, 1.8], [2.1, 1.8]])
        b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    return result(b, 'chaise-lounge', String(options.name || 'Chaise lounge'), 7, 6, 7);
}
function recliner(options = {}) {
    const color = String(options.color || COLORS.darkTan);
    const accent = String(options.accent || COLORS.brown);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(color);
    b.fill(4, 4, 2, 'rounded_brick_1x2', color);
    b.fill(3, 3, 1, 'tile_2x2', accent, 'surface', 2);
    b.add('armrest_1x3', -1.8, 1, 0, accent, 'free');
    b.add('armrest_1x3', 1.8, 1, 0, accent, 'free');
    b.add('sofa_cushion_2x2', 0, 2.33, 0.45, color, 'surface');
    b.add('recliner_back_3x2', 0, 2.6, -1.35, color, 'surface');
    b.add('sofa_pillow_2x2', 0, 3.25, -0.35, pattern, 'surface');
    b.add('recliner_footrest_2x3', 0, 1.1, 3.0, color, 'floor');
    for (const x of [-1.5, 1.5])
        for (const z of [-1.5, 1.5])
            b.add('carved_leg_1x1', x, 0, z, accent, 'floor');
    return result(b, 'recliner', String(options.name || 'Recliner'), 5, 7, 7);
}
function roundPouf(options = {}) {
    const color = String(options.color || COLORS.olive);
    const top = String(options.top || COLORS.cream);
    const b = new Builder(color);
    b.add('pouf_base_3x3', 0, 0, 0, color, 'floor');
    b.add('pouf_cushion_3x3', 0, 1, 0, top, 'surface');
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
        b.add('round_1x1', x, 0, z, COLORS.brown, 'floor');
    return result(b, 'round-pouf', String(options.name || 'Round pouf'), 4, 4, 3);
}
function nestingTables(options = {}) {
    const wood = String(options.color || COLORS.brown);
    const top = String(options.top || COLORS.darkTan);
    const b = new Builder(wood);
    const tables = [
        { x: -2.2, z: 0.6, y: 2.45, partId: 'nesting_table_top_4x3', scale: 1 },
        { x: 0.4, z: 0.1, y: 1.8, partId: 'nesting_table_top_3x2', scale: 0.82 },
        { x: 2.5, z: -0.35, y: 1.2, partId: 'nesting_table_top_2x2', scale: 0.62 },
    ];
    for (const table of tables) {
        b.add(table.partId, table.x, table.y, table.z, top, 'surface');
        for (const [dx, dz] of [[-1, -0.65], [1, -0.65], [-1, 0.65], [1, 0.65]]) {
            b.add('nesting_table_leg_1x1', table.x + dx * table.scale, 0, table.z + dz * table.scale, wood, 'floor');
        }
        // A thin trim under each top reinforces the nested silhouette in a front
        // view while the top remains a separate editable part.
        b.add('furniture_apron_6x1', table.x, Math.max(0.5, table.y - 0.55), table.z, wood, 'surface', 0);
    }
    return result(b, 'nesting-tables', String(options.name || 'Nesting tables'), 8, 4, 4);
}
function barCart(options = {}) {
    const wood = String(options.color || COLORS.darkBrown);
    const metal = String(options.metal || COLORS.gold);
    const glass = String(options.glass || COLORS.glassBlue);
    const b = new Builder(wood);
    for (const y of [1.5, 4.0])
        b.add('bar_cart_shelf_4x2', 0, y, 0, y > 2 ? wood : glass, 'surface');
    for (const [x, z] of [[-1.5, -0.65], [1.5, -0.65], [-1.5, 0.65], [1.5, 0.65]]) {
        b.add('bar_cart_post_1x1', x, 0, z, metal, 'floor');
        b.add('bar_cart_wheel_1x1', x, 0, z + 0.45, metal, 'floor');
    }
    for (const z of [-1, 1])
        b.add('bar_cart_rail_4x1', 0, 4.8, z, metal, 'surface');
    b.add('round_2x2', -0.8, 4.25, 0, COLORS.white, 'surface');
    b.add('round_1x1', 0.6, 4.25, 0, COLORS.gold, 'surface');
    return result(b, 'bar-cart', String(options.name || 'Bar cart'), 5, 3, 6);
}
function fireplaceBench(options = {}) {
    const color = String(options.color || COLORS.darkTan);
    const wood = String(options.wood || COLORS.brown);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(color);
    b.fill(8, 3, 2, 'brick_2x4', wood, 'floor');
    b.add('bench_cushion_8x2', 0, 2.0, 0.1, color, 'surface');
    b.add('bench_arm_1x3', -4.2, 1, 0, wood, 'free');
    b.add('bench_arm_1x3', 4.2, 1, 0, wood, 'free');
    b.add('tile_2x4', 0, 2.65, 0, pattern, 'surface');
    for (const x of [-3, 3])
        for (const z of [-1, 1])
            b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    return result(b, 'fireplace-bench', String(options.name || 'Fireplace bench'), 10, 4, 4);
}
function windowSeat(options = {}) {
    const wood = String(options.wood || COLORS.brown);
    const color = String(options.color || COLORS.tan);
    const pattern = String(options.pattern || COLORS.cream);
    const b = new Builder(wood);
    b.add('window_seat_base_8x3', 0, 0, 0, wood, 'floor');
    b.add('window_seat_cushion_8x3', 0, 1, 0.1, color, 'surface');
    b.add('window_seat_arm_1x3', -4.2, 0.5, 0, wood, 'free');
    b.add('window_seat_arm_1x3', 4.2, 0.5, 0, wood, 'free');
    b.add('window_seat_pillow_2x2', -2.5, 2.0, -0.55, pattern, 'surface');
    b.add('window_seat_pillow_2x2', 0, 2.0, -0.55, pattern, 'surface');
    b.add('window_seat_pillow_2x2', 2.5, 2.0, -0.55, pattern, 'surface');
    for (const x of [-3, 3])
        for (const z of [-1, 1])
            b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    return result(b, 'window-seat', String(options.name || 'Window seat'), 10, 4, 5);
}
function pianoStool(options = {}) {
    const wood = String(options.color || COLORS.darkBrown);
    const seat = String(options.seat || COLORS.darkTan);
    const b = new Builder(wood);
    b.add('piano_stool_seat_3x2', 0, 2.0, 0, seat, 'surface');
    for (const [x, z] of [[-1, -0.55], [1, -0.55], [-1, 0.55], [1, 0.55]])
        b.add('piano_stool_post_1x1', x, 0, z, wood, 'floor');
    b.add('furniture_apron_6x1', 0, 1.45, 0, wood, 'surface');
    return result(b, 'piano-stool', String(options.name || 'Piano stool'), 4, 3, 3);
}
function builtInMediaWall(options = {}) {
    const panel = String(options.color || COLORS.darkBrown);
    const trim = String(options.trim || COLORS.brown);
    const screen = String(options.screen || COLORS.black);
    const b = new Builder(panel);
    // The rear face of every wall panel is deliberately offset toward the
    // element origin. That makes snap_element_to_wall work with the same
    // origin regardless of which back/side wall the Agent chooses.
    b.add('media_wall_panel_12x8', 0, 2.0, -0.85, panel, 'wall');
    b.add('media_wall_trim_12x1', 0, 9.75, -0.85, trim, 'wall');
    b.add('screen_panel_2x4', 0, 4.2, -1.08, screen, 'wall');
    b.add('screen_frame_1x4', -4.5, 4.2, -1.08, trim, 'wall');
    b.add('screen_frame_1x4', 4.5, 4.2, -1.08, trim, 'wall');
    b.add('media_wall_shelf_10x2', 0, 0.8, -0.15, trim, 'floor');
    b.add('media_wall_shelf_10x2', 0, 2.0, -0.15, panel, 'surface');
    for (const x of [-4, 4])
        b.add('carved_leg_1x1', x, 0, 0.25, trim, 'floor');
    return result(b, 'built-in-media-wall', String(options.name || 'Built-in media wall'), 13, 3, 11);
}
function consoleTable(options = {}) {
    const wood = String(options.color || COLORS.brown);
    const trim = String(options.trim || COLORS.gold);
    const b = new Builder(wood);
    b.add('console_top_8x2', 0, 3, 0, wood, 'floor');
    b.add('console_apron_8x1', 0, 2.35, 0.55, trim, 'surface');
    for (const x of [-3, 3])
        for (const z of [-0.65, 0.65])
            b.add('carved_leg_1x1', x, 0, z, wood, 'floor');
    for (const x of [-2.5, 0, 2.5])
        b.add('tile_1x2', x, 3.3, 0.2, trim, 'surface');
    return result(b, 'console-table', String(options.name || 'Console table'), 8, 2, 4);
}
function piano(options = {}) {
    const wood = String(options.color || COLORS.darkBrown);
    const trim = String(options.trim || COLORS.brown);
    const keyColor = String(options.keys || COLORS.white);
    const b = new Builder(wood);
    b.add('piano_body_8x4', 0, 2, 0, wood, 'floor');
    b.add('piano_lid_8x2', 0, 4.25, -0.55, trim, 'surface');
    b.add('piano_keyboard_6x1', 0, 2.65, 2.05, keyColor, 'surface');
    for (const x of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
        b.add('tile_1x1', x, 2.95, 2.15, keyColor, 'surface');
    for (const x of [-3, 3])
        b.add('carved_leg_1x1', x, 0, 0, wood, 'floor');
    b.add('ornate_crown_8x1', 0, 4.7, -1.5, trim, 'surface');
    return result(b, 'piano', String(options.name || 'Upright piano'), 9, 5, 6);
}
function coffeeTable(options = {}) {
    const color = String(options.color || COLORS.reddishBrown);
    const top = String(options.top || COLORS.brown);
    const b = new Builder(color);
    b.add('table_pedestal_2x2', 0, 0, 0, color, 'floor');
    b.add('round_3x3', 0, 1.65, 0, color, 'floor');
    b.add('furniture_apron_6x1', 0, 1.55, 0, color, 'surface');
    for (const x of [-2.2, 2.2])
        for (const z of [-0.8, 0.8])
            b.add('table_scroll_2x2', x, 0, z, color, 'floor');
    b.add('oval_table_top_8x4', 0, 2, 0, top, 'surface');
    return result(b, 'coffee-table', String(options.name || 'Coffee table'), 8, 5, 4);
}
function sideTable(options = {}) {
    const color = String(options.color || COLORS.brown);
    const b = new Builder(color);
    b.fill(3, 3, 1, 'rounded_brick_2x2', color, 'free', 1);
    b.fill(3, 3, 1, 'tile_2x2', COLORS.tan, 'surface', 2);
    for (const x of [-1, 1])
        for (const z of [-1, 1])
            b.add('table_leg_1x1', x, 0, z, color, 'floor');
    return result(b, 'side-table', String(options.name || 'Side table'), 3, 3, 4);
}
function bookcase(options = {}) {
    const color = String(options.color || COLORS.darkBrown);
    const b = new Builder(color);
    b.fill(6, 2, 1, 'brick_2x2', color, 'wall', 0);
    for (const x of [-2.5, 2.5])
        b.fill(1, 2, 8, 'brick_1x2', color, 'wall');
    for (const y of [1, 3, 5, 7])
        b.fill(5, 1, 1, 'brick_1x4', color, 'wall', y);
    for (const y of [1.4, 3.4, 5.4]) {
        b.add('brick_1x1', -1.5, y, 0, COLORS.gold, 'wall');
        b.add('brick_1x2', 0, y, 0, COLORS.red, 'wall');
        b.add('brick_1x1', 1.5, y, 0, COLORS.blue, 'wall');
    }
    b.fill(7, 2, 1, 'plate_2x4', color, 'wall', 8);
    return result(b, 'bookcase', String(options.name || 'Bookcase'), 6, 2, 9);
}
function displayCabinet(options = {}) {
    const color = String(options.color || COLORS.darkBrown);
    const glass = String(options.glass || COLORS.glassBlue);
    const trim = String(options.trim || COLORS.brown);
    const b = new Builder(color);
    // A Victorian hutch reads through a heavy lower sideboard, tall glazed upper
    // case, turned corner posts and a shaped crown. The front is +Z so the same
    // element remains believable after a quarter-turn against a side wall.
    b.fill(10, 4, 1, 'brick_2x4', color, 'floor');
    b.fillAt(0, 0, 8, 3, 3, 'brick_2x4', color, 'floor', 1);
    b.add('tile_2x4', 0, 3.1, 0.1, trim, 'surface');
    for (const x of [-3.2, 3.2]) {
        b.add('cabinet_post_1x1', x, 3.3, 0, trim, 'floor');
        b.add('cabinet_post_1x1', x, 4.3, 0, trim, 'floor');
        b.add('cabinet_post_1x1', x, 5.3, 0, trim, 'floor');
        b.add('cabinet_post_1x1', x, 6.3, 0, trim, 'floor');
        b.add('cabinet_post_1x1', x, 7.3, 0, trim, 'floor');
        b.add('cabinet_post_1x1', x, 8.3, 0, trim, 'floor');
        b.add('cabinet_post_1x1', x, 9.3, 0, trim, 'floor');
    }
    b.add('cabinet_panel_6x8', 0, 6.5, -1.45, color, 'floor');
    for (const y of [4.2, 6.2, 8.2, 10.0])
        b.add('cabinet_shelf_6x2', 0, y, 0, trim, 'floor');
    b.add('cabinet_glass_2x6', -1.65, 6.8, 1.45, glass, 'floor');
    b.add('cabinet_glass_2x6', 1.65, 6.8, 1.45, glass, 'floor');
    b.add('cabinet_mullion_1x8', 0, 6.8, 1.5, trim, 'floor');
    b.add('arch_1x4', -1.65, 9.5, 1.52, trim, 'floor');
    b.add('arch_1x4', 1.65, 9.5, 1.52, trim, 'floor');
    for (const x of [-2.2, 0, 2.2]) {
        b.add('panel_2x2', x, 1.1, 1.52, trim, 'surface');
        b.add('tile_1x1', x, 2.4, 1.72, COLORS.gold, 'surface');
    }
    for (const y of [4.5, 6.5, 8.5]) {
        b.add('brick_1x1', -2, y, 0.35, COLORS.gold, 'surface');
        b.add('brick_1x2', 0, y, 0.35, COLORS.white, 'surface');
        b.add('brick_1x1', 2, y, 0.35, COLORS.blue, 'surface');
    }
    b.add('cabinet_arch_8x2', 0, 10.15, 0, trim, 'floor');
    b.add('cabinet_crown_scroll_8x1', 0, 11.15, 0, trim, 'floor');
    for (const x of [-4, 4])
        b.add('carved_leg_1x1', x, 0, 0, trim, 'floor');
    return result(b, 'display-cabinet', String(options.name || 'Display cabinet'), 10, 4, 13);
}
function sideboard(options = {}) {
    const color = String(options.color || COLORS.darkBrown);
    const b = new Builder(color);
    b.fill(8, 2, 3, 'rounded_brick_2x2', color, 'floor');
    b.fill(8, 2, 1, 'tile_2x4', COLORS.brown, 'surface', 3);
    for (const x of [-2.5, 0, 2.5])
        b.add('tile_1x2', x, 1.5, -1.05, COLORS.gold, 'surface');
    return result(b, 'sideboard', String(options.name || 'Sideboard'), 8, 2, 4);
}
function fireplace(options = {}) {
    const color = String(options.color || COLORS.reddishBrown);
    const dark = String(options.dark || COLORS.darkBrown);
    const mantle = String(options.mantle || COLORS.brown);
    const metal = String(options.metal || COLORS.gold);
    const b = new Builder(color);
    // A deep hearth and two turned pilasters give the fireplace a strong
    // silhouette from a distance. The black opening stays recessed behind the
    // front surround so it reads as a real architectural element.
    b.add('fireplace_hearth_10x3', 0, 0, 0.55, color, 'wall');
    b.fill(8, 3, 2, 'brick_2x4', color, 'wall', 0.55);
    for (const x of [-3.25, 3.25]) {
        b.fillAt(x, 0.2, 2, 3, 5, 'brick_2x2', color, 'wall', 1.5);
        b.add('fireplace_pilaster_1x8', x, 0.8, 1.55, mantle, 'wall');
        b.add('fireplace_scroll_2x4', x, 4.0, 1.62, mantle, 'wall');
    }
    b.add('fireplace_inner_4x4', 0, 2.75, 1.62, dark, 'wall');
    b.add('screen_panel_2x4', 0, 2.75, 1.92, COLORS.black, 'wall');
    b.add('arch_1x4', 0, 2.75, 1.25, dark, 'wall');
    b.add('fireplace_mantel_10x2', 0, 6.4, 0.5, mantle, 'wall');
    b.add('mirror_panel_4x4', 0, 8.25, 0.35, '#62594f', 'wall');
    b.add('ornate_crown_8x1', 0, 10.0, 0.15, mantle, 'wall');
    for (const x of [-2, 2])
        b.add('round_1x1', x, 6.7, 1.25, metal, 'wall');
    return result(b, 'fireplace', String(options.name || 'Fireplace'), 10, 4, 11);
}
function window(options = {}) {
    const frame = String(options.frame || COLORS.white);
    const glass = String(options.glass || COLORS.glassBlue);
    const b = new Builder(frame);
    b.fill(8, 0.33, 1, 'window_glass_2x4', glass, 'wall', 2);
    for (const x of [-3.5, 3.5])
        b.add('window_frame_1x5', x, 2, 0, frame, 'wall');
    b.add('window_mullion_1x5', 0, 2, 0, frame, 'wall');
    b.fill(8, 0.33, 1, 'window_bar_2x5', frame, 'wall', 1.67);
    b.fill(8, 0.33, 1, 'window_bar_2x5', frame, 'wall', 6.67);
    b.add('window_sill_9x1', 0, 1.33, 0, frame, 'wall');
    return result(b, 'window', String(options.name || 'Window'), 9, 1, 8);
}
function door(options = {}) {
    const panel = String(options.panel || COLORS.darkBrown);
    const frame = String(options.frame || COLORS.brown);
    const handle = String(options.handle || COLORS.gold);
    const b = new Builder(panel);
    b.add('door_panel_4x6', 0, 1, 0, panel, 'wall');
    b.add('door_frame_1x6', -2, 1, 0, frame, 'wall');
    b.add('door_frame_1x6', 2, 1, 0, frame, 'wall');
    b.add('door_header_4x1', 0, 7, 0, frame, 'wall');
    b.add('door_handle_1x1', 1.1, 2.7, 0.33, handle, 'wall');
    return result(b, 'door', String(options.name || 'Door'), 5, 1, 8);
}
function wallShelf(options = {}) {
    const color = String(options.color || COLORS.darkBrown);
    const accent = String(options.accent || COLORS.brown);
    const b = new Builder(color);
    b.add('shelf_panel_8x2', 0, 5, 0, color, 'wall');
    for (const x of [-3, 3])
        b.add('shelf_bracket_1x2', x, 3.5, 0, accent, 'wall');
    return result(b, 'wall-shelf', String(options.name || 'Wall shelf'), 8, 2, 6);
}
function curtain(options = {}) {
    const color = String(options.color || COLORS.cream);
    const b = new Builder(color);
    b.fill(2, 0.33, 1, 'curtain_panel_2x6', color, 'wall', 1);
    b.fill(3, 0.33, 1, 'curtain_rod_2x4', COLORS.gold, 'wall', 7);
    b.add('curtain_valance_4x1', 0, 6.35, 0.05, color, 'wall');
    return result(b, 'curtain', String(options.name || 'Curtain'), 3, 1, 8);
}
function rug(options = {}) {
    const color = String(options.color || COLORS.red);
    const accent = String(options.accent || COLORS.gold);
    const motif = String(options.motif || COLORS.cream);
    const b = new Builder(color);
    for (let x = -8; x < 8; x += 2)
        for (let z = -6; z < 6; z += 2) {
            const edge = Math.abs(x) >= 6 || Math.abs(z) >= 4;
            const centre = Math.abs(x) <= 2 && Math.abs(z) <= 2 && (Math.abs(x) === Math.abs(z) || (x === 0 && z === 0));
            b.add('tile_2x2', x, 0, z, edge ? accent : centre ? motif : color, 'floor');
        }
    return result(b, 'rug', String(options.name || 'Rug'), 18, 14, 0.33);
}
function lamp(options = {}) {
    const base = String(options.base || COLORS.gold);
    const shade = String(options.shade || COLORS.cream);
    const b = new Builder(base);
    b.add('round_2x2', 0, 0, 0, base, 'surface');
    b.add('brick_1x1', 0, 1, 0, COLORS.gold, 'surface');
    b.add('brick_1x1', 0, 2, 0, COLORS.gold, 'surface');
    b.add('lamp_shade', 0, 3, 0, shade, 'surface');
    return result(b, 'lamp', String(options.name || 'Lamp'), 3, 3, 6);
}
function floorLamp(options = {}) {
    const base = String(options.base || COLORS.brown);
    const shade = String(options.shade || COLORS.cream);
    const b = new Builder(base);
    b.add('round_2x2', 0, 0, 0, base, 'floor');
    for (const y of [1, 2, 3])
        b.add('brick_1x1', 0, y, 0, COLORS.gold, 'free');
    b.add('lamp_shade', 0, 4, 0, shade, 'surface');
    return result(b, 'floor-lamp', String(options.name || 'Floor lamp'), 3, 3, 7);
}
function ottoman(options = {}) {
    const color = String(options.color || COLORS.tan);
    const top = String(options.top || COLORS.darkTan);
    const b = new Builder(color);
    b.fill(3, 3, 2, 'rounded_brick_1x2', color, 'floor');
    b.fill(3, 3, 1, 'tile_2x2', top, 'surface', 2);
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
        b.add('round_1x1', x, 0, z, COLORS.brown, 'floor');
    return result(b, 'ottoman', String(options.name || 'Ottoman'), 3, 3, 4);
}
function mediaConsole(options = {}) {
    const color = String(options.color || COLORS.darkBrown);
    const accent = String(options.accent || COLORS.brown);
    const b = new Builder(color);
    b.fill(10, 2, 2, 'rounded_brick_2x2', color, 'floor');
    b.fill(10, 2, 1, 'tile_2x4', accent, 'surface', 2);
    for (const x of [-3, 0, 3])
        b.add('tile_1x2', x, 2.33, -1.05, COLORS.gold, 'surface');
    return result(b, 'media-console', String(options.name || 'Media console'), 10, 2, 4);
}
function plant(options = {}) {
    const pot = String(options.pot || COLORS.olive);
    const leaf = String(options.leaf || COLORS.green);
    const b = new Builder(pot);
    b.fill(2, 2, 2, 'round_2x2', pot, 'floor');
    for (const [x, z] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]])
        b.add('plant_leaf', x, 2, z, leaf, 'free');
    return result(b, 'plant', String(options.name || 'Plant'), 4, 4, 5);
}
function television(options = {}) {
    const frame = String(options.frame || COLORS.charcoal);
    const screen = String(options.screen || COLORS.black);
    const b = new Builder(frame);
    b.fill(10, 0.33, 1, 'screen_panel_2x4', screen, 'wall', 3);
    for (const x of [-4.5, 4.5])
        b.add('screen_frame_1x4', x, 3, 0, frame, 'wall');
    b.fill(10, 0.33, 1, 'screen_bar_2x4', frame, 'wall', 2.67);
    b.fill(10, 0.33, 1, 'screen_bar_2x4', frame, 'wall', 7);
    b.add('brick_2x2', 0, 0, 0, frame, 'wall');
    return result(b, 'television', String(options.name || 'Television'), 10, 1, 7);
}
function christmasTree(options = {}) {
    const green = String(options.green || COLORS.darkGreen);
    const red = String(options.red || COLORS.red);
    const gold = String(options.gold || COLORS.gold);
    const b = new Builder(green);
    b.fill(4, 4, 1, 'round_4x4', COLORS.brown, 'floor');
    b.fill(4, 4, 1, 'round_4x4', green, 'floor', 1);
    b.fill(3, 3, 1, 'round_2x2', green, 'free', 2);
    b.fill(2, 2, 1, 'round_2x2', green, 'free', 3);
    b.add('round_2x2', 0, 4, 0, green, 'free');
    for (const [x, y, z, color] of [[-2, 2, 0, red], [2, 2, 0, gold], [0, 3, -2, red], [0, 3, 2, gold], [-1, 4, 0, red], [1, 4, 0, gold]])
        b.add('round_1x1', x, y, z, color, 'surface');
    return result(b, 'christmas-tree', String(options.name || 'Christmas tree'), 7, 7, 6);
}
function wreath(options = {}) {
    const green = String(options.green || COLORS.darkGreen);
    const red = String(options.red || COLORS.red);
    const b = new Builder(green);
    for (const [x, y] of [[-1, 1], [0, 2], [1, 1], [1, 0], [0, -1], [-1, 0]])
        b.add('round_1x1', x, 2, y, green, 'wall');
    b.add('round_1x1', 0, 2, 0, red, 'wall');
    return result(b, 'wreath', String(options.name || 'Wreath'), 4, 1, 4);
}
function lights(options = {}) {
    const wire = String(options.wire || COLORS.gold);
    const bulb = String(options.bulb || COLORS.cream);
    const b = new Builder(wire);
    for (let x = -5; x <= 5; x += 2) {
        b.add('plate_1x2', x, 8, 0, wire, 'wall');
        b.add('round_1x1', x, 7, 0, bulb, 'wall');
    }
    return result(b, 'lights', String(options.name || 'String lights'), 12, 1, 9);
}
function gifts(options = {}) {
    const red = String(options.red || COLORS.red);
    const gold = String(options.gold || COLORS.gold);
    const b = new Builder(red);
    b.fill(2, 2, 2, 'brick_2x2', red, 'floor');
    b.add('plate_2x2', 0, 2, 0, gold, 'free');
    b.fill(3, 2, 1, 'brick_1x2', gold, 'floor', 0);
    return result(b, 'gifts', String(options.name || 'Gifts'), 3, 3, 3);
}
function stocking(options = {}) {
    const red = String(options.red || COLORS.red);
    const white = String(options.white || COLORS.white);
    const b = new Builder(red);
    b.fill(2, 1, 3, 'brick_1x2', red, 'wall', 1);
    b.add('plate_2x2', 0, 4, 0, white, 'wall');
    return result(b, 'stocking', String(options.name || 'Stocking'), 2, 1, 5);
}
function cushion(options = {}) {
    const color = String(options.color || COLORS.red);
    const b = new Builder(color);
    b.fill(2, 2, 1, 'round_2x2', color, 'surface');
    return result(b, 'cushion', String(options.name || 'Cushion'), 2, 2, 1);
}
function book(options = {}) {
    const color = String(options.color || COLORS.brown);
    const accent = String(options.accent || COLORS.gold);
    const b = new Builder(color);
    b.fill(2, 3, 1, 'brick_2x2', color, 'surface');
    b.add('tile_1x2', 0, 1, 0, accent, 'surface');
    return result(b, 'book', String(options.name || 'Book'), 2, 3, 2);
}
function vase(options = {}) {
    const color = String(options.color || COLORS.white);
    const flower = String(options.flower || COLORS.red);
    const b = new Builder(color);
    b.add('round_2x2', 0, 0, 0, color, 'surface');
    b.add('round_2x2', 0, 1, 0, color, 'surface');
    b.add('plant_leaf', 0, 2, 0, flower, 'free');
    return result(b, 'vase', String(options.name || 'Vase'), 2, 2, 4);
}
function photoFrame(options = {}) {
    const frame = String(options.frame || COLORS.brown);
    const picture = String(options.picture || COLORS.cream);
    const b = new Builder(frame);
    b.add('photo_panel_4x3', 0, 1, 0, picture, 'wall');
    for (const x of [-2.25, 2.25])
        b.fillAt(x, 0, 1, 1, 3, 'brick_1x1', frame, 'wall', 1);
    b.add('tile_1x4', 0, 4, 0, frame, 'wall', 90);
    return result(b, 'photo-frame', String(options.name || 'Photo frame'), 5, 1, 5);
}
function clock(options = {}) {
    const frame = String(options.frame || COLORS.darkBrown);
    const face = String(options.face || COLORS.white);
    const b = new Builder(frame);
    b.add('wall_clock_face_4x4', 0, 3, 0, frame, 'wall');
    b.add('round_2x2', 0, 3.1, 0.2, face, 'wall');
    b.add('tile_1x2', 0, 4, 0, COLORS.black, 'wall');
    return result(b, 'clock', String(options.name || 'Clock'), 4, 1, 5);
}
function chandelier(options = {}) {
    const metal = String(options.metal || COLORS.gold);
    const glass = String(options.glass || COLORS.cream);
    const b = new Builder(metal);
    b.add('chandelier_canopy_2x2', 0, 15.5, 0, metal, 'ceiling');
    b.add('chandelier_chain_1x1', 0, 11.5, 0, metal, 'ceiling');
    b.add('chandelier_chain_1x1', 0, 13.5, 0, metal, 'ceiling');
    b.add('round_2x2', 0, 10.5, 0, metal, 'ceiling');
    b.add('lamp_shade', 0, 8.5, 0, glass, 'ceiling');
    for (const [x, z] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
        b.add('chandelier_arm_1x3', x, 10.7, z, metal, 'ceiling', x === 0 ? 90 : 0);
        b.add('round_1x1', x, 11.1, z, glass, 'ceiling');
        b.add('crystal_drop_1x1', x, 9.6, z, glass, 'ceiling');
    }
    b.add('round_1x1', 0, 11.1, 0, glass, 'ceiling');
    return result(b, 'chandelier', String(options.name || 'Chandelier'), 6, 6, 7);
}
function tablecloth(options = {}) {
    const color = String(options.color || COLORS.cream);
    const accent = String(options.accent || COLORS.gold);
    const b = new Builder(color);
    b.add('tablecloth_8x4', 0, 0, 0, color, 'surface');
    b.add('table_runner_6x2', 0, 0.2, 0, accent, 'surface');
    for (const [x, z] of [[-3, -1], [3, -1], [-3, 1], [3, 1]])
        b.add('round_1x1', x, 0.2, z, accent, 'surface');
    return result(b, 'tablecloth', String(options.name || 'Tablecloth'), 8, 4, 1);
}
function topHat(options = {}) {
    const black = String(options.color || COLORS.black);
    const band = String(options.band || COLORS.darkBrown);
    const b = new Builder(black);
    b.add('top_hat_brim_4x4', 0, 0, 0, black, 'surface');
    b.add('top_hat_crown_2x2', 0, 0.33, 0, black, 'surface');
    b.add('tile_1x2', 0, 1.25, 0, band, 'surface');
    return result(b, 'top-hat', String(options.name || 'Top hat'), 4, 4, 3);
}
function wallMirror(options = {}) {
    const frame = String(options.frame || COLORS.darkBrown);
    const glass = String(options.glass || COLORS.glassBlue);
    const b = new Builder(frame);
    b.add('mirror_panel_4x6', 0, 2, 0, glass, 'wall');
    b.add('tile_1x4', 0, 8, 0, frame, 'wall', 90);
    b.add('brick_1x1', -2.5, 2, 0, frame, 'wall');
    b.add('brick_1x1', 2.5, 2, 0, frame, 'wall');
    b.add('tile_1x4', 0, 0, 0, frame, 'wall', 90);
    return result(b, 'wall-mirror', String(options.name || 'Wall mirror'), 6, 1, 9);
}
function throwBlanket(options = {}) {
    const color = String(options.color || COLORS.black);
    const accent = String(options.accent || COLORS.gold);
    const b = new Builder(color);
    b.add('throw_blanket_4x3', 0, 0, 0, color, 'surface');
    b.add('tile_1x4', 0, 0.33, 0, accent, 'surface');
    return result(b, 'throw', String(options.name || 'Throw blanket'), 4, 3, 1);
}
function tableware(options = {}) {
    const porcelain = String(options.porcelain || COLORS.white);
    const accent = String(options.accent || COLORS.blue);
    const b = new Builder(porcelain);
    // Keep a tea service delicate enough to sit on a coffee table. The earlier
    // version used a lamp shade as a teapot and visually swallowed the table.
    b.add('plate_2x2', 0, 0, 0, porcelain, 'surface');
    b.add('round_1x1', -1.25, 0.33, 0, porcelain, 'surface');
    b.add('round_1x1', 1.25, 0.33, 0, porcelain, 'surface');
    b.add('cone_1x1', 0, 0.33, 0, porcelain, 'surface');
    b.add('tile_1x1', -1.25, 0.9, 0, accent, 'surface');
    b.add('tile_1x1', 1.25, 0.9, 0, accent, 'surface');
    b.add('round_1x1', 0, 1.0, 0, accent, 'surface');
    return result(b, 'tableware', String(options.name || 'Tea set'), 4, 3, 3);
}
function urn(options = {}) {
    const porcelain = String(options.color || COLORS.white);
    const accent = String(options.accent || COLORS.blue);
    const b = new Builder(porcelain);
    b.add('round_2x2', 0, 0, 0, porcelain, 'surface');
    b.add('lamp_shade', 0, 1, 0, porcelain, 'surface');
    b.add('round_1x1', 0, 2.7, 0, accent, 'surface');
    b.add('cone_1x1', 0, 3.3, 0, porcelain, 'surface');
    return result(b, 'urn', String(options.name || 'Porcelain urn'), 3, 3, 5);
}
function plate(options = {}) {
    const porcelain = String(options.color || COLORS.white);
    const accent = String(options.accent || COLORS.gold);
    const b = new Builder(porcelain);
    b.add('plate_4x4', 0, 0, 0, porcelain, 'surface');
    b.add('tile_2x2', 0, 0.33, 0, accent, 'surface');
    b.add('round_1x1', 0, 0.66, 0, porcelain, 'surface');
    return result(b, 'plate', String(options.name || 'Display plate'), 4, 4, 2);
}
function figurine(options = {}) {
    const body = String(options.color || COLORS.gold);
    const head = String(options.head || COLORS.white);
    const b = new Builder(body);
    b.add('round_1x1', 0, 0, 0, body, 'surface');
    b.add('cone_1x1', 0, 1, 0, body, 'surface');
    b.add('round_1x1', 0, 2, 0, head, 'surface');
    b.add('leaf_1x2', 0.6, 1.4, 0, body, 'surface', 90);
    return result(b, 'figurine', String(options.name || 'Display figurine'), 3, 2, 4);
}
function teaCup(options = {}) {
    const porcelain = String(options.color || COLORS.white);
    const accent = String(options.accent || COLORS.blue);
    const b = new Builder(porcelain);
    b.add('round_1x1', 0, 0, 0, porcelain, 'surface');
    b.add('tile_1x1', 0, 0.66, 0, accent, 'surface');
    b.add('round_1x1', 0, 1, 0, porcelain, 'surface');
    b.add('table_scroll_2x2', 0.7, 0.45, 0, porcelain, 'surface');
    return result(b, 'tea-cup', String(options.name || 'Tea cup'), 2, 2, 3);
}
export const ELEMENT_TEMPLATES = {
    sofa,
    'sectional-sofa': sectionalSofa,
    'chaise-lounge': chaiseLounge,
    armchair,
    recliner,
    'coffee-table': coffeeTable,
    'side-table': sideTable,
    'round-pouf': roundPouf,
    'nesting-tables': nestingTables,
    'bar-cart': barCart,
    'console-table': consoleTable,
    bookcase,
    'display-cabinet': displayCabinet,
    sideboard,
    'fireplace-bench': fireplaceBench,
    'window-seat': windowSeat,
    'piano-stool': pianoStool,
    'built-in-media-wall': builtInMediaWall,
    fireplace,
    window,
    door,
    'wall-shelf': wallShelf,
    curtain,
    rug,
    lamp,
    'floor-lamp': floorLamp,
    ottoman,
    'media-console': mediaConsole,
    plant,
    television,
    'christmas-tree': christmasTree,
    wreath,
    lights,
    gifts,
    stocking,
    cushion,
    book,
    vase,
    'photo-frame': photoFrame,
    clock,
    chandelier,
    tablecloth,
    'top-hat': topHat,
    'wall-mirror': wallMirror,
    throw: throwBlanket,
    tableware,
    urn,
    plate,
    figurine,
    'tea-cup': teaCup,
    'wall-art': photoFrame,
    piano,
    cabinet: sideboard,
    custom: sideboard,
};
export function listElementTemplates() {
    return Object.keys(ELEMENT_TEMPLATES).map((id) => {
        const preview = ELEMENT_TEMPLATES[id]({});
        return { id, name: preview.name, footprint: preview.footprint, brickCount: preview.bricks.length };
    });
}
export function buildElement(kind, options = {}) {
    const template = ELEMENT_TEMPLATES[kind];
    if (!template)
        throw new Error(`Unknown furniture template ${kind}`);
    return template(options);
}
