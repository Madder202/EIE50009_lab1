import { ContainerShape } from '@svgframe/core';
import type { DocumentReadContext } from '@svgframe/core';
/** A neutral fixture, deliberately unrelated to the later formal plugin. */
export class GuardedCluster extends ContainerShape {
    constructor(id: string) {
        super(id);
    }
    get tag(): string {
        return 'g';
    }
    override get kind(): string {
        return 'fixture-cluster';
    }
    override get canUngroup(): boolean {
        return false;
    }
    override clone(): GuardedCluster {
        const copy = new GuardedCluster(this.id);
        this.copyChildrenTo(copy);
        return copy;
    }
    override validateStructure(document: DocumentReadContext): void {
        const children = document.describe(this.id).children;
        if (children.length !== 2 || children[0]?.id !== this.id + '-a' || children[1]?.id !== this.id + '-b' || !children.every(child => child.tag === 'circle')) {
            throw new Error('cluster requires two ordered circle parts');
        }
    }
}
