import { Numbers } from '@svgframe/core';
import type { CommandContext } from '@svgframe/core';
import type { PreparedCommand } from '@svgframe/core';
export class InitCommand implements PreparedCommand {
    readonly #width: number;
    readonly #height: number;
    constructor(args: readonly string[]) {
        if (args.length > 2) {
            throw new Error('usage: init [w] [h]');
        }
        this.#width = args[0] === undefined ? 800 : Numbers.parse(args[0]);
        this.#height = args[1] === undefined ? 600 : Numbers.parse(args[1]);
    }
    execute(session: CommandContext): string {
        session.initialize(this.#width, this.#height);
        return `canvas ${this.#width}x${this.#height} created`;
    }
}
