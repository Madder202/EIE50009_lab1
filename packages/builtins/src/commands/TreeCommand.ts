import type { CommandContext } from '@svgframe/core';
import type { DocumentDisplay } from '@svgframe/core';
import type { PreparedCommand } from '@svgframe/core';
export class TreeCommand implements PreparedCommand {
    readonly #id: string | undefined;
    readonly #display: DocumentDisplay;
    constructor(args: readonly string[], display: DocumentDisplay) {
        if (args.length < 0 || args.length > 1) {
            throw new Error('usage: tree [id]');
        }
        this.#id = args[0];
        this.#display = display;
    }
    execute(session: CommandContext): string {
        return this.#display.tree(session.document(), this.#id);
    }
}
