import type { PreparedCommand } from '@svgframe/core';
import type { CommandContext } from '@svgframe/core';
export class RedoCommand implements PreparedCommand {
    constructor(args: readonly string[]) {
        if (args.length) {
            throw new Error('usage: redo');
        }
    }
    execute(session: CommandContext): string {
        return session.redo();
    }
}
