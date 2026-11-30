import { SyncContract } from '../runtime/SyncContract.js';
import { ExtensionRegistry } from '../runtime/ExtensionRegistry.js';
import type { DocumentSnapshot } from '../public/DocumentSnapshot.js';
import type { TreeLine } from '../public/TreeLine.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { ShapeView } from '../domain/ShapeView.js';
import { ShapeFormatter } from './ShapeFormatter.js';
export class TreeRenderer {
    constructor(private readonly registry = new ExtensionRegistry()) {
    }
    readonly #formatter = new ShapeFormatter();
    render(document: SvgDocument, id?: string): string {
        const root = id === undefined ? undefined : document.describe(id);
        const snapshot = Object.freeze({ width: document.width, height: document.height, nodes: document.tree() });
        const lines = [this.decorate(root ? this.#formatter.format(root) : `svg (${document.width}x${document.height})`, { root: !root, node: root }, snapshot)];
        this.children(root?.children ?? document.tree(), '', lines, snapshot);
        return lines.join('\n');
    }
    private decorate(label: string, line: TreeLine, snapshot: DocumentSnapshot): string {
        for (const decorator of this.registry.decorators()) {
            let suffix: unknown;
            try {
                suffix = decorator.decorate(Object.freeze(line), snapshot);
            }
            catch (error) {
                throw new Error('tree decorator failed: ' + decorator.name + ' (' + String(error instanceof Error ? error.message : error).replace(/[\r\n]+/g, ' ') + ')');
            }
            if (suffix !== undefined) {
                if (SyncContract.isPromise(suffix) || typeof suffix !== 'string' || /[\r\n]/.test(suffix)) {
                    throw new Error('invalid tree decoration: ' + decorator.name);
                }
                label += suffix;
            }
        }
        return label;
    }
    private children(nodes: readonly ShapeView[], prefix: string, lines: string[], snapshot: DocumentSnapshot): void {
        nodes.forEach((node, index) => {
            const last = index === nodes.length - 1;
            lines.push(prefix + (last ? '└── ' : '├── ') + this.decorate(this.#formatter.format(node), { root: false, node }, snapshot));
            this.children(node.children, prefix + (last ? '    ' : '│   '), lines, snapshot);
        });
    }
}
