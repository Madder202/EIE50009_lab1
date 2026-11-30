import type { TreeDecorator, TreeLine, DocumentSnapshot, DocumentEvent } from '@svgframe/core';
export class SampleDecorator implements TreeDecorator {
    constructor(private readonly key: string, private readonly label: (line: TreeLine, document: DocumentSnapshot) => string | undefined, private readonly notify: (event: DocumentEvent) => void = () => {
    }) {
    }
    get name(): string {
        return this.key;
    }
    decorate(line: TreeLine, document: DocumentSnapshot): string | undefined {
        return this.label(line, document);
    }
    onDocumentEvent(event: DocumentEvent): void {
        return this.notify(event);
    }
}
