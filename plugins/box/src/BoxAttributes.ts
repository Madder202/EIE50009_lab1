import type { AttributeEditContext, AttributeHandler, ShapeView } from '@svgframe/core';
import { BoxShape } from './BoxShape.js';

export class BoxAttributes implements AttributeHandler {
    get name(): string {
        return 'box-attributes';
    }

    handles(shape: ShapeView, attribute: string): boolean {
        return shape.kind === 'box' && (attribute === 'fill' || attribute === 'label');
    }

    apply(id: string, attribute: string, value: string, context: AttributeEditContext): void {
        if (attribute === 'label') {
            context.setDefaultAttribute(BoxShape.labelId(id), 'text', value);
        } else if (attribute === 'fill') {
            context.setDefaultAttribute(BoxShape.rectangleId(id), 'fill', value);
        } else {
            throw new Error('unknown attribute: ' + attribute);
        }
    }
}
