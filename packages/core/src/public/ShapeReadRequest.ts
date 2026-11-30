import type { Shape } from '../domain/Shape.js';
export interface ShapeReadRequest {
    readonly tag: string;
    readonly kind?: string | undefined;
    readonly id: string;
    readonly attributes: Readonly<Record<string, string>>;
    readonly text: string;
    readonly children: readonly Shape[];
}
