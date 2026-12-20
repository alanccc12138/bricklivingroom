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
  'modern-family': {
    id: 'modern-family', name: 'Modern family living room', description: 'A balanced everyday room with a conversational seating group, media wall, plants and layered accessories.', style: 'modern', room: standardRoom('#b88762'),
    items: [
      { kind: 'rug', x: 0, z: 1, color: '#6f8c96', name: 'Large blue rug' },
      { kind: 'sofa', x: 0, z: -7, rotation: 0, color: '#d2b48c', name: 'Three-seat sofa', set: 'seating' },
      { kind: 'armchair', x: -9, z: 0, rotation: 90, color: '#7796a8', name: 'Left armchair', set: 'seating' },
      { kind: 'armchair', x: 9, z: 0, rotation: 270, color: '#7796a8', name: 'Right armchair', set: 'seating' },
      { kind: 'coffee-table', x: 0, z: -1, color: '#8b5a3c', name: 'Coffee table', set: 'coffee zone' },
      { kind: 'bookcase', x: -12, z: -10, rotation: 90, name: 'Bookcase' },
      { kind: 'television', x: 10, z: -9, rotation: 0, name: 'Television wall' },
      { kind: 'media-console', x: 10, z: -7, rotation: 0, name: 'Television console', set: 'architecture' },
      { kind: 'window', x: -4, z: -11, rotation: 0, name: 'Back window', set: 'architecture' },
      { kind: 'curtain', x: -9, z: -11, rotation: 0, name: 'Left curtain', set: 'architecture' },
      { kind: 'curtain', x: 1, z: -11, rotation: 0, name: 'Right curtain', set: 'architecture' },
      { kind: 'wall-art', x: 5, z: -11, rotation: 0, name: 'Wall art', set: 'architecture' },
      { kind: 'side-table', x: -7, z: -5, name: 'Side table', set: 'coffee zone' },
      { kind: 'lamp', x: -7, z: -5, name: 'Table lamp', set: 'coffee zone' },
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
      { kind: 'sofa', x: 0, z: -5, rotation: 0, color: '#8b5a3c', name: 'Library sofa', set: 'seating' },
      { kind: 'armchair', x: -9, z: 1, rotation: 90, color: '#7d2632', name: 'Reading chair', set: 'seating' },
      { kind: 'bookcase', x: 11, z: -10, rotation: 270, name: 'Tall bookcase', set: 'architecture' },
      { kind: 'window', x: -11, z: -8, rotation: 90, name: 'Tall window', set: 'architecture' },
      { kind: 'curtain', x: -14, z: -8, rotation: 90, name: 'Left curtain', set: 'architecture' },
      { kind: 'curtain', x: -8, z: -8, rotation: 90, name: 'Right curtain', set: 'architecture' },
      { kind: 'coffee-table', x: 0, z: 0, color: '#6d432d', name: 'Library table', set: 'coffee zone' },
      { kind: 'lamp', x: -6, z: 0, name: 'Reading lamp', set: 'coffee zone' },
      { kind: 'photo-frame', x: -6, z: -11, name: 'Portrait', set: 'wall details' },
      { kind: 'clock', x: 6, z: -11, name: 'Mantel clock', set: 'wall details' },
      { kind: 'plant', x: 12, z: 8, name: 'Fern' },
      { kind: 'door', x: 15.8, z: 3, rotation: 90, name: 'Side entrance', set: 'architecture' },
      { kind: 'book', x: 0, z: 0, name: 'Open book', set: 'coffee zone' },
      { kind: 'vase', x: -1, z: 0, name: 'Flowers', set: 'coffee zone' },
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
      { kind: 'armchair', x: 9, z: 0, rotation: 270, color: '#8b2332', name: 'Red armchair', set: 'seating' },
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
  'photo-reference': {
    id: 'photo-reference', name: 'Photo reference living room', description: 'A sparse two-sofa room tuned to the attached photo reference with an oval coffee table, a wall shelf and a single book on the floor.', style: 'photo-reference',
    room: { width: 28, depth: 20, height: 14, walls: ['back', 'right'], floorColor: '#b9825b', wallColor: '#dfd0b8' },
    items: [
      { kind: 'sofa', x: -7, z: -3, rotation: 90, color: '#d0a875', style: { accent: '#ad7d4e' }, name: 'Cream sofa', set: 'seating' },
      { kind: 'sofa', x: 5, z: -7, rotation: 0, color: '#513123', style: { accent: '#2d1b15' }, name: 'Brown sofa', set: 'seating' },
      { kind: 'coffee-table', x: 0, z: 0, color: '#2d1b15', style: { top: '#513123' }, name: 'Oval coffee table', set: 'coffee zone' },
      { kind: 'wall-shelf', x: 6, z: -10.2, rotation: 0, color: '#2d1b15', style: { accent: '#513123' }, name: 'Wall shelf', set: 'architecture' },
      { kind: 'book', x: -5, z: 3, color: '#2d1b15', style: { accent: '#d1a34e' }, name: 'Book on floor', set: 'decoration' },
    ],
    sets: [
      { name: 'Seating', itemIndexes: [0, 1] },
      { name: 'Coffee zone', itemIndexes: [2] },
      { name: 'Architecture', itemIndexes: [3] },
    ],
  },
}

export function listRoomTemplates() {
  return Object.values(ROOM_TEMPLATES).map(({ id, name, description, style, room, items }) => ({ id, name, description, style, room, elementCount: items.length }))
}

export function getRoomTemplate(id: string) {
  return ROOM_TEMPLATES[id]
}
