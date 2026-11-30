import type { PreparedCommand } from '@svgframe/core';
import type { CommandContext } from '@svgframe/core';
import { Numbers } from '@svgframe/core';
export class CanvasCommand implements PreparedCommand {
    readonly #width: number | undefined;
    readonly #height: number | undefined;
    constructor(args: readonly string[]) {
        if (args.length !== 0 && args.length !== 2) {
            throw new Error('usage: canvas [w h]');
        }
        this.#width = args[0] === undefined ? undefined : Numbers.parse(args[0]);
        this.#height = args[1] === undefined ? undefined : Numbers.parse(args[1]);
    }
    execute(session: CommandContext): string {
        return session.canvas(this.#width, this.#height);
    }
}
