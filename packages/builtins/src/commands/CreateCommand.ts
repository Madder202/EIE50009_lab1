import type { ShapeRegistry } from '@svgframe/core';
import type { Shape } from '@svgframe/core';
import type { CommandToken } from '@svgframe/core';
import type { SvgDocument } from '@svgframe/core';
import { EditCommand } from '@svgframe/core';
export class CreateCommand extends EditCommand {
    readonly #shape: Shape;
    readonly #parent: string | undefined;
    constructor(tokens: readonly CommandToken[], factory: ShapeRegistry) {
        super();
        if (tokens.length < 2) {
            throw new Error('usage: create <type> <id> [params] [in <containerId>]');
        }
        const params = tokens.slice(2);
        const marker = params.at(-2);
        if (marker?.value === 'in' && !marker.quoted) {
            this.#parent = params.at(-1)!.value;
            params.splice(-2);
        }
        this.#shape = factory.create(tokens[0]!.value, tokens[1]!.value, params.map(token => token.value));
    }
    override apply(document: SvgDocument): string {
        document.add(this.#shape, this.#parent);
        return `${this.#shape.tag}#${this.#shape.id} created${this.#parent === undefined ? '' : ' in g#' + this.#parent}`;
    }
}
