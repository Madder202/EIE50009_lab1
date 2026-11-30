import type { Shape } from '../domain/Shape.js';
import type { ShapeReadRequest } from './ShapeReadRequest.js';
import type { ShapeBuildContext } from './ShapeBuildContext.js';
export interface ShapeProvider {
    readonly name: string;
    readonly syntax: string;
    create(id: string, args: readonly string[], context: ShapeBuildContext): Shape;
    read(request: ShapeReadRequest, context: ShapeBuildContext): Shape;
}
