import type { BrickColor, PartDefinition } from './types.js'

/**
 * Original, procedural part library for bricklivingroom.
 *
 * The repository stores dimensions and shape recipes as source code. It does
 * not ship third-party meshes, logos, or downloaded geometry files.
 */
export const PART_LIBRARY = {
  id: 'bricklivingroom-original',
  version: '0.2.0',
  license: 'MIT',
  geometry: 'procedural',
} as const

export const COLORS: Record<string, BrickColor> = {
  tan: '#c89462',
  darkTan: '#85543b',
  reddishBrown: '#6b3425',
  brown: '#513123',
  darkBrown: '#2d1b15',
  cream: '#eadfce',
  white: '#f5f2ea',
  black: '#1e1c1b',
  darkGreen: '#214d3a',
  green: '#4c8150',
  olive: '#8d8654',
  red: '#a9433b',
  blue: '#4e7294',
  glassBlue: '#94c8d3',
  gold: '#d1a34e',
  grey: '#858585',
  lightGrey: '#c8c5bd',
  charcoal: '#35383b',
}

export const PARTS: Record<string, PartDefinition> = {
  brick_1x1: { id: 'brick_1x1', name: 'Brick 1 x 1', size: [1, 1, 1], category: 'brick', studded: true },
  brick_1x2: { id: 'brick_1x2', name: 'Brick 1 x 2', size: [1, 1, 2], category: 'brick', studded: true },
  brick_1x3: { id: 'brick_1x3', name: 'Brick 1 x 3', size: [1, 1, 3], category: 'brick', studded: true },
  brick_1x4: { id: 'brick_1x4', name: 'Brick 1 x 4', size: [1, 1, 4], category: 'brick', studded: true },
  brick_1x6: { id: 'brick_1x6', name: 'Brick 1 x 6', size: [1, 1, 6], category: 'brick', studded: true },
  brick_2x2: { id: 'brick_2x2', name: 'Brick 2 x 2', size: [2, 1, 2], category: 'brick', studded: true },
  brick_2x3: { id: 'brick_2x3', name: 'Brick 2 x 3', size: [2, 1, 3], category: 'brick', studded: true },
  brick_2x4: { id: 'brick_2x4', name: 'Brick 2 x 4', size: [2, 1, 4], category: 'brick', studded: true },
  brick_2x6: { id: 'brick_2x6', name: 'Brick 2 x 6', size: [2, 1, 6], category: 'brick', studded: true },
  brick_2x8: { id: 'brick_2x8', name: 'Brick 2 x 8', size: [2, 1, 8], category: 'brick', studded: true },
  plate_1x1: { id: 'plate_1x1', name: 'Plate 1 x 1', size: [1, 0.33, 1], category: 'plate', studded: true },
  plate_1x2: { id: 'plate_1x2', name: 'Plate 1 x 2', size: [1, 0.33, 2], category: 'plate', studded: true },
  plate_1x4: { id: 'plate_1x4', name: 'Plate 1 x 4', size: [1, 0.33, 4], category: 'plate', studded: true },
  plate_2x2: { id: 'plate_2x2', name: 'Plate 2 x 2', size: [2, 0.33, 2], category: 'plate', studded: true },
  plate_2x3: { id: 'plate_2x3', name: 'Plate 2 x 3', size: [2, 0.33, 3], category: 'plate', studded: true },
  plate_2x4: { id: 'plate_2x4', name: 'Plate 2 x 4', size: [2, 0.33, 4], category: 'plate', studded: true },
  plate_2x6: { id: 'plate_2x6', name: 'Plate 2 x 6', size: [2, 0.33, 6], category: 'plate', studded: true },
  plate_4x4: { id: 'plate_4x4', name: 'Plate 4 x 4', size: [4, 0.33, 4], category: 'plate', studded: true },
  tile_1x1: { id: 'tile_1x1', name: 'Tile 1 x 1', size: [1, 0.33, 1], category: 'tile' },
  tile_1x2: { id: 'tile_1x2', name: 'Tile 1 x 2', size: [1, 0.33, 2], category: 'tile' },
  tile_1x4: { id: 'tile_1x4', name: 'Tile 1 x 4', size: [1, 0.33, 4], category: 'tile' },
  tile_2x2: { id: 'tile_2x2', name: 'Tile 2 x 2', size: [2, 0.33, 2], category: 'tile' },
  tile_2x4: { id: 'tile_2x4', name: 'Tile 2 x 4', size: [2, 0.33, 4], category: 'tile' },
  tile_2x6: { id: 'tile_2x6', name: 'Tile 2 x 6', size: [2, 0.33, 6], category: 'tile' },
  tile_4x4: { id: 'tile_4x4', name: 'Tile 4 x 4', size: [4, 0.33, 4], category: 'tile' },
  panel_1x2: { id: 'panel_1x2', name: 'Panel 1 x 2', size: [1, 2, 2], category: 'panel' },
  panel_1x4: { id: 'panel_1x4', name: 'Panel 1 x 4', size: [1, 3, 4], category: 'panel' },
  panel_2x2: { id: 'panel_2x2', name: 'Panel 2 x 2', size: [2, 3, 2], category: 'panel' },
  panel_2x4: { id: 'panel_2x4', name: 'Panel 2 x 4', size: [2, 3, 4], category: 'panel' },
  screen_panel_2x4: { id: 'screen_panel_2x4', name: 'Screen panel 2 x 4', size: [2, 4, 0.33], category: 'panel' },
  screen_frame_1x4: { id: 'screen_frame_1x4', name: 'Screen frame 1 x 4', size: [1, 4, 0.33], category: 'panel' },
  screen_bar_2x4: { id: 'screen_bar_2x4', name: 'Screen bar 2 x 4', size: [2, 0.33, 0.33], category: 'panel' },
  window_glass_2x4: { id: 'window_glass_2x4', name: 'Window glass 2 x 4', size: [2, 5, 0.33], category: 'panel' },
  window_frame_1x5: { id: 'window_frame_1x5', name: 'Window frame 1 x 5', size: [1, 5, 0.33], category: 'panel' },
  window_bar_2x5: { id: 'window_bar_2x5', name: 'Window bar 2 x 5', size: [2, 0.33, 0.33], category: 'panel' },
  curtain_panel_2x6: { id: 'curtain_panel_2x6', name: 'Curtain panel 2 x 6', size: [2, 6, 0.33], category: 'panel' },
  curtain_rod_2x4: { id: 'curtain_rod_2x4', name: 'Curtain rod 2 x 4', size: [3, 0.33, 0.33], category: 'panel' },
  rounded_brick_1x2: { id: 'rounded_brick_1x2', name: 'Rounded brick 1 x 2', size: [1, 1, 2], category: 'brick', shape: 'box', studded: true },
  rounded_brick_2x2: { id: 'rounded_brick_2x2', name: 'Rounded brick 2 x 2', size: [2, 1, 2], category: 'brick', shape: 'box', studded: true },
  sofa_arm_1x4: { id: 'sofa_arm_1x4', name: 'Sofa arm 1 x 4', size: [1, 3, 4], category: 'panel', shape: 'box' },
  armrest_1x3: { id: 'armrest_1x3', name: 'Armrest 1 x 3', size: [1, 2, 3], category: 'panel', shape: 'box' },
  sofa_cushion_2x2: { id: 'sofa_cushion_2x2', name: 'Sofa cushion 2 x 2', size: [2, 1, 2], category: 'decor', shape: 'box' },
  sofa_back_2x2: { id: 'sofa_back_2x2', name: 'Sofa back cushion 2 x 2', size: [2, 2, 1], category: 'decor', shape: 'box' },
  table_leg_1x1: { id: 'table_leg_1x1', name: 'Furniture table leg 1 x 1', size: [1, 1, 1], category: 'round', shape: 'cylinder' },
  table_pedestal_2x2: { id: 'table_pedestal_2x2', name: 'Table pedestal 2 x 2', size: [2, 2, 2], category: 'round', shape: 'cylinder' },
  oval_table_top_8x4: { id: 'oval_table_top_8x4', name: 'Oval table top 8 x 4', size: [8, 0.5, 4], category: 'panel', shape: 'oval' },
  window_mullion_1x5: { id: 'window_mullion_1x5', name: 'Window mullion 1 x 5', size: [0.5, 5, 0.33], category: 'panel', shape: 'box' },
  window_sill_9x1: { id: 'window_sill_9x1', name: 'Window sill 9 x 1', size: [9, 0.33, 0.66], category: 'panel', shape: 'box' },
  door_panel_4x6: { id: 'door_panel_4x6', name: 'Door panel 4 x 6', size: [3.5, 6, 0.33], category: 'panel', shape: 'box' },
  door_frame_1x6: { id: 'door_frame_1x6', name: 'Door frame 1 x 6', size: [0.5, 6, 0.33], category: 'panel', shape: 'box' },
  door_header_4x1: { id: 'door_header_4x1', name: 'Door header 4 x 1', size: [4.5, 0.5, 0.33], category: 'panel', shape: 'box' },
  door_handle_1x1: { id: 'door_handle_1x1', name: 'Door handle 1 x 1', size: [0.33, 0.66, 0.33], category: 'round', shape: 'cylinder' },
  shelf_panel_8x2: { id: 'shelf_panel_8x2', name: 'Wall shelf panel 8 x 2', size: [8, 0.33, 2], category: 'panel', shape: 'box' },
  shelf_bracket_1x2: { id: 'shelf_bracket_1x2', name: 'Wall shelf bracket 1 x 2', size: [1, 2, 2], category: 'panel', shape: 'box' },
  round_1x1: { id: 'round_1x1', name: 'Round 1 x 1', size: [1, 1, 1], category: 'round', shape: 'cylinder', studded: true },
  round_2x2: { id: 'round_2x2', name: 'Round 2 x 2', size: [2, 1, 2], category: 'round', shape: 'cylinder', studded: true },
  round_3x3: { id: 'round_3x3', name: 'Round 3 x 3', size: [3, 1, 3], category: 'round', shape: 'cylinder', studded: true },
  round_4x4: { id: 'round_4x4', name: 'Round 4 x 4', size: [4, 1, 4], category: 'round', shape: 'cylinder', studded: true },
  wedge_1x2: { id: 'wedge_1x2', name: 'Wedge 1 x 2', size: [1, 1, 2], category: 'decor', shape: 'wedge' },
  wedge_2x4: { id: 'wedge_2x4', name: 'Wedge 2 x 4', size: [2, 1, 4], category: 'decor', shape: 'wedge' },
  slope_2x2: { id: 'slope_2x2', name: 'Slope 2 x 2', size: [2, 1, 2], category: 'decor', shape: 'wedge' },
  arch_1x4: { id: 'arch_1x4', name: 'Arch 1 x 4', size: [1, 3, 4], category: 'decor', shape: 'arch' },
  cone_1x1: { id: 'cone_1x1', name: 'Cone 1 x 1', size: [1, 1, 1], category: 'decor', shape: 'cone' },
  leaf_1x2: { id: 'leaf_1x2', name: 'Leaf 1 x 2', size: [1, 0.5, 2], category: 'decor', shape: 'leaf' },
  plant_leaf: { id: 'plant_leaf', name: 'Plant leaf', size: [2, 1, 2], category: 'decor', shape: 'leaf' },
  lamp_shade: { id: 'lamp_shade', name: 'Lamp shade', size: [3, 2, 3], category: 'round', shape: 'shade' },
}

export function getPart(partId: string): PartDefinition {
  const part = PARTS[partId]
  if (!part) throw new Error(`Unknown part ${partId}`)
  return part
}

export function listParts(query = ''): PartDefinition[] {
  const needle = query.trim().toLowerCase()
  return Object.values(PARTS).filter((part) => !needle || `${part.id} ${part.name} ${part.category}`.toLowerCase().includes(needle))
}
