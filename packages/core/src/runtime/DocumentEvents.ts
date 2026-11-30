import { SyncContract } from './SyncContract.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { DocumentSnapshot } from '../public/DocumentSnapshot.js';
import type { DocumentEvent } from '../public/DocumentEvent.js';
import { ExtensionRegistry } from './ExtensionRegistry.js';
export class DocumentEvents {
    #sequence = 0;
    constructor(private readonly registry: ExtensionRegistry) {
    }
    snapshot(document: SvgDocument): DocumentSnapshot {
        return Object.freeze({ width: document.width, height: document.height, nodes: document.tree() });
    }
    publish(type: DocumentEvent['type'], before: DocumentSnapshot | null, after: DocumentSnapshot): readonly string[] {
        const event = Object.freeze({ type, sequence: ++this.#sequence, before, after });
        const errors: string[] = [];
        for (const observer of this.registry.decorators()) {
            try {
                const result: unknown = observer.onDocumentEvent?.(event);
                if (SyncContract.isPromise(result) || result !== undefined) {
                    throw new Error('document observer must return void');
                }
            }
            catch (error) {
                this.registry.disableDecorator(observer.name);
                errors.push(`error: document observer failed: ${observer.name} (${String(error instanceof Error ? error.message : error).replace(/[\r\n]+/g, ' ')})`);
            }
        }
        return errors;
    }
}
