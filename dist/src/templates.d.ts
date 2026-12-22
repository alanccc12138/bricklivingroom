import type { ElementKind, ElementTemplateResult } from './types.js';
export declare const ELEMENT_TEMPLATES: Record<ElementKind, (options?: Record<string, unknown>) => ElementTemplateResult>;
export declare function listElementTemplates(): {
    id: string;
    name: string;
    footprint: {
        width: number;
        depth: number;
        height: number;
    };
    brickCount: number;
}[];
export declare function buildElement(kind: ElementKind, options?: Record<string, unknown>): ElementTemplateResult;
