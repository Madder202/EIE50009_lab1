import type { Command, CommandToken, PreparedCommand } from '@svgframe/core';
export class CommandRegistration implements Command {
    constructor(private readonly key: string, private readonly usage: string, private readonly mode: Command['effect'], private readonly needsDocument: boolean, private readonly build: (tokens: readonly CommandToken[]) => PreparedCommand) {
    }
    get name(): string {
        return this.key;
    }
    get syntax(): string {
        return this.usage;
    }
    get effect(): Command['effect'] {
        return this.mode;
    }
    get requiresDocument(): boolean {
        return this.needsDocument;
    }
    prepare(tokens: readonly CommandToken[]): PreparedCommand {
        return this.build(tokens);
    }
}
