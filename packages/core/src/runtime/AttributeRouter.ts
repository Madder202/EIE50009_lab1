import { SyncContract } from './SyncContract.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import { ExtensionRegistry } from './ExtensionRegistry.js';
import { AttributeEditContext } from './AttributeEditContext.js';
export class AttributeRouter {
    constructor(private readonly registry: ExtensionRegistry) {
    }
    set(document: SvgDocument, id: string, attr: string, value: string): void {
        const target = document.describe(id);
        const handlers = this.registry.attributes().filter(handler => {
            const result = handler.handles(target, attr);
            if (SyncContract.isPromise(result) || typeof result !== 'boolean') {
                throw new Error('invalid attribute handler result: ' + handler.name);
            }
            return result;
        });
        if (handlers.length > 1) {
            throw new Error(`ambiguous attribute handler: ${id}/${attr}`);
        }
        if (!handlers.length) {
            document.setDefaultAttribute(id, attr, value);
            return;
        }
        const context = new AttributeEditContext(document);
        try {
            const result: unknown = handlers[0]!.apply(id, attr, value, context);
            if (SyncContract.isPromise(result) || result !== undefined) {
                throw new Error('attribute handler must return void');
            }
        }
        finally {
            context.close();
        }
    }
}
