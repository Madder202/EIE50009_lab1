import type { SvgDocument } from '../domain/SvgDocument.js';
import type { ShapeView } from '../domain/ShapeView.js';
export class AttributeEditContext {
    #open = true;
    constructor(private readonly candidate: SvgDocument) {
    }
    describe(id: string): ShapeView {
        this.check();
        return this.candidate.describe(id);
    }
    setDefaultAttribute(id: string, attr: string, value: string): void {
        this.check();
        this.candidate.setDefaultAttribute(id, attr, value);
    }
    close(): void {
        this.#open = false;
    }
    private check(): void {
        if (!this.#open) {
            throw new Error('attribute context is closed');
        }
    }
}
