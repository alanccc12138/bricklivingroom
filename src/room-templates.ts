import type { ElementKind, RoomDefinition } from './types.js'

export interface RoomTemplateItem {
  kind: ElementKind
  x: number
  z: number
  rotation?: 0 | 90 | 180 | 270
  color?: string
  name?: string
  style?: Record<string, string | number | boolean>
  set?: string
}

export interface RoomTemplateDefinition {
  id: string
  name: string
  description: string
  style: string
  room: RoomDefinition
  items: RoomTemplateItem[]
  sets: Array<{ name: string; templateId?: string; itemIndexes: number[] }>
}

const standardRoom = (floorColor = '#a87955'): RoomDefinition => ({
  width: 32, depth: 24, height: 16, walls: ['back', 'left', 'right'], floorColor, wallColor: '#eadfce',
})

export const ROOM_TEMPLATES: Record<string, RoomTemplateDefinition> = {
  'eclectic-salon': {
    id: 'eclectic-salon', name: 'Eclectic salon with media wall', description: 'A layered salon for complex photo references with a chaise, pouf, nesting tables, bar cart, built-in media wall, piano corner and fireplace bench.', style: 'eclectic', room: { width: 44, depth: 32, height: 18, walls: ['back', 'left', 'right'], floorColor: '#b88762', wallColor: '#eadfce' },
    items: [
      { kind: 'rug', x: 0, z: 1, color: '#6f4d5d', name: 'Layered salon rug' },
      { kind: 'sectional-sofa', x: -6, z: -5, rotation: 0, color: '#c89462', name: 'Main L-shaped sectional', set: 'seating' },
      { kind: 'chaise-lounge', x: 10, z: 4, rotation: 270, color: '#536f87', name: 'Window chaise', set: 'seating' },
      { kind: 'round-pouf', x: 4.5, z: 7, color: '#8d8654', name: 'Round pouf', set: 'seating' },
      { kind: 'nesting-tables', x: 0, z: 3.5, color: '#513123', name: 'Nesting coffee tables', set: 'coffee zone' },
      { kind: 'bar-cart', x: -16, z: 8, name: 'Brass bar cart', set: 'styling' },
      { kind: 'built-in-media-wall', x: -3, z: -14.65, name: 'Built-in media wall', set: 'architecture' },
      { kind: 'piano', x: -15, z: -11, rotation: 180, color: '#2d1b15', name: 'Upright piano', set: 'music corner' },
      { kind: 'piano-stool', x: -15, z: -6.5, rotation: 180, color: '#2d1b15', name: 'Piano stool', set: 'music corner' },
      { kind: 'fireplace', x: 20, z: -8, rotation: 90, name: 'Side fireplace', set: 'architecture' },
      { kind: 'fireplace-bench', x: 10, z: -5.4, color: '#85543b', name: 'Fireplace bench', set: 'seating' },
      { kind: 'window', x: 11, z: -15.65, name: 'Tall salon window', set: 'architecture' },
      { kind: 'curtain', x: 7, z: -15.65, name: 'Left curtain', set: 'architecture' },
      { kind: 'curtain', x: 15, z: -15.65, name: 'Right curtain', set: 'architecture' },
      { kind: 'window-seat', x: 9, z: -12.7, color: '#c89462', name: 'Window seat', set: 'seating' },
      { kind: 'floor-lamp', x: 17, z: 8, color: '#d1a34e', name: 'Reading floor lamp' },
      { kind: 'plant', x: 18, z: 13, name: 'Corner plant' },
      { kind: 'wall-mirror', x: -21.8, z: 12, rotation: 90, name: 'Entry mirror', set: 'architecture' },
      { kind: 'vase', x: 0, z: 2, name: 'Table vase', set: 'coffee zone' },
      { kind: 'book', x: -2, z: 2, name: 'Art book', set: 'coffee zone' },
    ],
    sets: [
      { name: 'Seating', itemIndexes: [1, 2, 3, 10] },
      { name: 'Coffee zone', itemIndexes: [4, 17, 18] },
      { name: 'Architecture', itemIndexes: [6, 9, 11, 12, 13, 16] },
      { name: 'Music corner', itemIndexes: [7, 8] },
      { name: 'Styling', itemIndexes: [5] },
    ],
  },
  'designer-lounge': {
    id: 'designer-lounge', name: 'Designer lounge with piano', description: 'A large, photo-friendly lounge with an L-shaped sectional, recliner, upright piano, console table and layered conversation zone.', style: 'designer', room: { width: 40, depth: 30, height: 18, walls: ['back', 'left', 'right'], floorColor: '#b88762', wallColor: '#eadfce' },
    items: [
      { kind: 'rug', x: -1, z: 1, color: '#6f4d5d', name: 'Layered lounge rug' },
      { kind: 'sectional-sofa', x: -6, z: -6, rotation: 0, color: '#c89462', name: 'L-shaped sectional', set: 'seating' },
      { kind: 'recliner', x: 11, z: 5, rotation: 270, color: '#536f87', name: 'Leather recliner', set: 'seating' },
      { kind: 'coffee-table', x: -1, z: 3, color: '#6b3425', name: 'Conversation table', set: 'coffee zone' },
      { kind: 'piano', x: 11, z: -11, rotation: 180, color: '#2d1b15', name: 'Upright piano', set: 'Music corner' },
      { kind: 'console-table', x: -14, z: 9, color: '#513123', name: 'Console table', set: 'architecture' },
      { kind: 'display-cabinet', x: -14, z: -8, rotation: 90, name: 'Display cabinet', set: 'architecture' },
      { kind: 'window', x: -5, z: -14, rotation: 0, name: 'Wide window', set: 'architecture' },
      { kind: 'curtain', x: -10, z: -14, rotation: 0, name: 'Left curtain', set: 'architecture' },
      { kind: 'curtain', x: 0, z: -14, rotation: 0, name: 'Right curtain', set: 'architecture' },
      { kind: 'floor-lamp', x: -16, z: 5, color: '#d1a34e', name: 'Reading floor lamp' },
      { kind: 'plant', x: 16, z: 11, name: 'Corner plant' },
      { kind: 'wall-mirror', x: 19.5, z: -2, rotation: 90, name: 'Console mirror', set: 'architecture' },
      { kind: 'vase', x: -14, z: 9, name: 'Console vase', set: 'Console styling' },
      { kind: 'book', x: -1, z: 3, name: 'Coffee table book', set: 'coffee zone' },
    ],
    sets: [
      { name: 'Seating', itemIndexes: [1, 2] },
      { name: 'Coffee zone', itemIndexes: [3, 14] },
      { name: 'Architecture', itemIndexes: [5, 6, 7, 8, 9, 12] },
      { name: 'Music corner', itemIndexes: [4] },
      { name: 'Console styling', itemIndexes: [13] },
    ],
  },
  'modern-family': {
    id: 'modern-family', name: 'Modern family living room', description: 'A balanced everyday room with a conversational seating group, media wall, plants and layered accessories.', style: 'modern', room: standardRoom('#b88762'),
    items: [
      { kind: 'rug', x: 0, z: 1, color: '#6f8c96', name: 'Large blue rug' },
      { kind: 'sofa', x: 0, z: -7, rotation: 0, color: '#d2b48c', name: 'Three-seat sofa', set: 'seating' },
      { kind: 'armchair', x: -9, z: 0, rotation: 90, color: '#7796a8', name: 'Left armchair', set: 'seating' },
      { kind: 'armchair', x: 9, z: 4, rotation: 270, color: '#7796a8', name: 'Right armchair', set: 'seating' },
      { kind: 'coffee-table', x: 0, z: -1, color: '#8b5a3c', name: 'Coffee table', set: 'coffee zone' },
      { kind: 'bookcase', x: -12, z: -10, rotation: 90, name: 'Bookcase' },
      { kind: 'television', x: 10, z: -9, rotation: 0, name: 'Television wall' },
      { kind: 'media-console', x: 10, z: -7, rotation: 0, name: 'Television console', set: 'architecture' },
      { kind: 'window', x: -4, z: -11, rotation: 0, name: 'Back window', set: 'architecture' },
      { kind: 'curtain', x: -9, z: -11, rotation: 0, name: 'Left curtain', set: 'architecture' },
      { kind: 'curtain', x: 1, z: -11, rotation: 0, name: 'Right curtain', set: 'architecture' },
      { kind: 'wall-art', x: 5, z: -11, rotation: 0, name: 'Wall art', set: 'architecture' },
      { kind: 'side-table', x: -14, z: 4, name: 'Side table', set: 'coffee zone' },
      { kind: 'lamp', x: -14, z: 4, name: 'Table lamp', set: 'coffee zone' },
      { kind: 'plant', x: 12, z: 8, name: 'Corner plant' },
      { kind: 'door', x: 15.8, z: 0, rotation: 90, name: 'Side entrance', set: 'architecture' },
      { kind: 'vase', x: 1, z: -1, name: 'Vase', set: 'coffee zone' },
      { kind: 'cushion', x: -2, z: -5, name: 'Cushion', set: 'seating' },
    ],
    sets: [
      { name: 'Conversation seating', itemIndexes: [1, 2, 3] },
      { name: 'Coffee zone', itemIndexes: [4, 12, 13, 16] },
      { name: 'Architecture', itemIndexes: [6, 7, 8, 9, 10, 11, 15] },
    ],
  },
  'victorian-reading-room': {
    id: 'victorian-reading-room', name: 'Victorian reading room', description: 'A warm, detailed room with fireplace, bookcase, window dressing, reading chair and framed wall details.', style: 'victorian', room: standardRoom('#81553e'),
    items: [
      { kind: 'rug', x: 0, z: 1, color: '#7d2632', name: 'Persian rug' },
      { kind: 'fireplace', x: 0, z: -11, name: 'Fireplace', set: 'architecture' },
      { kind: 'sofa', x: 0, z: -4, rotation: 0, color: '#8b5a3c', name: 'Library sofa', set: 'seating' },
      { kind: 'armchair', x: -9, z: 1, rotation: 90, color: '#7d2632', name: 'Reading chair', set: 'seating' },
      { kind: 'bookcase', x: 11, z: -10, rotation: 270, name: 'Tall bookcase', set: 'architecture' },
      { kind: 'window', x: -11, z: -8, rotation: 90, name: 'Tall window', set: 'architecture' },
      { kind: 'curtain', x: -14, z: -11, rotation: 90, name: 'Left curtain', set: 'architecture' },
      { kind: 'curtain', x: -8, z: -11, rotation: 90, name: 'Right curtain', set: 'architecture' },
      { kind: 'coffee-table', x: 0, z: 2, color: '#6d432d', name: 'Library table', set: 'coffee zone' },
      { kind: 'lamp', x: -5, z: 7, name: 'Reading lamp', set: 'coffee zone' },
      { kind: 'photo-frame', x: -6, z: -11, name: 'Portrait', set: 'wall details' },
      { kind: 'clock', x: 6, z: -11, name: 'Mantel clock', set: 'wall details' },
      { kind: 'plant', x: 12, z: 8, name: 'Fern' },
      { kind: 'door', x: 15.8, z: 3, rotation: 90, name: 'Side entrance', set: 'architecture' },
      { kind: 'book', x: 0, z: 2, name: 'Open book', set: 'coffee zone' },
      { kind: 'vase', x: -1, z: 2, name: 'Flowers', set: 'coffee zone' },
    ],
    sets: [
      { name: 'Architecture', itemIndexes: [2, 4, 5, 6, 7, 13] },
      { name: 'Seating', itemIndexes: [1, 3] },
      { name: 'Coffee zone', itemIndexes: [8, 9, 14, 15] },
      { name: 'Wall details', itemIndexes: [10, 11] },
    ],
  },
  'christmas-gathering': {
    id: 'christmas-gathering', name: 'Christmas gathering', description: 'A festive living room with a central tree, gifts, wreath, lights and a comfortable seating arrangement.', style: 'christmas', room: standardRoom('#9b6a4c'),
    items: [
      { kind: 'rug', x: 0, z: 1, color: '#8b2332', name: 'Festive rug' },
      { kind: 'sofa', x: 0, z: -7, rotation: 0, color: '#55735c', name: 'Green sofa', set: 'seating' },
      { kind: 'armchair', x: -9, z: 0, rotation: 90, color: '#8b2332', name: 'Red armchair', set: 'seating' },
      { kind: 'armchair', x: 9, z: 4, rotation: 270, color: '#8b2332', name: 'Red armchair', set: 'seating' },
      { kind: 'coffee-table', x: 0, z: -1, name: 'Coffee table', set: 'seating' },
      { kind: 'christmas-tree', x: -11, z: 8, name: 'Christmas tree', set: 'holiday' },
      { kind: 'gifts', x: -6, z: 8, name: 'Gift pile', set: 'holiday' },
      { kind: 'wreath', x: 0, z: -11, name: 'Wreath', set: 'holiday' },
      { kind: 'lights', x: 0, z: -11, name: 'String lights', set: 'holiday' },
      { kind: 'stocking', x: 5, z: -11, name: 'Stocking', set: 'holiday' },
      { kind: 'plant', x: 12, z: 8, name: 'Winter plant' },
      { kind: 'door', x: 15.8, z: 0, rotation: 90, name: 'Side entrance', set: 'architecture' },
      { kind: 'cushion', x: -2, z: -5, color: '#d6b65d', name: 'Gold cushion', set: 'seating' },
    ],
    sets: [
      { name: 'Seating group', itemIndexes: [1, 2, 3, 4] },
      { name: 'Holiday decorations', itemIndexes: [5, 6, 7, 8, 9] },
      { name: 'Architecture', itemIndexes: [12] },
    ],
  },
}

export function listRoomTemplates() {
  return Object.values(ROOM_TEMPLATES).map(({ id, name, description, style, room, items }) => ({ id, name, description, style, room, elementCount: items.length }))
}

export function getRoomTemplate(id: string) {
  return ROOM_TEMPLATES[id]
}
