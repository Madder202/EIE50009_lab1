import { EditCommand } from '@svgframe/core';
import type { SvgDocument } from '@svgframe/core';
export class UngroupCommand extends EditCommand {
    readonly #id: string;
    constructor(args: readonly string[]) {
        super();
        if (args.length !== 1) {
            throw new Error('usage: ungroup <id>');
        }
        this.#id = args[0]!;
    }
    override apply(document: SvgDocument): string {
        const node = document.describe(this.#id);
        document.ungroup(this.#id);
        return `${node.tag}#${this.#id} ungrouped`;
    }
}
