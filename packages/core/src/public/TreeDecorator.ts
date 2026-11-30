import type { TreeLine } from './TreeLine.js';
import type { DocumentSnapshot } from './DocumentSnapshot.js';
import type { DocumentEvent } from './DocumentEvent.js';
export interface TreeDecorator {
    readonly name: string;
    decorate(line: TreeLine, context: DocumentSnapshot): string | undefined;
    onDocumentEvent?(event: DocumentEvent): void;
}
