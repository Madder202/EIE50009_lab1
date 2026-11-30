import { SyncContract } from './SyncContract.js';
import { Shape } from '../domain/Shape.js';
import { SvgDocument } from '../domain/SvgDocument.js';
import type { ShapeReadRequest } from '../public/ShapeReadRequest.js';
import type { ShapeBuildContext } from '../public/ShapeBuildContext.js';
import { ExtensionRegistry } from './ExtensionRegistry.js';
export class ShapeRegistry implements ShapeBuildContext {
    constructor(private readonly extensions: ExtensionRegistry) {
    }
    create(type: string, id: string, args: readonly string[]): Shape {
        const provider = this.extensions.shape(type);
        if (!provider) {
            throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
        }
        return this.checked(provider.create(id, Object.freeze([...args]), this), id);
    }
    read(request: ShapeReadRequest, warn: (message: string) => void): Shape {
        const provider = this.extensions.shape(request.kind ?? request.tag) ?? (request.kind && request.tag === 'g' ? this.extensions.shape(request.tag) : undefined);
        if (!provider) {
            throw new Error(`unknown shape type: ${request.kind ?? request.tag} (is the plugin loaded?)`);
        }
        const shape = provider.read(request, this);
        if (shape instanceof Shape && shape.tag !== request.tag) {
            throw new Error('invalid restored SVG tag: ' + request.id);
        }
        if (request.kind && !this.extensions.shape(request.kind)) {
            warn(`warning: unknown shape kind ${request.kind}; downgraded to <${request.tag}>`);
        }
        if (request.kind && shape instanceof Shape) {
            shape.setSourceKind(request.kind);
        }
        return this.checked(shape, request.id);
    }
    private checked(shape: Shape, id: string): Shape {
        if (SyncContract.isPromise(shape) || !(shape instanceof Shape) || shape.id !== id) {
            throw new Error('invalid shape provider result: ' + id);
        }
        const copy = shape.clone();
        if (SyncContract.isPromise(copy) || copy === shape || !(copy instanceof Shape) || copy.id !== id || copy.kind !== shape.kind || copy.constructor !== shape.constructor) {
            throw new Error('invalid shape clone: ' + id);
        }
        const document = new SvgDocument();
        document.add(shape);
        return shape;
    }
}
