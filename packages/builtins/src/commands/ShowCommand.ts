import type { CommandContext } from '@svgframe/core';
import type { DocumentDisplay } from '@svgframe/core';
import type { PreparedCommand } from '@svgframe/core';
export class ShowCommand implements PreparedCommand {
    readonly #id: string;
    readonly #display: DocumentDisplay;
    constructor(args: readonly string[], display: DocumentDisplay) {
        if (args.length < 1 || args.length > 1) {
            throw new Error('usage: show <id>');
        }
        this.#id = args[0]!;
        this.#display = display;
    }
    execute(session: CommandContext): string {
        return this.#display.show(session.document(), this.#id);
    }
}
