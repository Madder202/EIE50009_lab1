import { ContainerShape } from '@svgframe/core';
import type { Shape, ShapeProvider, ShapeBuildContext, ShapeReadRequest } from '@svgframe/core';
export abstract class BuiltinShapeProvider implements ShapeProvider {
    abstract get name(): string;
    abstract get syntax(): string;
    abstract create(id: string, args: readonly string[], context: ShapeBuildContext): Shape;
    abstract fromSvg(id: string, text: string): Shape;
    read(request: ShapeReadRequest): Shape {
        const shape = this.fromSvg(request.id, request.text);
        for (const [key, value] of Object.entries(request.attributes)) {
            if (key === 'id') {
                continue;
            }
            if (key === 'text') {
                throw new Error('unsupported attribute: text');
            }
            shape.setAttribute(key, value);
        }
        if (request.children.length && !(shape instanceof ContainerShape)) {
            throw new Error('children not allowed in ' + request.tag);
        }
        if (shape instanceof ContainerShape) {
            request.children.forEach(child => shape.insertOwned(child));
        }
        return shape;
    }
}
