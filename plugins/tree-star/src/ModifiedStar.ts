import type { DocumentEvent, DocumentSnapshot, TreeDecorator, TreeLine } from '@svgframe/core';
import { DocumentSavepoint } from './DocumentSavepoint.js';

export class ModifiedStar implements TreeDecorator {
    #savepoint?: DocumentSavepoint;

    get name(): string {
        return 'modified-star';
    }

    onDocumentEvent(event: DocumentEvent): void {
        if (event.type === 'init' || event.type === 'read' || event.type === 'save') {
            this.#savepoint = new DocumentSavepoint(event.after);
        }
    }

    decorate(line: TreeLine, snapshot: DocumentSnapshot): string | undefined {
        const id = line.root ? null : line.node?.id;
        return id !== undefined && this.#savepoint?.isDirty(id, snapshot) ? ' *' : undefined;
    }
}
