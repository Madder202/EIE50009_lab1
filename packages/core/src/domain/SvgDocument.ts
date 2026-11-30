import { DocumentReadContext } from './DocumentReadContext.js';
import type { DocumentServices } from '../public/DocumentServices.js';
import { GroupingPlan } from './GroupingPlan.js';
import { Canvas } from './Canvas.js';
import { Shape } from './Shape.js';
import { ContainerShape } from './ContainerShape.js';
import type { ShapeView } from './ShapeView.js';
import type { ShapeSink } from '../public/ShapeSink.js';
export class SvgDocument {
    #canvas: Canvas;
    #nodes = new Map<string, Shape>();
    #parents = new Map<string, ContainerShape>();
    #deferValidation = false;
    constructor(width = 800, height = 600, private readonly services?: DocumentServices) {
        this.#canvas = new Canvas(width, height);
    }
    get width(): number {
        return this.#canvas.width;
    }
    get height(): number {
        return this.#canvas.height;
    }
    get size(): number {
        return this.#nodes.size;
    }
    has(id: string): boolean {
        return this.#nodes.has(id);
    }
    describe(id: string): ShapeView {
        return this.require(id).describe();
    }
    tree(): readonly ShapeView[] {
        return this.#canvas.describe().children;
    }
    parentId(id: string): string | null {
        this.require(id);
        const parent = this.#parents.get(id)!;
        return parent === this.#canvas ? null : parent.id;
    }
    resize(width: number, height: number): void {
        this.#canvas.resize(width, height);
    }
    add(shape: Shape, parentId?: string): void {
        if (shape instanceof Canvas) {
            throw new Error('cannot add canvas as a shape');
        }
        this.mutate(draft => {
            const parent = parentId === undefined ? draft.#canvas : draft.container(parentId);
            parent.insertOwned(shape.clone());
        });
    }
    move(id: string, dx: number, dy: number): void {
        this.mutate(draft => draft.require(id).move(dx, dy));
    }
    scale(id: string, factor: number): void {
        this.mutate(draft => draft.require(id).scale(factor));
    }
    setAttribute(id: string, attribute: string, value: string): void {
        this.mutate(draft => {
            if (draft.services) {
                draft.services.setAttribute(draft, id, attribute, value);
            }
            else {
                draft.require(id).setAttribute(attribute, value);
            }
        });
    }
    setDefaultAttribute(id: string, attr: string, value: string): void {
        this.mutate(draft => draft.require(id).setAttribute(attr, value));
    }
    transaction<T>(operation: (draft: SvgDocument) => T): T {
        const draft = this.clone();
        draft.#deferValidation = true;
        const result = operation(draft);
        draft.#deferValidation = false;
        draft.validate();
        this.#canvas = draft.#canvas;
        this.#nodes = draft.#nodes;
        this.#parents = draft.#parents;
        return result;
    }
    validate(): void {
        this.reindex();
    }
    delete(id: string): void {
        this.mutate(draft => {
            draft.require(id);
            draft.#parents.get(id)!.removeOwned(id);
        });
    }
    addTo(containerId: string, id: string): void {
        this.mutate(draft => {
            const target = draft.container(containerId);
            const node = draft.require(id);
            let cursor: ContainerShape | undefined = target;
            while (cursor && cursor !== draft.#canvas) {
                if (cursor === node) {
                    throw new Error('cannot create containment cycle');
                }
                cursor = draft.#parents.get(cursor.id);
            }
            draft.#parents.get(id)!.removeOwned(id);
            target.insertOwned(node);
        });
    }
    group(newId: string, ids: readonly string[]): void {
        this.mutate(draft => {
            if (ids.length < 2) {
                throw new Error('group requires at least two shapes');
            }
            if (new Set(ids).size !== ids.length) {
                throw new Error('duplicate group target');
            }
            if (draft.has(newId)) {
                throw new Error('id already exists: ' + newId);
            }
            const group = draft.services?.createGroup(newId);
            if (!group) {
                throw new Error('group provider is not configured');
            }
            const nodes = ids.map(id => draft.require(id));
            const plan = new GroupingPlan(draft.#canvas, nodes, node => draft.#parents.get(node.id)!);
            plan.apply(group);
        });
    }
    ungroup(id: string): void {
        this.mutate(draft => {
            const group = draft.container(id);
            const parent = draft.#parents.get(id)!;
            if (!group.canUngroup) {
                throw new Error('cannot ungroup composite shape: ' + id);
            }
            if (parent === draft.#canvas) {
                throw new Error('cannot ungroup top-level container: ' + id);
            }
            const index = parent.indexOf(id);
            const children: Shape[] = [];
            group.visitOwned(child => children.push(child));
            parent.removeOwned(id);
            children.forEach((child, offset) => {
                group.removeOwned(child.id);
                parent.insertOwned(child, index + offset);
            });
        });
    }
    front(id: string): void {
        this.reorder(id, true);
    }
    back(id: string): void {
        this.reorder(id, false);
    }
    private reorder(id: string, front: boolean): void {
        this.mutate(draft => {
            const node = draft.require(id);
            const parent = draft.#parents.get(id)!;
            parent.removeOwned(id);
            parent.insertOwned(node, front ? undefined : 0);
        });
    }
    emit(sink: ShapeSink): void {
        this.#canvas.emit(sink);
    }
    clone(): SvgDocument {
        const copy = new SvgDocument(this.width, this.height, this.services);
        copy.#deferValidation = this.#deferValidation;
        copy.#canvas = this.#canvas.clone();
        copy.reindex();
        return copy;
    }
    /** Rebuild indexes only after validating the complete candidate tree. */
    private reindex(): void {
        const nodes = new Map<string, Shape>();
        const parents = new Map<string, ContainerShape>();
        const seen = new Set<Shape>();
        const visit = (parent: ContainerShape): void => {
            parent.visitOwned(child => {
                if (seen.has(child)) {
                    throw new Error('shape has multiple parents or containment cycle');
                }
                if (child instanceof Canvas) {
                    throw new Error('cannot add canvas as a shape');
                }
                if (nodes.has(child.id)) {
                    throw new Error('id already exists: ' + child.id);
                }
                seen.add(child);
                nodes.set(child.id, child);
                parents.set(child.id, parent);
                if (child instanceof ContainerShape) {
                    visit(child);
                }
            });
        };
        visit(this.#canvas);
        this.#nodes = nodes;
        this.#parents = parents;
        if (!this.#deferValidation) {
            const context = new DocumentReadContext(this.width, this.height, this.tree());
            nodes.forEach(node => node.validateStructure(context));
        }
    }
    private mutate(operation: (draft: SvgDocument) => void): void {
        const draft = this.clone();
        operation(draft);
        draft.reindex();
        this.#canvas = draft.#canvas;
        this.#nodes = draft.#nodes;
        this.#parents = draft.#parents;
    }
    private require(id: string): Shape {
        const shape = this.#nodes.get(id);
        if (!shape) {
            throw new Error('no such shape: ' + id);
        }
        return shape;
    }
    private container(id: string): ContainerShape {
        const shape = this.#nodes.get(id);
        if (!shape) {
            throw new Error('no such container: ' + id);
        }
        if (!(shape instanceof ContainerShape)) {
            throw new Error('not a container: ' + id);
        }
        return shape;
    }
}
