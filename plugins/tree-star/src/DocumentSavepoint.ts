import type { DocumentSnapshot, ShapeView } from '@svgframe/core';

// Encode only local content and ordered direct IDs. Descendant changes propagate separately.
function nodeContent(node: ShapeView): string {
    const attributes = Object.keys(node.attributes).sort().map(name => [name, node.attributes[name]]);
    return JSON.stringify([node.tag, node.kind, node.isContainer, node.text, attributes,
        node.children.map(child => child.id)]);
}

function canvasContent(snapshot: DocumentSnapshot): string {
    return JSON.stringify([snapshot.width, snapshot.height, snapshot.nodes.map(node => node.id)]);
}

export class DocumentSavepoint {
    readonly #canvas: string;
    readonly #nodes = new Map<string, string>();
    readonly #bySnapshot = new WeakMap<DocumentSnapshot, ReadonlySet<string | null>>();

    constructor(snapshot: DocumentSnapshot) {
        this.#canvas = canvasContent(snapshot);
        const index = (node: ShapeView): void => {
            this.#nodes.set(node.id, nodeContent(node));
            node.children.forEach(index);
        };
        snapshot.nodes.forEach(index);
    }

    isDirty(id: string | null, snapshot: DocumentSnapshot): boolean {
        let rows = this.#bySnapshot.get(snapshot);
        if (rows === undefined) {
            rows = this.compare(snapshot);
            this.#bySnapshot.set(snapshot, rows);
        }
        return rows.has(id);
    }

    private compare(snapshot: DocumentSnapshot): ReadonlySet<string | null> {
        const dirty = new Set<string | null>();
        const visit = (node: ShapeView): void => {
            node.children.forEach(visit);
            if (this.#nodes.get(node.id) !== nodeContent(node) || node.children.some(child => dirty.has(child.id))) {
                dirty.add(node.id);
            }
        };
        snapshot.nodes.forEach(visit);
        if (dirty.size > 0 || this.#canvas !== canvasContent(snapshot)) {
            dirty.add(null); // The canvas has no shape ID.
        }
        return dirty;
    }
}
