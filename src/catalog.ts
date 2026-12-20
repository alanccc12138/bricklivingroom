import type { BrickColor, PartDefinition } from './types.js'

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
  brick_1x4: { id: 'brick_1x4', name: 'Brick 1 x 4', size: [1, 1, 4], category: 'brick', studded: true },
  brick_2x2: { id: 'brick_2x2', name: 'Brick 2 x 2', size: [2, 1, 2], category: 'brick', studded: true },
  brick_2x4: { id: 'brick_2x4', name: 'Brick 2 x 4', size: [2, 1, 4], category: 'brick', studded: true },
  brick_2x6: { id: 'brick_2x6', name: 'Brick 2 x 6', size: [2, 1, 6], category: 'brick', studded: true },
  plate_1x2: { id: 'plate_1x2', name: 'Plate 1 x 2', size: [1, 0.33, 2], category: 'plate', studded: true },
  plate_2x2: { id: 'plate_2x2', name: 'Plate 2 x 2', size: [2, 0.33, 2], category: 'plate', studded: true },
  plate_2x4: { id: 'plate_2x4', name: 'Plate 2 x 4', size: [2, 0.33, 4], category: 'plate', studded: true },
  plate_2x6: { id: 'plate_2x6', name: 'Plate 2 x 6', size: [2, 0.33, 6], category: 'plate', studded: true },
  tile_1x2: { id: 'tile_1x2', name: 'Tile 1 x 2', size: [1, 0.33, 2], category: 'tile' },
  tile_2x2: { id: 'tile_2x2', name: 'Tile 2 x 2', size: [2, 0.33, 2], category: 'tile' },
  tile_2x4: { id: 'tile_2x4', name: 'Tile 2 x 4', size: [2, 0.33, 4], category: 'tile' },
  panel_1x4: { id: 'panel_1x4', name: 'Panel 1 x 4', size: [1, 3, 4], category: 'panel' },
  panel_2x4: { id: 'panel_2x4', name: 'Panel 2 x 4', size: [2, 3, 4], category: 'panel' },
  round_2x2: { id: 'round_2x2', name: 'Round 2 x 2', size: [2, 1, 2], category: 'round', studded: true },
  round_4x4: { id: 'round_4x4', name: 'Round 4 x 4', size: [4, 1, 4], category: 'round', studded: true },
  wedge_2x4: { id: 'wedge_2x4', name: 'Wedge 2 x 4', size: [2, 1, 4], category: 'decor' },
  plant_leaf: { id: 'plant_leaf', name: 'Plant leaf', size: [2, 1, 2], category: 'decor' },
  lamp_shade: { id: 'lamp_shade', name: 'Lamp shade', size: [3, 2, 3], category: 'round' },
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
