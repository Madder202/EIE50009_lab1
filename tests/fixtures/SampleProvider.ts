import type { ShapeProvider, ShapeBuildContext, ShapeReadRequest, Shape } from '@svgframe/core';
export class SampleProvider implements ShapeProvider {
    constructor(private readonly key: string, private readonly build: (id: string, args: readonly string[], context: ShapeBuildContext) => Shape, private readonly restore: (request: ShapeReadRequest, context: ShapeBuildContext) => Shape) {
    }
    get name(): string {
        return this.key;
    }
    get syntax(): string {
        return this.key + ' sample';
    }
    create(id: string, args: readonly string[], context: ShapeBuildContext): Shape {
        return this.build(id, args, context);
    }
    read(request: ShapeReadRequest, context: ShapeBuildContext): Shape {
        return this.restore(request, context);
    }
}
