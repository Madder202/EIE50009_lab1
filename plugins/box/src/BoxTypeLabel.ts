import type { TreeDecorator, TreeLine } from '@svgframe/core';

export class BoxTypeLabel implements TreeDecorator {
    get name(): string {
        return 'box-type-label';
    }

    decorate(line: TreeLine): string | undefined {
        return line.node?.kind === 'box' ? ' (box)' : undefined;
    }
}
