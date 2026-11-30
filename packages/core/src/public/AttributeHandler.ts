import type { ShapeView } from '../domain/ShapeView.js';
import type { AttributeEditContext } from '../runtime/AttributeEditContext.js';
export interface AttributeHandler {
    readonly name: string;
    handles(shape: ShapeView, attr: string): boolean;
    apply(id: string, attr: string, value: string, context: AttributeEditContext): void;
}
