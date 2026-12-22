import type { ElementKind, RoomDefinition } from './types.js';
export interface RoomTemplateItem {
    kind: ElementKind;
    x: number;
    z: number;
    rotation?: 0 | 90 | 180 | 270;
    color?: string;
    name?: string;
    style?: Record<string, string | number | boolean>;
    set?: string;
}
export interface RoomTemplateDefinition {
    id: string;
    name: string;
    description: string;
    style: string;
    room: RoomDefinition;
    items: RoomTemplateItem[];
    sets: Array<{
        name: string;
        templateId?: string;
        itemIndexes: number[];
    }>;
}
export declare const ROOM_TEMPLATES: Record<string, RoomTemplateDefinition>;
export declare function listRoomTemplates(): {
    id: string;
    name: string;
    description: string;
    style: string;
    room: RoomDefinition;
    elementCount: number;
}[];
export declare function getRoomTemplate(id: string): RoomTemplateDefinition;
