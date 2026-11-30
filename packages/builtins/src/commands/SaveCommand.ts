import type { PreparedCommand } from '@svgframe/core';
import type { CommandContext } from '@svgframe/core';
export class SaveCommand implements PreparedCommand {
    readonly #path: string | undefined;
    constructor(args: readonly string[]) {
        if (args.length < 0 || args.length > 1 || args[0] === '') {
            throw new Error('usage: save [file.svg]');
        }
        this.#path = args[0];
    }
    execute(session: CommandContext): string {
        return session.save(this.#path);
    }
}
