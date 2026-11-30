import type { Shape } from '../domain/Shape.js';
export interface ShapeBuildContext {
    create(type: string, id: string, args: readonly string[]): Shape;
}
