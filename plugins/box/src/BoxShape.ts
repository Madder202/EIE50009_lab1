import { ContainerShape } from '@svgframe/core';
import type { Shape } from '@svgframe/core';

export class BoxShape extends ContainerShape {
    private constructor(id: string) {
        super(id);
    }

    static rectangleId(id: string): string {
        return id + '-rect';
    }

    static labelId(id: string): string {
        return id + '-label';
    }

    static fromParts(id: string, children: readonly Shape[]): BoxShape {
        const box = new BoxShape(id);
        children.forEach(child => box.insertOwned(child));
        box.validateStructure();
        return box;
    }

    override get tag(): string {
        return 'g';
    }

    override get kind(): string {
        return 'box';
    }

    override get canUngroup(): boolean {
        return false;
    }

    override clone(): BoxShape {
        const copy = new BoxShape(this.id);
        this.copyChildrenTo(copy);
        return copy;
    }

    override validateStructure(): void {
        this.requirePart(BoxShape.rectangleId(this.id), 'rect');
        this.requirePart(BoxShape.labelId(this.id), 'text');
    }

    private requirePart(partId: string, tag: string): void {
        let found = false;
        this.visitOwned(child => {
            if (child.id === partId && child.tag === tag && child.kind === tag && !child.isContainer) {
                found = true;
            }
        });
        if (!found) {
            throw new Error(`box ${this.id} requires direct ${tag} child: ${partId}`);
        }
    }
}
