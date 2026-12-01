import type { ShapeView } from '@svgframe/core';
/** A fresh result per query, independent of command/session state. */
export class ShapeStatistics {
    readonly #types = new Map<string, number>();
    #containers = 0;
    #leaves = 0;
    constructor(nodes: readonly ShapeView[]) { this.visit(nodes); }
    get leafCount(): number { return this.#leaves; }
    get containerCount(): number { return this.#containers; }
    entries(): readonly (readonly [string, number])[] {
        return Object.freeze(Array.from(this.#types, ([type, count]) => Object.freeze([type, count] as const)));
    }
    private visit(nodes: readonly ShapeView[]): void {
        for (const node of nodes) {
            if (node.isContainer) this.#containers++;
            else {
                this.#leaves++;
                this.#types.set(node.kind, (this.#types.get(node.kind) ?? 0) + 1);
            }
            this.visit(node.children);
        }
    }
}
