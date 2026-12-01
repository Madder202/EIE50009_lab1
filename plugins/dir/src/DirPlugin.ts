import type { Plugin, PluginActivationContext } from '@svgframe/core';
import type { DirectoryReader } from './DirectoryReader.js';
import { NodeDirectoryReader } from './NodeDirectoryReader.js';
import { DirCommand } from './DirCommand.js';
export class DirPlugin implements Plugin {
    constructor(private readonly reader: DirectoryReader = new NodeDirectoryReader()) {}
    activate(context: PluginActivationContext): void { context.command(new DirCommand(this.reader)); }
}
