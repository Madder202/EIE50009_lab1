import type { Command, CommandToken, PreparedCommand } from '@svgframe/core';
export class SampleCommand implements Command {
    constructor(private readonly key: string, private readonly mode: Command['effect'], private readonly builder: (tokens: readonly CommandToken[]) => PreparedCommand, private readonly needs = false) {
    }
    get name(): string {
        return this.key;
    }
    get syntax(): string {
        return this.key + ' [sample]';
    }
    get effect(): Command['effect'] {
        return this.mode;
    }
    get requiresDocument(): boolean {
        return this.needs;
    }
    prepare(tokens: readonly CommandToken[]): PreparedCommand {
        return this.builder(tokens);
    }
}
