import type { PreparedCommand, CommandContext } from '@svgframe/core';
import type { DirectoryReader } from './DirectoryReader.js';
import { DirectoryListing } from './DirectoryListing.js';
export class PreparedDirCommand implements PreparedCommand {
    constructor(private readonly reader: DirectoryReader) {}
    execute(context: CommandContext): string {
        const path = context.cwd;
        let entries;
        try { entries = this.reader.read(path); }
        catch { throw new Error('cannot read directory: ' + path); }
        return new DirectoryListing().format(entries);
    }
}
