import type { ShapeView } from './ShapeView.js';
/** Snapshot-only validation/query access: no mutating document is exposed. */
export class DocumentReadContext {
    readonly #nodes = new Map<string, ShapeView>();
    readonly #parents = new Map<string, string | null>();
    constructor(private readonly w: number, private readonly h: number, private readonly nodes: readonly ShapeView[]) {
        const visit = (items: readonly ShapeView[], parent: string | null): void => {
            for (const item of items) {
                this.#nodes.set(item.id, item);
                this.#parents.set(item.id, parent);
                visit(item.children, item.id);
            }
        };
        visit(nodes, null);
    }
    get width(): number {
        return this.w;
    }
    get height(): number {
        return this.h;
    }
    tree(): readonly ShapeView[] {
        return this.nodes;
    }
    has(id: string): boolean {
        return this.#nodes.has(id);
    }
    describe(id: string): ShapeView {
        const node = this.#nodes.get(id);
        if (!node) {
            throw new Error('no such shape: ' + id);
        }
        return node;
    }
    parentId(id: string): string | null {
        this.describe(id);
        return this.#parents.get(id)!;
    }
}
