import { ExtensionRegistry } from '../runtime/ExtensionRegistry.js';
import type { DocumentDisplay } from '../public/DocumentDisplay.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import { TreeRenderer } from './TreeRenderer.js';
import { ShowRenderer } from './ShowRenderer.js';
export class TextDocumentDisplay implements DocumentDisplay {
    readonly #tree: TreeRenderer;
    constructor(registry = new ExtensionRegistry()) {
        this.#tree = new TreeRenderer(registry);
    }
    readonly #show = new ShowRenderer();
    tree(document: SvgDocument, id?: string): string {
        return this.#tree.render(document, id);
    }
    show(document: SvgDocument, id: string): string {
        return this.#show.render(document, id);
    }
}
