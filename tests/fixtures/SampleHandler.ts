import type { AttributeHandler, ShapeView, AttributeEditContext } from '@svgframe/core';
export class SampleHandler implements AttributeHandler {
    constructor(private readonly key: string, private readonly match: (shape: ShapeView, attribute: string) => boolean, private readonly edit: (id: string, attr: string, value: string, context: AttributeEditContext) => void) {
    }
    get name(): string {
        return this.key;
    }
    handles(shape: ShapeView, attribute: string): boolean {
        return this.match(shape, attribute);
    }
    apply(id: string, attr: string, value: string, context: AttributeEditContext): void {
        return this.edit(id, attr, value, context);
    }
}
