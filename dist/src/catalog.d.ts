import type { BrickColor, PartDefinition } from './types.js';
/**
 * Original, procedural part library for bricklivingroom.
 *
 * The repository stores dimensions and shape recipes as source code. It does
 * not ship third-party meshes, logos, or downloaded geometry files.
 */
export declare const PART_LIBRARY: {
    readonly id: "bricklivingroom-original";
    readonly version: "0.2.0";
    readonly license: "MIT";
    readonly geometry: "procedural";
};
export declare const COLORS: Record<string, BrickColor>;
/** Resolve palette names that a human or Agent is likely to type. Raw CSS
 * colors and hex values are preserved for custom palettes. */
export declare function resolveColor(value: string | undefined, fallback?: string): BrickColor;
export declare const PARTS: Record<string, PartDefinition>;
export declare function getPart(partId: string): PartDefinition;
export declare function listParts(query?: string): PartDefinition[];
