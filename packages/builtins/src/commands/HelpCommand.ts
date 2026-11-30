import type { PreparedCommand } from '@svgframe/core';
export class HelpCommand implements PreparedCommand {
    readonly #help: string;
    constructor(args: readonly string[], help: string) {
        if (args.length) {
            throw new Error('usage: help');
        }
        this.#help = help;
    }
    execute(): string {
        return this.#help;
    }
}
