import type { Command, CommandToken, PreparedCommand } from '@svgframe/core';
import type { DirectoryReader } from './DirectoryReader.js';
import { PreparedDirCommand } from './PreparedDirCommand.js';
export class DirCommand implements Command {
    constructor(private readonly reader: DirectoryReader) {}
    get name(): string { return 'dir'; }
    get syntax(): string { return 'dir'; }
    get effect(): 'query' { return 'query'; }
    get requiresDocument(): boolean { return false; }
    prepare(tokens: readonly CommandToken[]): PreparedCommand {
        if(tokens.length) throw new Error('usage: dir');
        return new PreparedDirCommand(this.reader);
    }
}
