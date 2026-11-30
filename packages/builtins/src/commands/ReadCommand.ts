import type { PreparedCommand } from '@svgframe/core';
import type { CommandContext } from '@svgframe/core';
export class ReadCommand implements PreparedCommand {
    readonly #path: string;
    constructor(args: readonly string[]) {
        if (args.length < 1 || args.length > 1 || args[0] === '') {
            throw new Error('usage: read <file.svg>');
        }
        this.#path = args[0]!;
    }
    execute(session: CommandContext): string {
        return session.read(this.#path);
    }
}
